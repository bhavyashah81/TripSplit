// Shared HTTP API implementation. The storage adapter implements create/read/update
// with an atomic compare-and-swap on the trip version.
import { validateTrip } from "./public/core.js";
const tokenRegex = /^[A-Za-z0-9_-]{43}$/;
const MAX_BODY = 512_000;
const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
function token() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
export async function handleApi(request, storage) {
  const url = new URL(request.url),
    path = url.pathname,
    method = request.method;
  if (path === "/api/health" && method === "GET") return response({ ok: true });
  if (path !== "/api/trips") return response({ error: "Not found." }, 404);
  try {
    if (method === "GET") {
      const key = request.headers.get("Authorization")?.replace(/^Bearer /, "");
      if (!key || !tokenRegex.test(key)) return response({ error: "Invalid invite link." }, 404);
      const row = await storage.read(key);
      return row ? response(row) : response({ error: "Trip not found." }, 404);
    }
    if (method !== "POST" && method !== "PUT")
      return response({ error: "Method not allowed." }, 405);
    if (!request.headers.get("Content-Type")?.startsWith("application/json"))
      return response({ error: "JSON required." }, 415);
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin)
      return response({ error: "Cross-origin changes are not allowed." }, 403);
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY)
      return response({ error: "Trip is too large." }, 413);
    const data = JSON.parse(text);
    const trip = validateTrip(data.trip);
    if (method === "POST") {
      const key = token();
      await storage.create(key, trip);
      return response({ key, version: 1, trip }, 201);
    }
    const key = request.headers.get("Authorization")?.replace(/^Bearer /, "");
    if (!key || !tokenRegex.test(key)) return response({ error: "Invalid invite link." }, 404);
    if (!Number.isSafeInteger(data.version) || data.version < 1)
      return response({ error: "Invalid trip version." }, 400);
    const outcome = await storage.update(key, data.version, trip);
    if (outcome === "missing") return response({ error: "Trip not found." }, 404);
    if (outcome === "conflict")
      return response({ error: "Someone else updated this trip. Reload and try again." }, 409);
    return response({ version: data.version + 1, trip });
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && !(error instanceof TypeError))) {
      // Validation errors are explicit; storage failures are reported by adapters.
      if (error.name === "StorageError")
        return response({ error: "Could not save right now." }, 500);
      return response({ error: error.message }, 400);
    }
    return response({ error: "Invalid request." }, 400);
  }
}
