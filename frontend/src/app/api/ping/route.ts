export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { status: "ok", utc: new Date().toISOString() },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
