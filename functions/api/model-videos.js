import {
  isVideoKey, json, listR2VideoObjects, marketAllowed, r2Prefix,
  requirePleziahAdmin, serviceDb, videoLane
} from "../_lib/pleziah-r2.js";

const safePublicMedia = object => {
  const custom = object.customMetadata || {};
  return custom.rightsConfirmed === "true" &&
    (!custom.moderation || custom.moderation === "approved");
};
const filename = key => key.slice(key.lastIndexOf("/") + 1);

export async function onRequestGet({ request, env }) {
  try {
    if (!env.PLEZIAH_R2) return json({ ok: false, error: "Cloudflare Pages is missing the PLEZIAH_R2 bucket binding." }, 503);
    const url = new URL(request.url);
    const adminMode = url.searchParams.get("admin") === "1";
    if (adminMode) {
      if (!(await requirePleziahAdmin(request, env))) return json({ ok: false, error: "Pleziah administrator access required." }, 403);
    } else if (!marketAllowed(request, env)) {
      return json({ ok: false, error: "The adult catalogue is not enabled for this market." }, 451);
    }

    const prefix = r2Prefix(env);
    const objects = await listR2VideoObjects(env.PLEZIAH_R2, prefix);
    if (adminMode) {
      const mappings = await serviceDb(env, "/rest/v1/pleziah_model_videos?select=id,storage_key,lane,model_id,title,caption,status,sort_order").catch(() => null);
      const mappingByKey = new Map((Array.isArray(mappings) ? mappings : []).map(row => [row.storage_key, row]));
      const modelRows = await serviceDb(env, "/rest/v1/pleziah_ai_models?select=id,display_name").catch(() => []);
      const modelNames = new Map((Array.isArray(modelRows) ? modelRows : []).map(row => [row.id, row.display_name]));
      const videos = objects.filter(object => isVideoKey(object.key, prefix)).map(object => {
        const mapping = mappingByKey.get(object.key), relative = object.key.slice(prefix.length), fileName = filename(relative);
        const custom = object.customMetadata || {}, suggestedModelId = custom.model_id || custom.modelId || "";
        return {
          storageKey: object.key, fileName, lane: mapping?.lane || videoLane(object.key, prefix),
          size: object.size || 0, uploadedAt: object.uploaded?.toISOString?.() || null,
          modelId: mapping?.model_id || suggestedModelId || "",
          modelName: modelNames.get(mapping?.model_id || suggestedModelId) || "",
          title: mapping?.title || custom.title || fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
          caption: mapping?.caption || custom.caption || "", status: mapping?.status || "unassigned", videoId: mapping?.id || null
        };
      }).sort((a, b) => a.lane.localeCompare(b.lane) || a.fileName.localeCompare(b.fileName));
      return json({ ok: true, prefix, total: videos.length, videos, mappingReady: Array.isArray(mappings) });
    }

    // Public viewing needs no member login or Supabase model assignment.
    const [mappingRows, modelRows] = await Promise.all([
      serviceDb(env, "/rest/v1/pleziah_model_videos?select=id,storage_key,lane,model_id,title,caption,sort_order,status").catch(() => []),
      serviceDb(env, "/rest/v1/pleziah_ai_models?select=id,display_name,age,age_verified,is_published").catch(() => [])
    ]);
    const mappingByKey = new Map((Array.isArray(mappingRows) ? mappingRows : []).map(row => [row.storage_key, row]));
    const modelById = new Map((Array.isArray(modelRows) ? modelRows : [])
      .filter(model => model.is_published && model.age_verified && Number(model.age) >= 21 && Number(model.age) <= 35)
      .map(model => [model.id, model]));
    const videos = [];

    for (const object of objects) {
      if (!isVideoKey(object.key, prefix)) continue;
      const lane = videoLane(object.key, prefix);
      if ((lane !== "models" && lane !== "shorts") || !safePublicMedia(object)) continue;
      const custom = object.customMetadata || {}, fileName = filename(object.key), mapping = mappingByKey.get(object.key);

      if (lane === "models" && mapping) {
        if (mapping.status !== "published") continue;
        const model = modelById.get(mapping.model_id);
        if (!model) continue;
        videos.push({
          id: mapping.id, storageKey: object.key, lane: "models",
          title: mapping.title || custom.title || fileName, caption: mapping.caption || custom.caption || "",
          modelId: mapping.model_id, modelName: model.display_name, size: object.size || 0,
          uploadedAt: object.uploaded?.toISOString?.() || null,
          playbackUrl: "/api/model-video?key=" + encodeURIComponent(object.key)
        });
        continue;
      }

      // Unassigned but rights-confirmed media stays watchable without chat.
      videos.push({
        id: "r2-" + lane + ":" + object.key, storageKey: object.key, lane,
        title: String(custom.title || fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") || "Pleziah video"),
        caption: String(custom.caption || ""), modelId: null,
        modelName: lane === "models" ? String(custom.modelName || custom.model_name || "Pleziah Creator") : null,
        size: object.size || 0, uploadedAt: object.uploaded?.toISOString?.() || null,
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
