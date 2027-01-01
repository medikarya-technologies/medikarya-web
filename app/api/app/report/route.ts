import { NextResponse } from "next/server";
import { reportCaseProblem } from "@/app/actions/case-reports";
import type { ReportInput } from "@/lib/reports/case-report";

// "Report a problem with this case" from the phone app. The website's dialog calls the reportCaseProblem server
// action; the app cannot call a server action, so it posts here and gets the same answer: the same checks
// (lib/reports/case-report.ts), the same limit of reports an hour, and the same case_reports table. The app sends
// its Clerk session token as "Authorization: Bearer", which auth() inside reportCaseProblem reads like the site's
// cookie. A guest id is never taken from the app: reports from the phone are always from a signed-in student.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Partial<ReportInput> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, reason: "invalid", message: "We could not read that report." }, { status: 400 });
  const { caseId, category, message, place, clockSeconds, tab } = body;
  const result = await reportCaseProblem({ caseId: String(caseId ?? ""), category: String(category ?? ""), message, place, clockSeconds, tab });
  return NextResponse.json(result, { status: result.ok ? 200 : result.reason === "no-identity" ? 401 : result.reason === "too-many" ? 429 : result.reason === "invalid" ? 400 : 503 });
}
