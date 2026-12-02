// Finds a bundled headless Chromium (chrome-headless-shell) for puppeteer scripts, screenshots and PDFs, and refuses
// system browsers.
//
// Why: on Windows every new system Edge root process (and, by some reports, Chrome's) can log a failed logon for the
// current user, and scripts that start many of them have locked an account (MicrosoftEdge/WebView2Feedback#5722).
// Reuse one browser for many pages too, rather than launching one per screenshot.
//
//   import { launchOptions } from "<repo>/scripts/headless-chromium.mjs"
//   const browser = await puppeteer.launch(launchOptions({ args: ["--hide-scrollbars"] }))
//
// Search order: CHROMIUM_PATH, the Remotion project's copy (demo-video/launch-reel), then the puppeteer cache.
// Keep find_chromium() in headless_chromium.py in step with this.
import { existsSync, readdirSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

export const SYSTEM_BROWSER = /msedge(\.exe)?$|[\\/]Microsoft[\\/]Edge[\\/]|[\\/]Google[\\/]Chrome[\\/]Application[\\/]/i

export const INSTALL_HINT =
    "No bundled headless Chromium found. Either install the Remotion project (demo-video/launch-reel, npm install, " +
    "then any render), or run: npx @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer . " +
    "Or set CHROMIUM_PATH to a chrome-headless-shell executable."

export function platformDir(platform = process.platform, arch = process.arch) {
    if (platform === "win32") return "win64"
    if (platform === "darwin") return arch === "arm64" ? "mac-arm64" : "mac-x64"
    return "linux64"
}

const buildKey = (name) => (name.split("-").slice(-1)[0].match(/\d+/g) ?? []).map(Number)
const newerFirst = (a, b) => {
    const x = buildKey(a)
    const y = buildKey(b)
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        const d = (y[i] ?? 0) - (x[i] ?? 0)
        if (d) return d
    }
    return 0
}

export function findBundledChromium({
    root = ROOT,
    env = process.env,
    platform = process.platform,
    arch = process.arch,
    home = os.homedir(),
    exists = existsSync,
    listDir = (d) => (existsSync(d) ? readdirSync(d) : []),
} = {}) {
    const plat = platformDir(platform, arch)
    const exe = platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell"
    if (env.CHROMIUM_PATH) {
        if (SYSTEM_BROWSER.test(env.CHROMIUM_PATH)) {
            throw new Error(`CHROMIUM_PATH points at a system browser (${env.CHROMIUM_PATH}); use a bundled chrome-headless-shell.`)
        }
        if (!exists(env.CHROMIUM_PATH)) throw new Error(`CHROMIUM_PATH does not exist: ${env.CHROMIUM_PATH}`)
        return env.CHROMIUM_PATH
    }
    const remotion = path.join(root, "demo-video", "launch-reel", "node_modules", ".remotion", "chrome-headless-shell",
        plat, `chrome-headless-shell-${plat}`, exe)
    if (exists(remotion)) return remotion
    const cache = path.join(home, ".cache", "puppeteer", "chrome-headless-shell")
    const builds = listDir(cache).filter((n) => n.startsWith(`${plat}-`)).sort(newerFirst)
    for (const b of builds) {
        const p = path.join(cache, b, `chrome-headless-shell-${plat}`, exe)
        if (exists(p)) return p
    }
    throw new Error(INSTALL_HINT)
}

// puppeteer.launch options for the bundled shell. `headless: "shell"` is puppeteer's mode for chrome-headless-shell.
export function launchOptions({ args = [], ...rest } = {}, find = findBundledChromium) {
    if (rest.executablePath) throw new Error("launchOptions picks the browser itself; do not pass executablePath.")
    return {
        ...rest,
        executablePath: find(),
        headless: "shell",
        // the workaround named in WebView2Feedback#5722; harmless if this build has no such feature
        args: ["--disable-features=AutofillAiWalletPrivatePasses", ...args],
    }
}
