# One bundled headless Chromium for rendering HTML to PNG from Python, with a few tabs working side by side.
#
# Why not system Edge or Chrome: on Windows every new Edge root process (and, by some reports, Chrome's) can log a
# failed logon for the current user, and a script that starts one browser per image has locked an account
# (MicrosoftEdge/WebView2Feedback#5722). So this starts one bundled chrome-headless-shell, drives it over the DevTools
# protocol, refuses system browsers, and stops if the account's bad-password count rises.
#
# Keep find_chromium() in step with findBundledChromium() in headless-chromium.mjs (that one has the unit tests).
#
#   from headless_chromium import Chromium, LogonGuard
#   guard = LogonGuard()
#   with Chromium(width=1080, height=1350) as browser:
#       browser.render(html_text, "out.png")
#       guard.check("after out.png")
#
# Needs: websocket-client; on Windows also pywin32 (for the guard).
import glob, json, os, platform, queue, re, shutil, subprocess, sys, tempfile, threading, time, uuid

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SYSTEM_BROWSER = re.compile(r"msedge(\.exe)?$|[\\/]Microsoft[\\/]Edge[\\/]|[\\/]Google[\\/]Chrome[\\/]Application[\\/]", re.I)
INSTALL_HINT = ("No bundled headless Chromium found. Either install the Remotion project (demo-video/launch-reel, "
                "npm install, then any render), or run: npx @puppeteer/browsers install chrome-headless-shell@stable "
                "--path ~/.cache/puppeteer . Or set CHROMIUM_PATH to a chrome-headless-shell executable.")

def _platform_dir():
    if sys.platform == "win32":
        return "win64"
    if sys.platform == "darwin":
        return "mac-arm64" if platform.machine() == "arm64" else "mac-x64"
    return "linux64"

def find_chromium():
    plat = _platform_dir()
    exe = "chrome-headless-shell.exe" if sys.platform == "win32" else "chrome-headless-shell"
    env = os.environ.get("CHROMIUM_PATH")
    if env:
        if SYSTEM_BROWSER.search(env):
            raise SystemExit(f"CHROMIUM_PATH points at a system browser ({env}); use a bundled chrome-headless-shell.")
        if not os.path.isfile(env):
            raise SystemExit(f"CHROMIUM_PATH does not exist: {env}")
        return env
    remotion = os.path.join(ROOT, "demo-video", "launch-reel", "node_modules", ".remotion", "chrome-headless-shell",
                            plat, f"chrome-headless-shell-{plat}", exe)
    if os.path.isfile(remotion):
        return remotion
    # the puppeteer cache: newest build first
    cache = os.path.join(os.path.expanduser("~"), ".cache", "puppeteer", "chrome-headless-shell")
    for d in sorted(glob.glob(os.path.join(cache, f"{plat}-*")), key=_build_key, reverse=True):
        p = os.path.join(d, f"chrome-headless-shell-{plat}", exe)
        if os.path.isfile(p):
            return p
    raise SystemExit(INSTALL_HINT)

def _build_key(path):
    return [int(n) for n in re.findall(r"\d+", os.path.basename(path).split("-", 2)[-1])]

class LogonGuard:
    # Stops a run the moment this Windows account's bad-password count rises or the account is locked. It is a
    # safeguard, not proof: the count resets a few minutes after the last failure (10 here), so it is read often,
    # and the Security log (admin only) stays the real record. Off Windows it does nothing.
    def __init__(self):
        self.enabled = sys.platform == "win32"
        if not self.enabled:
            self.start = 0
            return
        try:
            import win32net
        except ImportError:
            raise SystemExit("The logon guard needs pywin32 on Windows: pip install pywin32")
        self._net, self.user = win32net, os.environ["USERNAME"]
        self.start = self.read()[0]

    def read(self):
        info = self._net.NetUserGetInfo(None, self.user, 3)
        return info["bad_pw_count"], bool(info["flags"] & 0x0010)  # UF_LOCKOUT

    def check(self, when):
        if not self.enabled:
            return 0
        count, locked = self.read()
        if locked or count > self.start:
            raise SystemExit(f"STOPPED {when}: bad-password count {self.start} -> {count}, locked={locked}. "
                             "Nothing else will be rendered.")
        return count

