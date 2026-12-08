import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("authToken")?.value ?? null;
  return Response.json(
    { token },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
