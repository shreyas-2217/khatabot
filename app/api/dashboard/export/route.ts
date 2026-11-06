import { getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import { entriesToCsv } from "@/lib/dashboard/csv";
import { parseRange } from "@/lib/dashboard/range";
import { verifyDashboardToken } from "@/lib/dashboard/token";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  const env = getEnv();
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const verified = token ? verifyDashboardToken(token, new Date(), env.DASHBOARD_LINK_SECRET) : null;
  if (!verified) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const range = parseRange(url.searchParams.get("range"), new Date());
  const repos = createRepos(getDb(env.DATABASE_URL));
  const entries = await repos.entries.range(verified.shopId, range.from, range.to);
  const csv = entriesToCsv(entries);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="khatabot-${range.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
