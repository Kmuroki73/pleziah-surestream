import {
  isVideoKey, json, marketAllowed, r2Prefix, serviceDb, videoMime
} from "../_lib/pleziah-r2.js";

async function findPublishedVideo(env, key) {
  const rows = await serviceDb(env,
    "/rest/v1/pleziah_model_videos?select=id,model_id&storage_key=eq." + encodeURIComponent(key) + "&status=eq.published&limit=1"
  );
  if (!Array.isArray(rows) || !rows[0]) return null;
  const models = await serviceDb(env,
    "/rest/v1/pleziah_ai_models?select=id,age,age_verified,is_published&id=eq." + encodeURIComponent(rows[0].model_id) + "&limit=1"
  );
  const model = Array.isArray(models) ? models[0] : null;
  if (!model || !model.is_published || !model.age_verified || Number(model.age) < 21 || Number(model.age) > 35) return null;
  return rows[0];
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  if (!env.PLEZIAH_R2) return json({ ok: false, error: "R2 media binding is not configured." }, 503);
  if (!marketAllowed(request, env)) return json({ ok: false, error: "The adult catalogue is not enabled for this market." }, 451);

  const key = new URL(request.url).searchParams.get("key") || "";
  const prefix = r2Prefix(env);
  if (!isVideoKey(key, prefix)) return json({ ok: false, error: "Invalid media key." }, 400);

  try {
    if (!(await findPublishedVideo(env, key))) return new Response("Media not found", { status: 404 });
    const object = request.method === "HEAD"
      ? await env.PLEZIAH_R2.head(key)
      : await env.PLEZIAH_R2.get(key, { range: request.headers.has("If-Range") ? undefined : request.headers });
    if (!object) return new Response("Media not found", { status: 404 });

    const headers = new Headers({
      "content-type": object.httpMetadata?.contentType || videoMime(key),
      "cache-control": "private, max-age=120",
      "accept-ranges": "bytes",
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
      "vary": "CF-IPCountry, Range"
    });
    if (object.httpEtag) headers.set("etag", object.httpEtag);
    if (object.range) {
      const start = object.range.offset;
      const length = object.range.length;
      headers.set("content-length", String(length));
      headers.set("content-range", "bytes " + start + "-" + (start + length - 1) + "/" + object.size);
      return new Response(object.body, { status: 206, headers });
    }
    headers.set("content-length", String(object.size));
    return new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
  } catch (error) {
    if (error instanceof Error && error.message.endsWith("(10039)")) {
      const head = await env.PLEZIAH_R2.head(key);
      return new Response(null, {
        status: 416,
        headers: { "content-range": "bytes */" + (head?.size || 0), "cache-control": "no-store" }
      });
    }
    console.error("Pleziah R2 playback failed", error);
    return json({ ok: false, error: "Unable to stream this video." }, 503);
  }
}
