/**
 * Where a student account came from, two ways (columns from scripts/add_signup_source.sql):
 *
 *   1. The first visit: on a browser's first page load the site notes which site sent it (only the host, such as
 *      www.google.com, never the full address) and any campaign tags on the link (utm_source, utm_medium,
 *      utm_campaign, ref). That sits in a first-party cookie (FIRST_VISIT_COOKIE) and is saved on the account when it
 *      first reaches the dashboard, if the visit came before the account was made.
 *   2. The student's own answer to "How did you hear about MediKarya?", asked once on the dashboard. It catches what
 *      a link cannot show: a WhatsApp forward or a friend telling them usually arrives with no referrer at all.
 *
 * Pure functions (no window, no database), so they are tested in lib/__tests__/signup-source.test.ts.
 */

export const FIRST_VISIT_COOKIE = "mk_first_visit"
/** How long the first visit is remembered: long enough for someone who looks today and signs up next month. */
export const FIRST_VISIT_MAX_AGE_DAYS = 180

export const SOURCES = {
  google: "Google",
  search_other: "Other search engine",
  ai: "AI assistant (ChatGPT, Gemini...)",
  instagram: "Instagram",
  facebook: "Facebook",
  meta_app: "Instagram or Facebook",
  meta_ad: "Meta ad",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  x: "X (Twitter)",
  reddit: "Reddit",
  email: "An email",
  college_email: "Our college emails",
  direct: "Typed in or no referrer",
  earlier_visit: "Visited before tracking began",
  other: "Another website",
} as const

export type Source = keyof typeof SOURCES

export interface FirstVisit {
  source: Source
  /** The host of the site that sent the visit, or null when the browser gave none. */
  host: string | null
  /** Campaign tags on the landing link, cleaned. */
  tags: Partial<Record<(typeof TAGS)[number], string>>
  /** The page they landed on, without its query. */
  landing: string
  /** When, in ms since 1970. */
  at: number
}

const TAGS = ["utm_source", "utm_medium", "utm_campaign", "ref"] as const

// Hosts are matched by their end, so m.facebook.com and l.instagram.com count as Facebook and Instagram. Android
// apps that pass a referrer give their package name (android-app://com.whatsapp/), listed here as well.
const HOSTS: [Source, string[]][] = [
  ["ai", ["chatgpt.com", "chat.openai.com", "openai.com", "perplexity.ai", "gemini.google.com", "bard.google.com", "copilot.microsoft.com", "claude.ai", "you.com", "meta.ai"]],
  ["email", ["mail.google.com", "com.google.android.gm", "com.google.android.gm.lite", "mail.zoho.com", "mail.zoho.in", "outlook.live.com", "outlook.office.com", "outlook.office365.com", "mail.yahoo.com", "mail.rediff.com", "rediffmail.com"]],
  ["google", ["google.com", "google.co.in", "com.google.android.googlequicksearchbox"]],
  ["search_other", ["bing.com", "duckduckgo.com", "search.yahoo.com", "yandex.com", "yandex.ru", "ecosia.org", "search.brave.com"]],
  ["instagram", ["instagram.com", "com.instagram.android"]],
  ["facebook", ["facebook.com", "fb.com", "fb.me", "messenger.com", "com.facebook.katana", "com.facebook.orca"]],
  ["youtube", ["youtube.com", "youtu.be", "com.google.android.youtube"]],
  ["linkedin", ["linkedin.com", "lnkd.in", "com.linkedin.android"]],
  ["whatsapp", ["whatsapp.com", "wa.me", "com.whatsapp", "com.whatsapp.w4b"]],
  ["telegram", ["telegram.org", "t.me", "web.telegram.org", "org.telegram.messenger"]],
  ["x", ["twitter.com", "x.com", "t.co", "com.twitter.android"]],
  ["reddit", ["reddit.com", "com.reddit.frontpage"]],
]

