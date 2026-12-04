import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"
import { ArrowLeft } from "lucide-react"
import { isAdmin } from "@/lib/plans/access"
import { indiaDay } from "@/lib/plans/limits"
import { listBatches } from "@/lib/training/batch-server"
import { BATCH_LIMITS, batchResultsToken } from "@/lib/training/batches"
import { siteOrigin } from "@/lib/site-origin"
import { HiringAdmin, type BatchView } from "./hiring-admin"

// Admin → Hiring batches. A hospital or a recruiter that wants to test its candidates gets two links: an invite for the
// candidates (medikarya.in/training/join/<code>) and a private page with everyone's results and a CSV
// (medikarya.in/training/batch/<token>). The candidates play the same skills assessment as anyone else.

export const dynamic = "force-dynamic"
export const metadata = { title: "Hiring batches" }

export default async function HiringAdminPage() {
  const { userId } = await auth()
  if (!(await isAdmin(userId))) redirect("/")

  const [{ available, batches }, origin] = await Promise.all([listBatches(), siteOrigin()])
  const secret = process.env.SUPABASE_SECRET_KEY
  const views: BatchView[] = batches.map((b) => ({ ...b, resultsPath: secret ? `/training/batch/${batchResultsToken(b.id, secret)}` : null }))

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Admin
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Hiring batches</h1>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-slate-600">
          For a hospital or a recruiter testing its candidates. Each batch has two links. The invite goes to the candidates: they sign in, join,
          and take the staff nurse or junior doctor assessment. The results link goes only to the hospital: everyone who joined, their
          scores, their scorecards and a CSV, with no sign-in. Free for now; nothing is charged here.
        </p>

        {!available ? (
          <p className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[15px] text-amber-950">
            One step first: run <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[13px]">scripts/create_hiring_batches.sql</code> in the Supabase SQL editor of
            the <strong>main site&apos;s</strong> project.
          </p>
        ) : (
          <HiringAdmin batches={views} today={indiaDay()} origin={origin} limits={BATCH_LIMITS} />
        )}
      </div>
    </main>
  )
}
