import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:5239";
  const email = request.nextUrl.searchParams.get("email");
  const targetUrl = new URL("/api/v1/emails/stream", apiOrigin);
  if (email) {
    targetUrl.searchParams.set("email", email);
  }

  const upstreamHeaders: Record<string, string> = {
    Accept: "text/event-stream",
  };
  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) upstreamHeaders["cookie"] = cookieHeader;
  const authHeader = request.headers.get("authorization");
  if (authHeader) upstreamHeaders["authorization"] = authHeader;

  try {
    const upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      cache: "no-store",
      signal: request.signal,
    });

    if (!upstream.ok || !upstream.body) {
      return new Response("event: error\ndata: {\"message\":\"SSE upstream unavailable\"}\n\n", {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const reader = upstream.body.getReader();
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const keepAlive = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(": keepalive\n\n"));
          } catch {
            clearInterval(keepAlive);
          }
        }, 25_000);

        const cleanup = () => {
          clearInterval(keepAlive);
          reader.cancel().catch(() => undefined);
        };

        request.signal.addEventListener("abort", cleanup, { once: true });

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) controller.enqueue(value);
          }
        } catch {
          // Gracefully swallow upstream BodyTimeoutError / abort so Next.js never crashes
        } finally {
          clearInterval(keepAlive);
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      },
      cancel() {
        reader.cancel().catch(() => undefined);
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return new Response("event: error\ndata: {\"message\":\"SSE stream disconnected\"}\n\n", {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }
}
