import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { loginUrlFor, safeReturnPath } from "@/lib/auth-return";

const CANONICAL_HOST = "www.medikarya.in";

const isProtectedRoute = createRouteMatcher([
    "/dashboard(.*)",
    "/admin(.*)"
]);

const isAuthRoute = createRouteMatcher([
    "/login(.*)",
    "/signup(.*)"
]);

// Pages anyone can read that never ask the server who is signed in (the navbar and hero read a signed-in hint from a
// cookie in the browser, lib/auth-state.tsx; these pages load no Clerk script either). Loading one of these does not go
// through Clerk at all. Clerk's middleware otherwise "handshakes" a
// returning visitor whose minute-long session token has lapsed: it bounces every page load, the home page included,
// through clerk.medikarya.in/v1/client/handshake and back before showing anything. Only GET and HEAD skip it: a
// server action on these pages (the /try case saving an attempt, say) is a POST and still gets Clerk's auth.
const isPublicPage = createRouteMatcher([
    "/",
    "/about(.*)",
    "/features(.*)",
    "/how-it-works(.*)",
    "/try(.*)",
    "/blog(.*)",
    "/case-studies(.*)",
    "/contact(.*)",
    "/contribute(.*)",
    "/contributors(.*)",
    "/colleges(.*)",
    "/tutorials(.*)",
    "/privacy(.*)",
    "/terms(.*)",
    "/cookies(.*)",
    "/delete-account(.*)",
    "/support(.*)",
    "/refund-policy(.*)",
    "/verify(.*)",
    "/unsubscribe(.*)",
]);

// Routes that go through Clerk but need no sign-in check here (token links, webhooks, and API routes that check the
// viewer themselves).
const isPublicRoute = createRouteMatcher([
    "/review(.*)",
    "/protocol-review(.*)",
    "/advisor(.*)",
    "/api-docs(.*)",
    "/api/webhook(.*)",
    "/api/clerk-webhook(.*)",
    "/api/student-emails",
    "/api/cases(.*)",
    "/api/chat(.*)",
    "/api/try-funnel(.*)",
]);

const withClerk = clerkMiddleware(async (auth, req) => {
    // Don't redirect if this is a Clerk OAuth callback or internal route
    if (req.nextUrl.pathname.includes('/sso-callback') ||
        req.nextUrl.pathname.includes('/oauth') ||
        req.nextUrl.pathname.startsWith('/_next/')) {
        return;
    }

    // Public pages reached by POST (server actions) and the other public routes: Clerk has run, no sign-in needed
    if (isPublicPage(req) || isPublicRoute(req)) {
        return;
    }

    const { userId } = await auth();

    // Protect dashboard routes - redirect unauthenticated users to login
    if (isProtectedRoute(req)) {
        if (!userId) {
            // Come back to this page after signing in (a case link, an admin page)
            return NextResponse.redirect(new URL(loginUrlFor(req.nextUrl.pathname + req.nextUrl.search), req.url));
        }
    }

    // Already signed in: skip the sign-in page, to where they were headed if it says
    if (isAuthRoute(req) && userId) {
        const next = safeReturnPath(req.nextUrl.searchParams.get("redirect_url")) ?? "/dashboard";
        return NextResponse.redirect(new URL(next, req.url));
    }

    return;
});

export default function middleware(req: NextRequest, event: NextFetchEvent) {
    // Force a single canonical host so Search Console only sees one site variant.
    if (req.nextUrl.protocol === "https:" && req.nextUrl.hostname === "medikarya.in") {
        const canonicalUrl = req.nextUrl.clone();
        canonicalUrl.hostname = CANONICAL_HOST;
        return NextResponse.redirect(canonicalUrl, 308);
    }

    // Medventure was taken down on 2026-12-02 (the organisers stopped replying and the event never ran). Its
    // subdomain now sends everyone to the main site. A temporary redirect, so the address can be reused later.
    if (req.nextUrl.hostname === "medventure.medikarya.in") {
        return NextResponse.redirect(`https://${CANONICAL_HOST}/`, 302);
    }

    const read = req.method === "GET" || req.method === "HEAD";
    // A public page, or a file such as /llms.txt or /blog/<slug>.md: served without Clerk
    if (read && !req.nextUrl.pathname.startsWith("/api/") && (isPublicPage(req) || req.nextUrl.pathname.includes("."))) {
        return NextResponse.next();
    }

    return withClerk(req, event);
}

export const config = {
    matcher: [
        // Skip Next.js internals and all static files, unless found in search params
        "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
        // Always run for API routes
        "/(api|trpc)(.*)",
    ],
};