class Chromium:
    # A context manager: the browser, its temporary profile and the HTML files are removed on the way out, whether
    # the run finished, failed or was interrupted. render() is safe to call from several threads (one per tab).
    def __init__(self, width, height, pages=3, executable=None):
        self.width, self.height, self.pages = width, height, pages
        self.executable = executable or find_chromium()
        if SYSTEM_BROWSER.search(self.executable):
            raise SystemExit(f"Refusing to start a system browser: {self.executable}")
        self.proc = None
        self.tabs = []
        self.profile = tempfile.mkdtemp(prefix="mk-chromium-profile-")
        self.work = tempfile.mkdtemp(prefix="mk-chromium-html-")

    def __enter__(self):
        try:
            self.proc = subprocess.Popen(
                [self.executable, f"--user-data-dir={self.profile}", "--remote-debugging-port=0", "--no-first-run",
                 "--disable-gpu", "--hide-scrollbars", "--disable-extensions", "--disable-sync",
                 # the workaround named in WebView2Feedback#5722; harmless if this build has no such feature
                 "--disable-features=AutofillAiWalletPrivatePasses", "about:blank"],
                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
            found = queue.Queue()

            def read_stderr():  # finds the DevTools address, then keeps draining so the browser never blocks
                for line in self.proc.stderr:
                    m = re.search(r"DevTools listening on (ws://\S+)", line)
                    if m:
                        found.put(m.group(1))
            threading.Thread(target=read_stderr, daemon=True).start()
            try:
                self.browser_ws = found.get(timeout=30)
            except queue.Empty:
                raise RuntimeError("the browser did not start")
            self.port = int(re.search(r":(\d+)/", self.browser_ws).group(1))
            self.tabs = [self._new_tab() for _ in range(self.pages)]
            self.free = queue.Queue()
            for t in self.tabs:
                self.free.put(t)
            return self
        except BaseException:
            self.__exit__(None, None, None)
            raise

    def _new_tab(self):
        import urllib.request
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}/json/new?about:blank", method="PUT")
        info = json.load(urllib.request.urlopen(req, timeout=10))
        tab = _Tab(info["webSocketDebuggerUrl"])
        tab.call("Page.enable")
        tab.call("Emulation.setDeviceMetricsOverride", width=self.width, height=self.height, deviceScaleFactor=1,
                 mobile=False)
        return tab

    def render(self, html_text, png_path):
        import base64
        src = os.path.join(self.work, uuid.uuid4().hex + ".html")
        with open(src, "w", encoding="utf-8") as f:
            f.write(html_text)
        tab = self.free.get()
        try:
            tab.navigate("file:///" + src.replace("\\", "/"))
            tab.call("Runtime.evaluate", expression="document.fonts.ready.then(() => true)", awaitPromise=True)
            shot = tab.call("Page.captureScreenshot", format="png",
                            clip=dict(x=0, y=0, width=self.width, height=self.height, scale=1))
            with open(png_path, "wb") as f:
                f.write(base64.b64decode(shot["data"]))
        finally:
            self.free.put(tab)
            os.unlink(src)

    def __exit__(self, *exc):
        for t in self.tabs:
            t.close()
        if self.proc and self.proc.poll() is None:
            try:
                b = _Tab(self.browser_ws)
                b.call("Browser.close")
                b.close()
            except Exception:
                pass
            try:
                self.proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                if sys.platform == "win32":  # /T takes the renderer and GPU child processes too
                    subprocess.run(["taskkill", "/PID", str(self.proc.pid), "/T", "/F"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    self.proc.kill()
                self.proc.wait(timeout=10)
        for d in (self.profile, self.work):
            for _ in range(10):  # Windows can hold profile files for a moment after the browser exits
                shutil.rmtree(d, ignore_errors=True)
                if not os.path.exists(d):
                    break
                time.sleep(0.5)
        return False

class _Tab:
    # The smallest DevTools client this needs: one WebSocket per tab, one call at a time.
    def __init__(self, ws_url):
        import websocket  # websocket-client
        self.ws = websocket.create_connection(ws_url, timeout=60, suppress_origin=True)
        self.next_id = 0
        self.events = set()

    def call(self, method, **params):
        self.next_id += 1
        my_id = self.next_id
        self.ws.send(json.dumps({"id": my_id, "method": method, "params": params}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == my_id:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg.get("result", {})
            if "method" in msg:
                self.events.add(msg["method"])

    def navigate(self, url):
        self.events.clear()
        result = self.call("Page.navigate", url=url)
        if result.get("errorText"):
            raise RuntimeError(f"navigate: {result['errorText']}")
        while "Page.loadEventFired" not in self.events:
            msg = json.loads(self.ws.recv())
            if "method" in msg:
                self.events.add(msg["method"])

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass
