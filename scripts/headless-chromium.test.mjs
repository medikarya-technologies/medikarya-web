import assert from "node:assert/strict"
import path from "node:path"
import { test } from "node:test"
import { SYSTEM_BROWSER, findBundledChromium, launchOptions } from "./headless-chromium.mjs"

const root = path.join("C:", "repo")
const home = path.join("C:", "Users", "x")
const remotion = path.join(root, "demo-video", "launch-reel", "node_modules", ".remotion", "chrome-headless-shell",
    "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe")
const cache = path.join(home, ".cache", "puppeteer", "chrome-headless-shell")
const cached = (build) => path.join(cache, `win64-${build}`, "chrome-headless-shell-win64", "chrome-headless-shell.exe")

function find({ env = {}, files = [], dirs = {} } = {}) {
    const have = new Set(files)
    return findBundledChromium({
        root, env, home, platform: "win32", arch: "x64",
        exists: (p) => have.has(p),
        listDir: (d) => dirs[d] ?? [],
    })
}

test("system Edge and Chrome are recognised however they are written", () => {
    for (const p of [
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "msedge",
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ]) assert.ok(SYSTEM_BROWSER.test(p), p)
    assert.ok(!SYSTEM_BROWSER.test(remotion))
    assert.ok(!SYSTEM_BROWSER.test(cached("157.0.8080.0")))
})

test("CHROMIUM_PATH wins, but never a system browser", () => {
    assert.equal(find({ env: { CHROMIUM_PATH: "D:/c/chrome-headless-shell.exe" }, files: ["D:/c/chrome-headless-shell.exe", remotion] }),
        "D:/c/chrome-headless-shell.exe")
    assert.throws(() => find({ env: { CHROMIUM_PATH: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" }, files: [remotion] }),
        /system browser/)
    assert.throws(() => find({ env: { CHROMIUM_PATH: "D:/missing.exe" } }), /does not exist/)
})

test("the Remotion copy comes before the puppeteer cache", () => {
    assert.equal(find({ files: [remotion, cached("157.0.8080.0")], dirs: { [cache]: ["win64-157.0.8080.0"] } }), remotion)
})

test("the newest puppeteer cache build is picked, by number not by text", () => {
    const dirs = { [cache]: ["win64-99.0.1.0", "win64-157.0.8080.0", "win64-131.0.6778.85", "linux64-200.0.0.0"] }
    const files = [cached("99.0.1.0"), cached("157.0.8080.0"), cached("131.0.6778.85")]
    assert.equal(find({ files, dirs }), cached("157.0.8080.0"))
})

test("with nothing installed it says how to get one, and never falls back to a system browser", () => {
    assert.throws(() => find(), /No bundled headless Chromium found/)
})

test("launchOptions uses shell mode, keeps the caller's args and refuses a chosen executable", () => {
    const o = launchOptions({ args: ["--hide-scrollbars"], userDataDir: "t" }, () => remotion)
    assert.equal(o.executablePath, remotion)
    assert.equal(o.headless, "shell")
    assert.equal(o.userDataDir, "t")
    assert.deepEqual(o.args, ["--disable-features=AutofillAiWalletPrivatePasses", "--hide-scrollbars"])
    assert.throws(() => launchOptions({ executablePath: "x" }, () => remotion), /do not pass executablePath/)
})
