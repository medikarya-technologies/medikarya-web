import "server-only"

const sender = "contact@medikarya.in"
const api = "https://mail.zoho.in/api/accounts"
let session: { token: string; account: string; until: number } | undefined

export async function mailSession() {
  if (session && session.until > Date.now()) return session
  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = process.env
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) throw new Error("Missing Zoho settings")
  const auth = await fetch("https://accounts.zoho.in/oauth/v2/token", {
    method: "POST", signal: AbortSignal.timeout(7000), cache: "no-store",
    body: new URLSearchParams({
      client_id: ZOHO_CLIENT_ID, client_secret: ZOHO_CLIENT_SECRET,
      refresh_token: ZOHO_REFRESH_TOKEN, grant_type: "refresh_token",
    }),
  })
  const token = (await auth.json()).access_token
  if (!auth.ok || !token) throw new Error("Zoho authentication failed")
  const accounts = await fetch(api, {
    headers: { Authorization: "Zoho-oauthtoken " + token }, signal: AbortSignal.timeout(7000), cache: "no-store",
  })
  type Account = { primaryEmailAddress?: string; emailAddress?: { mailId: string }[]; accountId: string }
  const account = (await accounts.json()).data?.find((a: Account) =>
    a.primaryEmailAddress?.toLowerCase() === sender || a.emailAddress?.some(e => e.mailId?.toLowerCase() === sender)
  )?.accountId
  if (!accounts.ok || !account) throw new Error("Zoho mailbox unavailable")
  session = { token, account, until: Date.now() + 45 * 60_000 }
  return session
}

export async function deliver(mail: Awaited<ReturnType<typeof mailSession>>, toAddress: string, message: { subject: string; content: string }) {
  try {
    const response = await fetch(api + "/" + mail.account + "/messages", {
      method: "POST", signal: AbortSignal.timeout(9000), cache: "no-store",
      headers: { Authorization: "Zoho-oauthtoken " + mail.token, "Content-Type": "application/json" },
      body: JSON.stringify({ fromAddress: sender, toAddress, ...message, mailFormat: "html" }),
    })
    if (response.status === 401) session = undefined
    if (response.status >= 400 && response.status < 500) return "rejected"
    const result = await response.json()
    if (response.ok && result.data?.messageId) return "accepted"
    if (result.status?.code >= 400 && result.status.code < 500) return "rejected"
  } catch {
    // Zoho might have accepted the message before the connection dropped.
  }
  return "uncertain"
}
