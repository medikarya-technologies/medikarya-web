// ============================
// lib/support/support-request.ts
// ============================
// "Help and support": a student writes to us from the website (/support) or the phone app, about anything, and it
// lands in support_requests (scripts/add_support_requests.sql) and in the contact@medikarya.in inbox. A problem with
// one case has its own, more exact form (lib/reports/case-report.ts); this is for everything else.
//
// What a request is, how it is checked before it is stored, and the email the team gets. Pure: no React and no I/O,
// so the server (lib/support/submit-support.ts), the web form and the tests agree on the rules.

export const SUPPORT_TOPICS = [
    { id: "account", label: "Signing in or my account" },
    { id: "plan", label: "My plan or a payment" },
    { id: "case", label: "A case or my score" },
    { id: "bug", label: "Something is not working" },
    { id: "idea", label: "An idea or suggestion" },
    { id: "other", label: "Something else" },
] as const;

export type SupportTopic = (typeof SUPPORT_TOPICS)[number]["id"];
export type SupportSource = "web" | "app";

export const MIN_SUPPORT_MESSAGE = 10;
export const MAX_SUPPORT_MESSAGE = 3000;
/** How many requests one person can send in an hour: a bound on a stuck button or a script, far above real use. */
export const SUPPORT_PER_HOUR = 5;
/** Where new requests are emailed: the customer support inbox the site names in its footer. */
export const SUPPORT_INBOX = "contact@medikarya.in";

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const PAGE = /^\/[A-Za-z0-9/_\-.?=&%]{0,199}$/;
const VERSION = /^[0-9A-Za-z.\-+]{1,24}$/;

export interface SupportInput {
    topic?: unknown;
    message?: unknown;
    /** Needed only from someone who is not signed in: where to reply. */
    email?: unknown;
    /** Where it was sent from: the page on the website, the app's version and platform. */
    page?: unknown;
    appVersion?: unknown;
    platform?: unknown;
}

export interface CleanSupport {
    topic: SupportTopic;
    message: string;
    email?: string;
    context: { page?: string; appVersion?: string; platform?: "android" | "ios" | "web" };
}

export type CheckedSupport = { ok: true; request: CleanSupport } | { ok: false; message: string };

export const isSupportTopic = (value: unknown): value is SupportTopic => SUPPORT_TOPICS.some((t) => t.id === value);

export const topicLabel = (topic: string): string => SUPPORT_TOPICS.find((t) => t.id === topic)?.label ?? topic;

/** Tidies an email address, or undefined if it is not one. */
export function cleanEmail(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const email = value.trim().toLowerCase();
    return email.length <= 254 && EMAIL.test(email) ? email : undefined;
}

/** Checks and tidies what arrived (from a browser or the app: never trusted) into what is stored. */
export function normaliseSupport(input: SupportInput): CheckedSupport {
    if (!isSupportTopic(input?.topic)) return { ok: false, message: "Choose what it is about." };

    const message = (typeof input.message === "string" ? input.message : "").replace(/\r\n/g, "\n").trim();
    if (message.length < MIN_SUPPORT_MESSAGE) return { ok: false, message: "Tell us a little more, so we can help." };
    if (message.length > MAX_SUPPORT_MESSAGE) return { ok: false, message: `Please keep it under ${MAX_SUPPORT_MESSAGE.toLocaleString("en-IN")} characters.` };

    const typed = typeof input.email === "string" && input.email.trim() !== "";
    const email = cleanEmail(input.email);
    if (typed && !email) return { ok: false, message: "That email address does not look right." };

    const context: CleanSupport["context"] = {};
    if (typeof input.page === "string" && PAGE.test(input.page)) context.page = input.page;
    if (typeof input.appVersion === "string" && VERSION.test(input.appVersion)) context.appVersion = input.appVersion;
    if (input.platform === "android" || input.platform === "ios" || input.platform === "web") context.platform = input.platform;

    return { ok: true, request: { topic: input.topic, message, ...(email ? { email } : {}), context } };
}

const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** The email the team gets for a new request. Everything the student wrote is escaped: it is never trusted as HTML. */
export function supportEmail(
    request: CleanSupport,
    from: { email: string; name?: string | null; signedIn: boolean },
    source: SupportSource,
): { subject: string; content: string } {
    const where =
        source === "app"
            ? `the Android app${request.context.appVersion ? ` ${request.context.appVersion}` : ""}`
            : `the website${request.context.page ? ` (${request.context.page})` : ""}`;
    const who = from.name ? `${from.name} <${from.email}>` : from.email;
    const rows: Array<[string, string]> = [
        ["From", `${who}${from.signedIn ? "" : " (not signed in)"}`],
        ["Topic", topicLabel(request.topic)],
        ["Sent from", where],
    ];
    const subject = `Support: ${topicLabel(request.topic)} (${from.email})`;
    const content =
        `<p>A new support request. Reply to the student at <a href="mailto:${escapeHtml(from.email)}">${escapeHtml(from.email)}</a>, ` +
        `then mark it resolved in Admin, Support.</p>` +
        `<table cellpadding="4">${rows.map(([k, v]) => `<tr><td><strong>${k}</strong></td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>` +
        `<p style="white-space:pre-wrap;border-left:3px solid #ccc;padding-left:12px">${escapeHtml(request.message)}</p>`;
    return { subject, content };
}
