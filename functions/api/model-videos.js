import {
  isVideoKey, json, listR2VideoObjects, marketAllowed, r2Prefix,
  requirePleziahAdmin, serviceDb, videoLane
} from "../_lib/pleziah-r2.js";

export async function onRequestGet({ request, env }) {
  try {
    if (!env.PLEZIAH_R2) {
      return json({ ok: false, error: "Cloudflare Pages is missing the PLEZIAH_R2 bucket binding." }, 503);
    }

    const url = new URL(request.url);
    const adminMode = url.searchParams.get("admin") === "1";
    if (adminMode) {
      if (!(await requirePleziahAdmin(request, env))) {
        return json({ ok: false, error: "Pleziah administrator access required." }, 403);
      }
    } else if (!marketAllowed(request, env)) {
      return json({ ok: false, error: "The adult catalogue is not enabled for this market." }, 451);
    }

    const prefix = r2Prefix(env);
    if (adminMode) {
      const [objects, mappings] = await Promise.all([
        listR2VideoObjects(env.PLEZIAH_R2, prefix),
        serviceDb(env, "/rest/v1/pleziah_model_videos?select=id,storage_key,lane,model_id,title,caption,status,sort_order")
          .catch(() => null)
      ]);
      const mappingByKey = new Map((Array.isArray(mappings) ? mappings : []).map(row => [row.storage_key, row]));
      const modelRows = await serviceDb(env, "/rest/v1/pleziah_ai_models?select=id,display_name").catch(() => []);
      const modelNames = new Map((Array.isArray(modelRows) ? modelRows : []).map(row => [row.id, row.display_name]));
      const videos = objects.filter(object => isVideoKey(object.key, prefix)).map(object => {
        const mapping = mappingByKey.get(object.key);
        const relative = object.key.slice(prefix.length);
        const fileName = relative.split("/").pop() || relative;
        const custom = object.customMetadata || {};
        const suggestedModelId = custom.model_id || custom.modelId || "";
        return {
          storageKey: object.key,
          fileName,
          lane: mapping?.lane || videoLane(object.key, prefix),
          size: object.size || 0,
          uploadedAt: object.uploaded?.toISOString?.() || null,
          modelId: mapping?.model_id || suggestedModelId || "",
          modelName: modelNames.get(mapping?.model_id || suggestedModelId) || "",
          title: mapping?.title || fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
          caption: mapping?.caption || "",
          status: mapping?.status || "unassigned",
          videoId: mapping?.id || null
        };
      }).sort((a, b) => a.lane.localeCompare(b.lane) || a.fileName.localeCompare(b.fileName));
      return json({ ok: true, prefix, total: videos.length, videos, mappingReady: Array.isArray(mappings) });
    }

    // Shorts under the curated R2 shorts/ prefix do not depend on the
    // model-mapping tables. Keep them available even while that schema is
    // being installed; only the models/ lane requires the mapping tables.
    const mappings = await serviceDb(env,
      "/rest/v1/pleziah_model_videos?select=id,storage_key,lane,model_id,title,caption,sort_order&status=eq.published&order=sort_order.asc,created_at.desc"
    ).catch(error => {
      console.warn("Pleziah model catalogue is not ready; returning curated R2 Shorts only.", error);
      return [];
    });
    const modelRows = await serviceDb(env,
      "/rest/v1/pleziah_ai_models?select=id,display_name,age,age_verified,is_published"
    ).catch(() => []);
    const modelById = new Map((Array.isArray(modelRows) ? modelRows : [])
      .filter(model => model.is_published && model.age_verified && Number(model.age) >= 21 && Number(model.age) <= 35)
      .map(model => [model.id, model]));
    const videos = [];
    for (const row of Array.isArray(mappings) ? mappings : []) {
      const model = modelById.get(row.model_id);
      if (!model || row.lane !== "models" || !isVideoKey(row.storage_key, prefix)) continue;
      const object = await env.PLEZIAH_R2.head(row.storage_key);
      if (!object) continue;
      videos.push({
        id: row.id,
        storageKey: row.storage_key,
        lane: "models",
        title: row.title,
        caption: row.caption || "",
        modelId: row.model_id,
        modelName: model.display_name,
        size: object.size || 0,
        uploadedAt: object.uploaded?.toISOString?.() || null,
        playbackUrl: "/api/model-video?key=" + encodeURIComponent(row.storage_key)
      });
    }

    // The curated shorts/ folder is a separate feed source. It does not need
    // a model profile, so clips there can appear in XXXShorts without
    // fabricating a model assignment.
    const shortObjects = await listR2VideoObjects(env.PLEZIAH_R2, prefix);
    for (const object of shortObjects) {
      if (!isVideoKey(object.key, prefix) || videoLane(object.key, prefix) !== "shorts") continue;
      if (object.customMetadata?.moderation && object.customMetadata.moderation !== "approved") continue;
      if (object.customMetadata?.rightsConfirmed === "false") continue;
      const custom = object.customMetadata || {};
      videos.push({
        id: "r2-short:" + object.key,
        storageKey: object.key,
        lane: "shorts",
        title: String(custom.title || object.key.slice(prefix.length).split("/").pop() || "Pleziah Short"),
        caption: String(custom.caption || ""),
        modelId: null,
        modelName: null,
        size: object.size || 0,
        uploadedAt: object.uploaded?.toISOString?.() || null,
        playbackUrl: "/api/model-video?key=" + encodeURIComponent(object.key)
      });
    }

    videos.sort((a, b) => String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || "")));
    return json({ ok: true, total: videos.length, videos });
  } catch (error) {
    console.error("Pleziah R2 catalogue failed", error);
    return json({ ok: false, error: error instanceof Error ? error.message : "Could not load R2 videos." }, 503);
  }
}
