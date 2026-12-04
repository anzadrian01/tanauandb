async function proxyAgent(context, path) {
  const upstream = "https://bptfo-reference-agent.REPLACE_WITH_TANAUAN_WORKER_SUBDOMAIN.workers.dev" + path;
  try {
    const body = context.request.method === "POST" ? await context.request.text() : undefined;
    const response = await fetch(upstream, {
      method: context.request.method,
      headers: {
        "content-type": "application/json",
        "accept": "application/json",
        "origin": "https://REPLACE_WITH_TANAUAN_PAGES_DOMAIN.pages.dev",
        "referer": "https://REPLACE_WITH_TANAUAN_PAGES_DOMAIN.pages.dev/"
      },
      body
    });
    const textBody = await response.text();
    return new Response(textBody, {
      status: response.status,
      headers: {
        "content-type": response.headers.get("content-type") || "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-bptfo-upstream-status": String(response.status)
      }
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: "Reference Agent network/proxy failure.", detail: String(error?.message || error) },
      { status: 502, headers: { "cache-control": "no-store" } }
    );
  }
}
export async function onRequestGet(context) {
  return proxyAgent(context, "/health");
}
export async function onRequestPost(context) {
  return proxyAgent(context, "/chat");
}
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "https://REPLACE_WITH_TANAUAN_PAGES_DOMAIN.pages.dev",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "cache-control": "no-store"
    }
  });
}
