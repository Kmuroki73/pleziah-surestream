import {
  isVideoKey, json, marketAllowed, r2Prefix, requirePleziahAdmin,
  serviceDb, videoLane, videoMime
} from "../_lib/pleziah-r2.js";

async function findPublishedVideo(env, key) {
  const rows = await serviceDb(env, "/rest/v1/pleziah_model_videos?select=id,model_id,status&storage_key=eq." + encodeURIComponent(key) + "&limit=1");
  if (!Array.isArray(rows) || !rows[0]) return null;
  if (rows[0].status !== "published") return false;
  const models = await serviceDb(env, "/rest/v1/pleziah_ai_models?select=id,age,age_verified,is_published&id=eq." + encodeURIComponent(rows[0].model_id) + "&limit=1");
  const model = Array.isArray(models) ? models[0] : null;
  return Boolean(model && model.is_published && model.age_verified && Number(model.age) >= 21 && Number(model.age) <= 35);
}
function parseRange(value, size) {
  if (!value || !value.startsWith("bytes=") || value.includes(",")) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size <= 0) return { unsatisfiable: true };
    const length = Math.min(suffix, size);
    return { offset: size - length, length };
  }
  const offset = Number(match[1]), requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(requestedEnd) || offset < 0 || requestedEnd < offset || offset >= size) return { unsatisfiable: true };
  const end = Math.min(requestedEnd, size - 1);
  return { offset, length: end - offset + 1 };
}
function ifRangeMatches(value, object) {
  if (!value) return true;
  if (value.startsWith('"') || value.startsWith("W/")) return !value.startsWith("W/") && value === object.httpEtag;
  const date = Date.parse(value);
  return Number.isFinite(date) && object.uploaded instanceof Date && object.uploaded.getTime() <= date;
}
function responseHeaders(object, key, isAdminPreview) {
  const headers = new Headers({
    "content-type": object.httpMetadata?.contentType || videoMime(key),
    // Force revalidation so regional market restrictions are checked per request.
    "cache-control": isAdminPreview ? "no-store" : "public, max-age=0, must-revalidate",
    "accept-ranges": "bytes", "x-content-type-options": "nosniff",
    "content-disposition": "inline", "vary": "CF-IPCountry, Range"
  });
  if (object.httpEtag) headers.set("etag", object.httpEtag);
  if (object.uploaded) headers.set("last-modified", object.uploaded.toUTCString());
  return headers;
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  if (!env.PLEZIAH_R2) return json({ ok: false, error: "R2 media binding is not configured." }, 503);
  const url = new URL(request.url), isAdminPreview = url.searchParams.get("admin") === "1";
  if (isAdminPreview) {
    if (!(await requirePleziahAdmin(request, env))) return json({ ok: false, error: "Pleziah administrator access required." }, 403);
  } else if (!marketAllowed(request, env)) {
    return json({ ok: false, error: "The adult catalogue is not enabled for this market." }, 451);
  }
  const key = url.searchParams.get("key") || "", prefix = r2Prefix(env);
  if (!isVideoKey(key, prefix)) return json({ ok: false, error: "Invalid media key." }, 400);
  try {
    const metadata = await env.PLEZIAH_R2.head(key);
    if (!metadata) return new Response("Media not found", { status: 404 });
    if (!isAdminPreview) {
      const lane = videoLane(key, prefix), custom = metadata.customMetadata || {};
      if ((lane !== "models" && lane !== "shorts") || custom.rightsConfirmed !== "true" || (custom.moderation && custom.moderation !== "approved")) {
        return new Response("Media not found", { status: 404 });
      }
      if (lane === "models") {
        // No Supabase mapping is required for public playback during setup.
        // A known draft/rejected assignment remains unpublished.
        let publication = null;
        try { publication = await findPublishedVideo(env, key); } catch {}
        if (publication === false) return new Response("Media not found", { status: 404 });
      }
    }
    const headers = responseHeaders(metadata, key, isAdminPreview);
    const range = parseRange(request.headers.get("range"), metadata.size);
    const useRange = Boolean(range && !range.unsatisfiable && ifRangeMatches(request.headers.get("if-range"), metadata));
    if (range?.unsatisfiable && ifRangeMatches(request.headers.get("if-range"), metadata)) {
      return new Response(null, { status: 416, headers: { "content-range": "bytes */" + metadata.size, "cache-control": "no-store" } });
    }
    if (useRange && range) {
      const start = range.offset, end = start + range.length - 1;
      headers.set("content-length", String(range.length));
      headers.set("content-range", "bytes " + start + "-" + end + "/" + metadata.size);
      if (request.method === "HEAD") return new Response(null, { status: 206, headers });
      const object = await env.PLEZIAH_R2.get(key, { range: { offset: range.offset, length: range.length } });
      if (!object) return new Response("Media not found", { status: 404 });
      return new Response(object.body, { status: 206, headers });
    }
    headers.set("content-length", String(metadata.size));
    if (request.method === "HEAD") return new Response(null, { status: 200, headers });
    const object = await env.PLEZIAH_R2.get(key);
    if (!object) return new Response("Media not found", { status: 404 });
    return new Response(object.body, { status: 200, headers });
  } catch (error) {
    console.error("Pleziah R2 playback failed", error);
    return json({ ok: false, error: "Unable to stream this video." }, 503);
  }
}
