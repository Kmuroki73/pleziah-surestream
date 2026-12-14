function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export async function onRequestGet({ env }) {
  const supabaseUrl = String(env.SUPABASE_URL || "").trim();
  const supabaseAnonKey = String(env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return json({
      configured: false,
      missing: {
        supabaseUrl: !supabaseUrl,
        supabaseAnonKey: !supabaseAnonKey
      },
      message: "Set SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY) in this Cloudflare Pages project."
    }, 503);
  }
  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) {
      return json({ configured: false, message: "SUPABASE_URL must be the HTTPS URL of the selected Supabase project." }, 500);
    }
  } catch {
    return json({ configured: false, message: "SUPABASE_URL is not a valid URL." }, 500);
  }
  // The anon/publishable key is designed for browser use with RLS. Never
  // return SUPABASE_SERVICE_ROLE_KEY or any payment-provider secret here.
  return json({ configured: true, supabaseUrl, supabaseAnonKey });
}
