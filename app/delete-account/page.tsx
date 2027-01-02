import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { indiaDay } from "@/lib/date-time"
import { pageMetadata } from "@/lib/seo/site"

// How to delete a MediKarya account, readable without signing in or installing the app (Google Play asks for such a
// page). What it says goes is what lib/account/deletion-plan.ts removes and keeps: change both together.

export const metadata: Metadata = pageMetadata({
    path: "/delete-account",
    title: "Delete your account",
    description: "How to delete your MediKarya account and what happens to your data.",
})

const updated = "January 2, 2027"

export default function DeleteAccountPage() {
    return (
        <div className="min-h-screen bg-studio-50 font-sans text-slate-600 selection:bg-brand-100 selection:text-brand-900">
            <header className="sticky top-0 z-40 w-full border-b bg-white/80 backdrop-blur-xl"><div className="container mx-auto flex h-16 items-center justify-between px-4">
                <Link href="/" className="flex items-center gap-2 text-lg font-bold text-slate-800"><img src="/medikarya.svg" width={32} height={32} alt="" className="h-8 w-8" />MediKarya</Link>
                <Button asChild variant="ghost" size="sm"><Link href="/" className="flex items-center gap-2"><ArrowLeft className="h-4 w-4" />Back to Home</Link></Button>
            </div></header>
            <main className="container mx-auto max-w-4xl px-4 py-12">
                <div className="mb-10 text-center"><h1 className="mb-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">Delete your account</h1><p className="text-lg">Last updated: {updated}</p></div>
                <article className="prose prose-slate prose-lg max-w-none rounded-3xl border border-slate-100 bg-white p-8 shadow-sm sm:p-12">
                    <p>Your MediKarya account is the same on the website and in the Android app, so deleting it in one place deletes it everywhere. You can do it yourself at any time, in either place, or ask us to do it for you.</p>

                    <h2>In the MediKarya app</h2>
                    <ol>
                        <li>Open the app and sign in.</li>
                        <li>Tap <strong>You</strong> at the bottom of the screen.</li>
                        <li>Tap <strong>Delete account</strong>, read what will happen, and confirm twice.</li>
                    </ol>

                    <h2>On the website</h2>
                    <ol>
                        <li>Sign in at <a href="https://www.medikarya.in">medikarya.in</a> and open <strong>Profile</strong> from your dashboard.</li>
                        <li>Choose <strong>Manage account</strong>, then the security section.</li>
                        <li>Choose <strong>Delete account</strong> and confirm.</li>
                    </ol>

                    <h2>By email</h2>
                    <p>If you cannot sign in, email <a href="mailto:privacy@medikarya.in?subject=Delete%20my%20account">privacy@medikarya.in</a> from the email address on your account, with &ldquo;Delete my account&rdquo; in the subject. We may ask you to confirm it is you, and we will delete the account within one month.</p>

                    <h2>What is deleted</h2>
                    <p>Deleting happens straight away and cannot be undone. It removes:</p>
                    <ul>
                        <li>your sign-in and profile: your name and email address;</li>
                        <li>your case attempts, scores, feedback, streak, XP and achievements;</li>
                        <li>the cases you started, your assessment and event entries, and the app versions and phone types you used;</li>
                        <li>any free plan time given to your email address.</li>
                    </ul>
                    <p>A paid plan is cancelled at the same moment, so it will not renew or charge you again. For refunds, see our <Link href="/refund-policy">refund policy</Link>.</p>

                    <h2>What we keep, and why</h2>
                    <ul>
                        <li><strong>Payment records</strong> (plan, amount, dates and payment references) are kept for as long as Indian tax and accounting law requires. They are not used for anything else.</li>
                        <li><strong>Reports of a problem with a case</strong> that you sent are kept so the case can be fixed, with your name and account removed from them.</li>
                        <li>Your account identifier stays on a do-not-email list, so we never email it again.</li>
                    </ul>
                    <p>Backups kept by our service providers are replaced on their own schedule. For more on how we handle data, see our <Link href="/privacy">privacy policy</Link>.</p>
                </article>
            </main>
            <footer className="border-t bg-white py-8 text-center text-sm text-slate-500">© {indiaDay().slice(0, 4)} MediKarya. All rights reserved.</footer>
        </div>
    )
}
