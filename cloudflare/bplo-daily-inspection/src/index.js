const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwIK_kaWtCNQxvSai6qkCyu8ObPyrXN-rlC1KRQuiTBaUjUc0nsIndnqpH7M-vVzC30/exec";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Cache-Control": "no-store"
};

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    try {
      const incoming = new URL(request.url);
      const upstream = new URL(GAS_WEB_APP_URL);
      incoming.searchParams.forEach((value, key) => upstream.searchParams.set(key, value));

      const init = {
        method: request.method,
        redirect: "follow",
        headers: {}
      };

      if (request.method === "POST") {
        init.headers["content-type"] = "text/plain;charset=utf-8";
        init.body = await request.text();
      }

      const response = await fetch(upstream.toString(), init);
      const headers = new Headers(cors);
      headers.set("content-type", response.headers.get("content-type") || "application/json; charset=utf-8");
      return new Response(await response.text(), { status: response.status, headers });
    } catch (error) {
      return new Response(JSON.stringify({
        ok: false,
        error: error?.message || "The inspection service could not be reached."
      }), {
        status: 502,
        headers: { ...cors, "content-type": "application/json; charset=utf-8" }
      });
    }
  }
};