// What utm_source says, for links we tag ourselves (an Instagram bio link with ?utm_source=instagram, and so on).
const UTM_SOURCES: Record<string, Source> = {
  google: "google", bing: "search_other",
  chatgpt: "ai", openai: "ai", perplexity: "ai", gemini: "ai",
  instagram: "instagram", ig: "instagram",
  facebook: "facebook", fb: "facebook", messenger: "facebook", meta: "meta_app",
  youtube: "youtube", yt: "youtube",
  linkedin: "linkedin",
  whatsapp: "whatsapp", wa: "whatsapp",
  telegram: "telegram",
  twitter: "x", x: "x",
  reddit: "reddit",
  email: "email", newsletter: "email", zoho: "email", mail: "email",
}
const META: Source[] = ["instagram", "facebook", "meta_app"]
const PAID = new Set(["cpc", "ppc", "paid", "paid_social", "paidsocial", "ads", "ad", "cpm"])

const clean = (value: string | null | undefined, max: number) =>
  (value ?? "").trim().toLowerCase().replace(/[^a-z0-9_.\-]/g, "").slice(0, max)

/** The host of a referrer address, lower case, without "www."; null for none or something unreadable. */
export function referrerHost(referrer: string | null | undefined): string | null {
  if (!referrer) return null
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "")
    return host ? host.slice(0, 120) : null
  } catch {
    return null
  }
}

function hostSource(host: string): Source | null {
  // Every google.<country> (google.co.uk, google.de) is Google search, after Gemini and Gmail have been ruled out.
  for (const [source, hosts] of HOSTS) {
    if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return source
  }
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google"
  return null
}

/**
 * Sorts a visit into one source. Our own tags win (?ref=college, then utm_source), then the referrer's host; a Meta
 * click id (fbclid) with nothing else means an Instagram or Facebook link, whose in-app browsers often send no
 * referrer. Paid tags on a Meta link make it an ad.
 */
export function classifyVisit({ host, tags, fbclid = false, ownHost }: { host: string | null; tags: FirstVisit["tags"]; fbclid?: boolean; ownHost?: string }): Source {
  if (tags.ref === "college") return "college_email"
  const fromTag = tags.utm_source ? UTM_SOURCES[tags.utm_source] ?? null : null
  const fromHost = host && ownHost && sameSite(host, ownHost) ? null : host ? hostSource(host) : null
  let source: Source | null = fromTag ?? fromHost ?? (fbclid ? "meta_app" : null)
  if (source && META.includes(source) && tags.utm_medium && PAID.has(tags.utm_medium)) source = "meta_ad"
  if (source) return source
  if (tags.utm_source) return "other"
  if (!host) return "direct"
  return ownHost && sameSite(host, ownHost) ? "earlier_visit" : "other"
}

const bare = (host: string) => host.toLowerCase().replace(/^www\./, "")
function sameSite(a: string, b: string) {
  const x = bare(a)
  const y = bare(b)
  return x === y || x.endsWith(`.${y}`) || y.endsWith(`.${x}`)
}

/**
 * What a browser's first page load says about where it came from. A referrer from our own site means the browser
 * had been here before the cookie existed (it began on another page, or before this shipped).
 */
export function firstVisitFrom({ referrer, search, pathname, ownHost, now }: { referrer: string; search: string; pathname: string; ownHost: string; now: number }): FirstVisit {
  const params = new URLSearchParams(search)
  const tags: FirstVisit["tags"] = {}
  for (const tag of TAGS) {
    const value = clean(params.get(tag), 40)
    if (value) tags[tag] = value
  }
  const host = referrerHost(referrer)
  const source = classifyVisit({ host, tags, fbclid: !!params.get("fbclid"), ownHost })
  const landing = (pathname || "/").split("?")[0].slice(0, 120)
  // Our own host is not "a site that sent them": keep it out of the record.
  return { source, host: host && sameSite(host, ownHost) ? null : host, tags, landing, at: now }
}

