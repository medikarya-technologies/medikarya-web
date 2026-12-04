import { ImageResponse } from "next/og"
import { readReportToken } from "@/lib/training/report"
import { readScorecard } from "@/lib/training/server"

// The card a scorecard link shows when it is sent on WhatsApp or by email: the scorecard's dark head, as on the page,
// with the name, the role and the score, so the person receiving it sees what it is before they open it.

export const alt = "MediKarya scorecard"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const BAND = (v: number) => (v >= 80 ? "#34d399" : v >= 60 ? "#fbbf24" : "#f87171")

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const who = readReportToken((await params).token, process.env.SUPABASE_SECRET_KEY)
  let name = "MediKarya scorecard"
  let role = "Skills assessment"
  let overall: number | null = null
  let rounds: Array<{ title: string; score: number | null }> = []
  if (who) {
    try {
      const s = await readScorecard(who.userId, who.role)
      name = s.name
      role = `${s.report.title} assessment`
      overall = s.report.overall
      rounds = s.report.cases.map((c) => ({ title: c.case.title, score: c.done ? c.score : null }))
    } catch {
      // the plain card below
    }
  }

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", backgroundColor: "#0b1016", backgroundImage: "radial-gradient(circle at 100% 0%, rgba(251,191,36,0.2), rgba(11,16,22,0) 50%)", color: "#f1f5f9", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 760 }}>
            <div style={{ display: "flex", fontSize: 24, letterSpacing: 6, color: "#fbbf24", fontWeight: 700 }}>MEDIKARYA SCORECARD</div>
            <div style={{ display: "flex", marginTop: 22, fontSize: name.length > 22 ? 64 : 80, fontWeight: 800, lineHeight: 1.05 }}>{name}</div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 32, color: "#cbd5e1" }}>{role}</div>
          </div>
          {overall !== null && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 220, height: 220, borderRadius: 999, border: `14px solid ${BAND(overall)}` }}>
              <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1 }}>{overall}</div>
              <div style={{ display: "flex", fontSize: 22, color: "#94a3b8", marginTop: 6 }}>out of 100</div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", borderTop: "2px solid rgba(255,255,255,0.12)", paddingTop: 28 }}>
            {rounds.map((r, i) => (
              <div key={r.title} style={{ display: "flex", flexDirection: "column", flex: 1, paddingLeft: i > 0 ? 32 : 0 }}>
                <div style={{ display: "flex", fontSize: 20, letterSpacing: 4, color: "#fbbf24", fontWeight: 700 }}>{`ROUND ${i + 1}`}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 8, paddingRight: 32 }}>
                  <div style={{ display: "flex", fontSize: 28, color: "#cbd5e1" }}>{r.title}</div>
                  <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: r.score === null ? "#64748b" : BAND(r.score) }}>{r.score ?? "–"}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", marginTop: 26, fontSize: 22, color: "#94a3b8" }}>Live emergencies, each played once. Taken online, unsupervised.</div>
        </div>
      </div>
    ),
    size
  )
}
