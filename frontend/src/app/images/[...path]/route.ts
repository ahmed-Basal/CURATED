import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:5239";
  const targetUrl = `${apiOrigin}/images/${path.join("/")}${req.nextUrl.search}`;

  try {
    const upstream = await fetch(targetUrl, { cache: "no-store" });
    if (!upstream.ok) {
      return new Response(null, { status: upstream.status });
    }

    const headers = new Headers();
    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);

    const body = await upstream.arrayBuffer();
    return new Response(body, { status: upstream.status, headers });
  } catch {
    return new Response(null, { status: 502 });
  }
}