/** The cookie's value. Small (well under 1 KB) and URI-encoded, so it is safe in a Cookie header. */
export function encodeFirstVisit(visit: FirstVisit): string {
  return encodeURIComponent(JSON.stringify({ s: visit.source, h: visit.host, t: visit.tags, l: visit.landing, a: visit.at }))
}

/** Reads the cookie back, or null if it is missing or was tampered with into something we would not have written. */
export function decodeFirstVisit(raw: string | null | undefined): FirstVisit | null {
  if (!raw || raw.length > 2000) return null
  try {
    let text = raw
    // The browser keeps the value encoded; Next's cookies() hands it over already decoded.
    if (text.startsWith("%7B")) text = decodeURIComponent(text)
    const v = JSON.parse(text) as { s?: unknown; h?: unknown; t?: unknown; l?: unknown; a?: unknown }
    if (typeof v.s !== "string" || !(v.s in SOURCES)) return null
    if (typeof v.a !== "number" || !Number.isFinite(v.a)) return null
    const tags: FirstVisit["tags"] = {}
    if (v.t && typeof v.t === "object") {
      for (const tag of TAGS) {
        const value = clean((v.t as Record<string, unknown>)[tag] as string | undefined, 40)
        if (value) tags[tag] = value
      }
    }
    const host = typeof v.h === "string" ? referrerHost(`https://${v.h}`) : null
    const landing = typeof v.l === "string" && v.l.startsWith("/") ? v.l.slice(0, 120) : "/"
    return { source: v.s as Source, host, tags, landing, at: v.a }
  } catch {
    return null
  }
}

/**
 * Whether a first visit belongs to an account: it must have come before the account was made (an hour's grace for
 * clocks that disagree) and within the cookie's life. An account made before the cookie existed gets no source,
 * rather than the source of some later visit.
 */
export function visitBelongsToAccount(visit: FirstVisit, accountCreatedAt: number): boolean {
  const before = accountCreatedAt - visit.at
  return before >= -60 * 60_000 && before <= FIRST_VISIT_MAX_AGE_DAYS * 86_400_000
}

// ── The question on the dashboard ────────────────────────────────────────────

export const HEARD_FROM = [
  { key: "friend", label: "A friend or classmate" },
  { key: "group", label: "A WhatsApp or Telegram group" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
  { key: "google", label: "Google search" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "college", label: "My college or a teacher" },
  { key: "ai", label: "ChatGPT or another AI" },
  { key: "other", label: "Somewhere else" },
] as const

export type HeardFrom = (typeof HEARD_FROM)[number]["key"]
/** Stored when the student chose not to answer, so they are not asked again. */
export const HEARD_FROM_SKIPPED = "skipped"

/** A clean answer to save, or null if the key is not one of ours. The note is kept only for "Somewhere else". */
export function heardFromAnswer(key: unknown, note: unknown): { heardFrom: string; note: string | null } | null {
  if (key === HEARD_FROM_SKIPPED) return { heardFrom: HEARD_FROM_SKIPPED, note: null }
  if (typeof key !== "string" || !HEARD_FROM.some((o) => o.key === key)) return null
  const text = key === "other" && typeof note === "string" ? note.replace(/\s+/g, " ").trim().slice(0, 200) : ""
  return { heardFrom: key, note: text || null }
}

export function heardFromLabel(key: string | null | undefined): string {
  if (key === HEARD_FROM_SKIPPED) return "Skipped the question"
  return HEARD_FROM.find((o) => o.key === key)?.label ?? "Not asked yet"
}

export function sourceLabel(key: string | null | undefined): string {
  return key && key in SOURCES ? SOURCES[key as Source] : "Not recorded"
}

/** Counts by key, biggest first (ties by label), for the admin page. */
export function tally<T>(rows: T[], keyOf: (row: T) => string, labelOf: (key: string) => string): { key: string; label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(keyOf(row), (counts.get(keyOf(row)) ?? 0) + 1)
  return [...counts]
    .map(([key, count]) => ({ key, label: labelOf(key), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}
