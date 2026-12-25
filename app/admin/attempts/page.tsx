import { StudentAchievements } from "./student-achievements"
import { getCases } from "@/data/cases"
import { summarise, type AttemptRecord } from "@/lib/library/case-library"
import { hasFinalScore, isPracticeCase, practiceSummary } from "@/lib/library/practice-summary"
import { formatDateIST } from "@/lib/date-time";
import { auth } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"
import { supabaseServer } from "@/lib/supabase/server"
import { isAdminUser } from "../actions"
import { HEALTH_HIGH, HEALTH_LOW, scoreHealth } from "@/lib/admin/score-health"
import {
    Clock, ShieldCheck, Users,
    AlertCircle, ChevronRight, Activity, Calendar, Trophy, Timer, ChevronLeft
} from "lucide-react"

export const dynamic = "force-dynamic"

function formatDate(dateStr: string | null) {
    if (!dateStr) return "—"
    return formatDateIST(dateStr, {
        day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    })
}

function formatTime(seconds: number | null) {
    if (seconds === null) return "—"
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

function getInitials(name: string | null) {
    if (!name) return "?"
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
}

const AVATAR_COLORS = [
    { bg: "#dbeafe", text: "#1d4ed8" },
    { bg: "#ccfbf1", text: "#0f766e" },
    { bg: "#e0f2fe", text: "#0369a1" },
    { bg: "#d1fae5", text: "#065f46" },
    { bg: "#ede9fe", text: "#5b21b6" },
]

/** Who an attempt without a profile belongs to: a visitor on /try, someone on an advisor link, or an account. */
function ownerLabel(uid: string): { name: string; detail: string } {
    if (uid.startsWith("guest:")) return { name: "Visitor without an account", detail: `Played the free case on /try · same browser ${uid.slice(6, 14)}` }
    if (uid.startsWith("advisor:")) return { name: "Advisor link", detail: "Played through a private advisor link (Admin → Advisors)" }
    return { name: uid.startsWith("user_") ? "Clerk User" : "Unknown User", detail: uid }
}

type ActivityRow = AttemptRecord & {
    user_id: string
    historyVersion: number | null
    scoring: string | null
    domains: unknown
}

// Omit the encounter transcripts and audit snapshots from the global activity list.
const activityColumns = [
    "id,user_id,case_id,score,xp_earned,time_taken,created_at",
    "provisional:feedback_json->>provisional",
    "historyScore:feedback_json->historyScore",
    "testingScore:feedback_json->testingScore",
    "reasoningScore:feedback_json->reasoningScore",
    "diagnosisScore:feedback_json->diagnosisScore",
    "managementScore:feedback_json->managementScore",
    "historyVersion:feedback_json->scoringVersion->history",
    "scoring:feedback_json->simulation->>scoring",
    "domains:feedback_json->simulation->domains",
].join(",")

async function activityRows() {
    const rows: ActivityRow[] = []
    const pageSize = 500
    for (let start = 0; ; start += pageSize) {
        const { data, error } = await supabaseServer.from("case_attempts")
            .select(activityColumns)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(start, start + pageSize - 1)
            .returns<ActivityRow[]>()
        if (error) return { data: [], error }
        rows.push(...data)
        if (data.length < pageSize) return { data: rows, error: null }
    }
}

export default async function AdminAttemptsPage() {
    const { userId } = await auth()

    if (!(await isAdminUser(userId))) {
        redirect("/")
    }

    // Fetch data in parallel
    const [attemptsRes, usersRes, casesRes, library] = await Promise.all([
        activityRows(),
        supabaseServer
            .from("user_profiles")
            .select("clerk_user_id, full_name, email, role"),
        supabaseServer
            .from("cases")
            .select("id, title"),
        getCases(),
    ])

    const attempts = attemptsRes.data || []
    const profileUsers = usersRes.data || []
    const casesData = casesRes.data || []

    // Helper maps for resolution
    const caseMap = new Map(casesData.map(c => [c.id, c.title]))
    // Map clerk_user_id → profile (name, email)
    const userMap = new Map(profileUsers.map(u => [u.clerk_user_id, { name: u.full_name, email: u.email, role: u.role }]))

    // Group attempts by user
    const groupedAttempts: Record<string, ActivityRow[]> = {}
    attempts.forEach(attempt => {
        const uid = attempt.user_id || "anonymous"
        if (!groupedAttempts[uid]) groupedAttempts[uid] = []
        groupedAttempts[uid].push(attempt)
    })

    // Sort users by their most recent activity
    const sortedUserIds = Object.keys(groupedAttempts).sort((a, b) => {
        const lastA = new Date(groupedAttempts[a][0].created_at).getTime()
        const lastB = new Date(groupedAttempts[b][0].created_at).getTime()
        return lastB - lastA
    })

    const totalAttempts = attempts.length
    // Attempts come newest first, so this is the most recent 50 scored by the classic evaluator.
    const health = scoreHealth(attempts.filter(a => isPracticeCase(a.case_id) && hasFinalScore(a)).map(a => ({
        feedback_json: { ...a, scoringVersion: { history: a.historyVersion }, simulation: { scoring: a.scoring, domains: a.domains } },
    })))
    const uniqueUsers = sortedUserIds.length

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-teal-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">

                {/* ── Header ── */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <a href="/admin" className="p-2 hover:bg-white/50 rounded-xl transition-colors md:-ml-2">
                           <ChevronLeft className="w-5 h-5 text-slate-400" />
                        </a>
                        <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm"
                            style={{ background: "linear-gradient(135deg, #0ea5e9, #14b8a6)" }}>
                            <Activity className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                                User Activity
                            </h1>
                            <p className="text-sm text-slate-500 mt-0.5">MBBS summaries with all attempts listed below each player</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                         <div className="flex items-center gap-4 px-5 py-2.5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">All attempts</span>
                                <span className="text-xl font-black text-slate-900 tabular-nums leading-tight">{totalAttempts}</span>
                            </div>
                            <div className="w-px h-8 bg-slate-100" />
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Unique players (incl. guests)</span>
                                <span className="text-xl font-black text-slate-900 tabular-nums leading-tight">{uniqueUsers}</span>
                            </div>
                         </div>
                    </div>
                </div>

                {/* ── Score health: a part of the score stuck near 0% or 100% for everyone is a scoring fault, not a cohort ── */}
                {health.attempts > 0 && (
                    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-6 py-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 className="font-bold text-slate-900">Score health</h2>
                            <p className="text-xs text-slate-500">
                                Last {health.attempts} classic attempts · history marked by version 2 in {health.historyV2}
                            </p>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                            {health.parts.map((p) => (
                                <div
                                    key={p.id}
                                    className={`rounded-2xl border px-4 py-3 ${p.flag ? "border-amber-300 bg-amber-50" : "border-slate-100 bg-slate-50/60"}`}
                                >
                                    <p className="text-xs font-semibold text-slate-500">{p.label}</p>
                                    <p className={`text-2xl font-black tabular-nums ${p.flag ? "text-amber-700" : "text-slate-900"}`}>{p.average}%</p>
                                    <p className="text-[11px] text-slate-500">{p.flag === "low" ? "Too low for everyone: check the scoring" : p.flag === "high" ? "Too high for everyone: check the scoring" : "of its maximum, on average"}</p>
                                </div>
                            ))}
                        </div>
                        <p className="mt-3 text-xs text-slate-500">
                            A part averaging under {HEALTH_LOW}% or over {HEALTH_HIGH}% of its maximum across students is more likely a scoring fault than the cohort.
                            To check the history scoring against real attempts, run scripts/check-history-scoring.ts (see EVALUATION_ENGINE.md).
                        </p>
                    </section>
                )}

                {/* ── Error Notification ── */}
                {(attemptsRes.error || usersRes.error) && (
                    <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
                        <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
                        <span>Failed to sync data: <span className="font-semibold">{attemptsRes.error?.message || usersRes.error?.message}</span></span>
                    </div>
                )}

                {/* ── Grouped View ── */}
                <div className="space-y-6">
                    {sortedUserIds.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-slate-200/80 p-20 text-center shadow-sm">
                            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                                <Users className="w-8 h-8 text-slate-300" />
                            </div>
                            <p className="text-slate-400 font-medium tracking-tight">No case attempts recorded yet</p>
                        </div>
                    ) : (
                        sortedUserIds.map((uid, userIdx) => {
                            const user = userMap.get(uid)
                            const userAttempts = groupedAttempts[uid]
                            const avatarColor = AVATAR_COLORS[userIdx % AVATAR_COLORS.length]
                            const { stats, progress, milestones } = practiceSummary(userAttempts, library)
                            const done = summarise(library, progress).attempted
                            const metrics = [
                                ["Total XP", stats.totalXP],
                                ["Cases done", `${done} / ${library.length}`],
                                ["Avg score", stats.averageScore === null ? "—" : `${stats.averageScore}%`],
                                ["Graded attempts", stats.attempts],
                            ]

                            return (
                                <div key={uid} className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                                    {/* User Header Section */}
                                    <div className="px-6 py-5 bg-slate-50/60 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-black flex-shrink-0 border border-white shadow-sm"
                                                style={{ background: avatarColor.bg, color: avatarColor.text }}>
                                                {getInitials(user?.name || "User")}
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-900 leading-none mb-1">
                                                    {user?.name || ownerLabel(uid).name}
                                                </h3>
                                                <p className="text-xs text-slate-500 font-medium truncate max-w-[200px] sm:max-w-none">
                                                    {user?.email || ownerLabel(uid).detail}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                                            {metrics.map(([label, value]) => (
                                                <div key={label} className="sm:text-right">
                                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
                                                    <p className="text-lg font-black text-slate-800 tabular-nums leading-none">{value}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <StudentAchievements milestones={milestones} />

                                    {/* Table Section */}
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead>
                                                <tr className="border-b border-slate-50/50">
                                                    <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date & Time</th>
                                                    <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Clinical Case</th>
                                                    <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Score</th>
                                                    <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Time Taken</th>
                                                    <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">XP</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50/80">
                                                {userAttempts.map((attempt) => (
                                                    <tr key={attempt.id} className="hover:bg-slate-50/50 transition-colors group">
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center gap-2.5 text-slate-500 font-medium uppercase text-[11px]">
                                                                <Calendar className="w-3.5 h-3.5 text-slate-300" />
                                                                {formatDate(attempt.created_at)}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className="font-bold text-slate-800">
                                                                {caseMap.get(attempt.case_id) || attempt.case_id}
                                                                {!isPracticeCase(attempt.case_id) && <span className="ml-2 text-xs text-slate-500">Training</span>}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-100 group-hover:scale-105 transition-transform">
                                                                <Trophy className="w-3 h-3" />
                                                                {hasFinalScore(attempt) ? `${attempt.score}%` : "Pending"}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <div className="flex items-center justify-center gap-1.5 text-slate-500 font-bold text-[11px]">
                                                                <Timer className="w-3.5 h-3.5 text-slate-300" />
                                                                {formatTime(attempt.time_taken)}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className="font-black text-sky-600 tabular-nums">{hasFinalScore(attempt) ? `+${attempt.xp_earned ?? 0}` : "—"}</span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>

                {/* ── Footer ── */}
                <div className="flex flex-col items-center gap-4 text-xs text-slate-400 text-center pb-8 pt-4">
                    <div className="w-8 h-px bg-slate-200" />
                    <p>Restricted to admin account · medikarya.in/admin/attempts</p>
                </div>

            </div>
        </div>
    )
}
