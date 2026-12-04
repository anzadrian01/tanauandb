const UPSTREAM = "https://script.google.com/macros/s/AKfycbwIK_kaWtCNQxvSai6qkCyu8ObPyrXN-rlC1KRQuiTBaUjUc0nsIndnqpH7M-vVzC30/exec";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "Content-Type, Accept",
  "cache-control": "no-store"
};

export async function onRequest(context) {
  const request = context.request;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  try {
    const incoming = new URL(request.url);
    const upstreamUrl = new URL(UPSTREAM);

    incoming.searchParams.forEach((value, key) => {
      upstreamUrl.searchParams.set(key, value);
    });

    const init = {
      method: request.method,
      redirect: "follow",
      headers: {}
    };

    if (request.method === "POST") {
      init.headers["content-type"] = "text/plain;charset=utf-8";
      init.body = await request.text();
    }

    const response = await fetch(upstreamUrl.toString(), init);
    const headers = new Headers(cors);
    headers.set(
      "content-type",
      response.headers.get("content-type") || "application/json; charset=utf-8"
    );

    return new Response(await response.text(), {
      status: response.status,
      headers
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: error?.message || "The inspection service could not be reached."
      }),
      {
        status: 502,
        headers: {
          ...cors,
          "content-type": "application/json; charset=utf-8"
        }
      }
    );
  }
}
