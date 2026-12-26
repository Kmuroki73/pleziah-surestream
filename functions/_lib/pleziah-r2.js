const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm"]);

export function r2Prefix(env) {
  const raw = String(env.PLEZIAH_R2_PREFIX || "pleziah/pleziah/").trim();
  return raw.replace(/^\/+/, "").replace(/\/+$/, "") + "/";
}

export function isVideoKey(key, prefix) {
  if (typeof key !== "string" || !key.startsWith(prefix) || key.includes("..")) return false;
  const ext = key.split(".").pop()?.toLowerCase() || "";
  return VIDEO_EXTENSIONS.has(ext);
}

export function videoLane(key, prefix) {
  const relative = key.slice(prefix.length);
  if (relative.startsWith("models/")) return "models";
  if (relative.startsWith("shorts/")) return "shorts";
  return "other";
}

export function videoMime(key) {
  const ext = key.split(".").pop()?.toLowerCase();
  return ext === "webm" ? "video/webm"
    : ext === "mov" ? "video/quicktime"
    : ext === "m4v" ? "video/x-m4v"
    : "video/mp4";
}

export function marketAllowed(request, env) {
  const country = String(request.cf?.country || "").toUpperCase();
  const allowed = String(env.PLEZIAH_ADULT_MARKETS || "")
    .split(",").map(value => value.trim().toUpperCase()).filter(Boolean);
  return env.PLEZIAH_ADULT_DISTRIBUTION_ENABLED === "true"
    && Boolean(country)
    && allowed.includes(country);
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export async function serviceDb(env, path, init = {}) {
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!env.SUPABASE_URL || !key) throw new Error("Pleziah database service is not configured.");
  const headers = { apikey: key, "content-type": "application/json", ...(init.headers || {}) };
  if (!key.startsWith("sb_secret_")) headers.authorization = "Bearer " + key;
  const response = await fetch(String(env.SUPABASE_URL).replace(/\/+$/, "") + path, { ...init, headers });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) throw new Error(data?.message || data?.error || "Pleziah database request failed.");
  return data;
}

export async function requirePleziahAdmin(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const base = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anon = String(env.SUPABASE_ANON_KEY || "").trim();
  if (!base || !anon) return false;
  const userResponse = await fetch(base + "/auth/v1/user", {
    headers: { apikey: anon, authorization: auth }
  });
  if (!userResponse.ok) return false;
  const adminResponse = await fetch(base + "/rest/v1/rpc/is_pleziah_admin", {
    method: "POST",
    headers: { apikey: anon, authorization: auth, "content-type": "application/json" },
    body: "{}"
  });
  return adminResponse.ok && (await adminResponse.json()) === true;
}

export async function listR2VideoObjects(bucket, prefix) {
  const objects = [];
  let cursor;
  let pageCount = 0;
  do {
    const result = await bucket.list({ prefix, limit: 1000, cursor, include: ["customMetadata"] });
    objects.push(...(result.objects || []));
    cursor = result.truncated ? result.cursor : undefined;
    pageCount += 1;
  } while (cursor && pageCount < 10);
  return objects;
}
