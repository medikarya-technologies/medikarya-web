import { ASSESS_SETS } from "@/lib/training/catalog"
import { reportToken } from "@/lib/training/report"
import { batchCsv, indiaStamp, readBatchResultsToken } from "@/lib/training/batches"
import { batchById, batchResults } from "@/lib/training/batch-server"
import { siteOrigin } from "@/lib/site-origin"

// The hiring batch's results as a CSV, for the hospital's own spreadsheet: the same rows as its page
// (app/training/batch/[token]/page.tsx), with full links to each scorecard.

export const dynamic = "force-dynamic"

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const secret = process.env.SUPABASE_SECRET_KEY
  const id = readBatchResultsToken(token, secret)
  const batch = id && secret ? await batchById(id) : null
  if (!batch || !secret) return new Response("Not found", { status: 404 })

  const [rows, origin] = await Promise.all([batchResults(batch), siteOrigin()])
  const csv = batchCsv(
    rows,
    ASSESS_SETS[batch.role].cases.map((c) => c.title),
    (userId) => `${origin}/training/report/${reportToken(userId, batch.role, secret)}`
  )
  const slug = batch.orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "batch"
  const day = indiaStamp(new Date().toISOString()).slice(0, 10)
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="medikarya-${slug}-${day}.csv"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  })
}
