import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:5239";
  const targetUrl = `${apiOrigin}/api/v1/${path.join("/")}${req.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const cookie = req.headers.get("cookie");
  const authorization = req.headers.get("authorization");
  const contentType = req.headers.get("content-type");
  const accept = req.headers.get("accept");

  if (cookie) forwardHeaders.set("cookie", cookie);
  if (authorization) forwardHeaders.set("authorization", authorization);
  if (contentType) forwardHeaders.set("content-type", contentType);
  if (accept) forwardHeaders.set("accept", accept);
  for (const h of ["x-forwarded-for", "x-forwarded-proto", "x-forwarded-host", "x-real-ip", "idempotency-key"]) {
    const v = req.headers.get(h);
    if (v) forwardHeaders.set(h, v);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: "manual",
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === "set-cookie" || HOP_BY_HOP_HEADERS.has(lower)) return;
      responseHeaders.set(key, value);
    });

    if (typeof upstream.headers.getSetCookie === "function") {
      for (const setCookie of upstream.headers.getSetCookie()) {
        responseHeaders.append("set-cookie", setCookie);
      }
    } else {
      const singleSetCookie = upstream.headers.get("set-cookie");
      if (singleSetCookie) {
        responseHeaders.append("set-cookie", singleSetCookie);
      }
    }

    const responseBody = await upstream.arrayBuffer();
    return new Response(responseBody.byteLength > 0 ? responseBody : null, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { message: "Upstream API service is unavailable." },
      { status: 502 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
