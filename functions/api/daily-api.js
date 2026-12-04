// Operational inspection API intentionally remains unavailable until server-side
// staff authentication and role authorization are implemented.
export async function onRequest() {
  return Response.json(
    {
      ok: false,
      code: "STAFF_AUTH_REQUIRED",
      message: "Daily inspection services are temporarily unavailable while secure staff access is being configured."
    },
    {
      status: 503,
      headers: {
        "cache-control": "no-store",
        "content-type": "application/json; charset=utf-8"
      }
    }
  );
}
