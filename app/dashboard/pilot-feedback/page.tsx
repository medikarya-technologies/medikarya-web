import Link from "next/link"
import { auth } from "@clerk/nextjs/server"
import { myPilotAnswer, pilotMembership } from "@/lib/workshops/pilot-survey-server"
import { PilotFeedbackForm } from "./pilot-feedback-form"

// /dashboard/pilot-feedback: the two-minute survey at the end of a college pilot. One link for every college: the
// student's batch comes from the pass on their account's email. Answers are anonymous in the college's report.

export const dynamic = "force-dynamic"
export const metadata = { title: "Pilot feedback" }

export default async function PilotFeedbackPage() {
  const { userId } = await auth()
  const member = await pilotMembership(userId)
  const previous = member ? await myPilotAnswer(member).catch(() => null) : null

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-xl">
        <Link href="/dashboard" className="text-sm font-semibold text-[#376c55] hover:underline">
          ← Dashboard
        </Link>
        <p className="mt-8 text-[11px] font-bold uppercase tracking-[.16em] text-[#4b8f74]">MediKarya pilot{member ? ` · ${member.name}` : ""}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">How was it?</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
          Two minutes. Only the first question is needed. Your college sees the answers together, without your name.
        </p>
        {member ? (
          <PilotFeedbackForm initial={previous} />
        ) : (
          <p className="mt-8 rounded-xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-600">
            This survey is for students on a college pilot. If your college is running one, sign in with the email address your college registered for
            you.
          </p>
        )}
      </div>
    </main>
  )
}
