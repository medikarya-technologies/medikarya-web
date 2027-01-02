import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { pageMetadata } from "@/lib/seo/site"
import { PublicSupport } from "./public-support"

// "Help and support" for anyone, signed in or not (the footer links here; signed-in students also have it on the
// dashboard, /dashboard/support). The form is the same one; a visitor who is not signed in gives an email to reply to.

export const metadata: Metadata = pageMetadata({
    path: "/support",
    title: "Help and support",
    description: "Write to the MediKarya team about your account, your plan, a case or anything else. We reply by email.",
})

export default function SupportPage() {
    return (
        <div className="min-h-screen bg-enc-desk font-sans">
            <header className="sticky top-0 z-40 w-full border-b bg-white/80 backdrop-blur-xl"><div className="container mx-auto flex h-16 items-center justify-between px-4">
                <Link href="/" className="flex items-center gap-2 text-lg font-bold text-slate-800"><img src="/medikarya.svg" width={32} height={32} alt="" className="h-8 w-8" />MediKarya</Link>
                <Button asChild variant="ghost" size="sm"><Link href="/" className="flex items-center gap-2"><ArrowLeft className="h-4 w-4" />Back to Home</Link></Button>
            </div></header>
            <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight text-enc-ink sm:text-4xl">Help and support</h1>
                <p className="mt-3 text-[16px] leading-relaxed text-enc-ink-2">Tell us what is going on and we will reply by email, usually within two working days.</p>
                <section className="mt-8 rounded-xl border border-enc-line bg-enc-sheet p-5 shadow-enc-sheet sm:p-6">
                    <PublicSupport />
                </section>
                <p className="mt-6 text-[14px] text-enc-ink-3">
                    Schools and partnerships: <Link href="/contact" className="font-medium text-brand-700 hover:underline">contact us</Link>. To delete your account: <Link href="/delete-account" className="font-medium text-brand-700 hover:underline">see how</Link>.
                </p>
            </main>
        </div>
    )
}
