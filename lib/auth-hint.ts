// Whether this browser is probably signed in, read from its cookies, for the public pages that do not load Clerk's
// script (it is about 215 KB, so only the sign-in, dashboard, checkout and join pages load it: components/auth/).
//
// Clerk keeps a `__client_uat` cookie on our own domain: the time the browser's Clerk session last changed, and "0" once
// it signs out. Newer Clerk versions may also write a suffixed copy (`__client_uat_<id>`), which wins when present.
// This is a hint, not a check: a session that ran out while the visitor was away still reads as signed in until they
// reach a Clerk page, which then sends them to log in. Nothing private is ever decided from it; the server checks.
// In test mode (`npm run dev:test`) the dummy user's cookie plays the same part.

export const CLERK_UAT_COOKIE = "__client_uat"

function cookieMap(cookieHeader: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=")
    if (eq < 0) continue
    const name = part.slice(0, eq).trim()
    if (name) out.set(name, part.slice(eq + 1).trim())
  }
  return out
}

const signedInValue = (value: string | undefined) => !!value && value !== "0" && /^\d+$/.test(value)

export function signedInHint(cookieHeader: string, opts: { testUserCookie?: string } = {}): boolean {
  const cookies = cookieMap(cookieHeader)
  if (opts.testUserCookie && cookies.get(opts.testUserCookie)) return true
  const suffixed = [...cookies.keys()].filter((name) => name.startsWith(`${CLERK_UAT_COOKIE}_`))
  if (suffixed.length) return suffixed.some((name) => signedInValue(cookies.get(name)))
  return signedInValue(cookies.get(CLERK_UAT_COOKIE))
}
