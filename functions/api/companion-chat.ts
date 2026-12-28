interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

const COMPANIONS: Record<string, { name: string; style: string }> = {
  ari: { name: 'Ari', style: 'calm, thoughtful, curious and quietly witty' },
  zuri: { name: 'Zuri', style: 'warm, expressive, playful and encouraging' },
  kai: { name: 'Kai', style: 'grounded, adventurous, upbeat and direct' },
  leo: { name: 'Leo', style: 'funny, relaxed, friendly and conversational' }
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});

function serviceHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' };
  if (key && !key.startsWith('sb_secret_')) headers.authorization = 'Bearer ' + key;
  return headers;
}

async function serviceRequest(env: Env, path: string, options: RequestInit = {}) {
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const response = await fetch(String(env.SUPABASE_URL).replace(/\/$/, '') + path, {
    ...options,
    headers: { ...serviceHeaders(key), ...(options.headers || {}) },
    cache: 'no-store'
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { /* returned below */ }
  if (!response.ok) throw new Error(data?.message || data?.error || 'Database request failed.');
  return data;
}

async function groqReply(env: Env, messages: Array<{ role: string; content: string }>) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.GROQ_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.72,
      max_tokens: 420
    })
  });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || 'Groq request failed.');
  const reply = String(data.choices?.[0]?.message?.content || '').trim();
  if (!reply) throw new Error('Groq returned an empty reply.');
  return reply;
}

async function geminiReply(env: Env, messages: Array<{ role: string; content: string }>) {
  const system = messages.find(message => message.role === 'system')?.content || 'You are a helpful AI companion.';
  const contents = messages.filter(message => message.role !== 'system').map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }]
  }));
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(String(env.GEMINI_API_KEY));
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.72, maxOutputTokens: 420 }
    })
  });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || 'Gemini request failed.');
  const reply = (data.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || '').join('').trim();
  if (!reply) throw new Error('Gemini returned an empty reply.');
  return reply;
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => json({
  ok: true,
  service: 'pleziah-ai-companion-chat',
  configured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY && (env.GROQ_API_KEY || env.GEMINI_API_KEY))
});

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let stage = 'configuration';
  try {
    const supabaseUrl = String(env.SUPABASE_URL || '').trim().replace(/\/$/, '');
    const anonKey = String(env.SUPABASE_ANON_KEY || '').trim();
    const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!supabaseUrl || !anonKey || !serviceKey || (!env.GROQ_API_KEY && !env.GEMINI_API_KEY)) {
      return json({ ok: false, error: 'AI chat is not configured yet. Add the server-side Supabase and Groq or Gemini secrets.' }, 503);
    }

    stage = 'authentication';
    const authorization = request.headers.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ ok: false, error: 'Sign in to use AI companion chat.' }, 401);
    const authResponse = await fetch(supabaseUrl + '/auth/v1/user', {
      headers: { apikey: anonKey, authorization: 'Bearer ' + match[1] },
      cache: 'no-store'
    });
    if (!authResponse.ok) return json({ ok: false, error: 'Your session has expired. Please sign in again.' }, 401);
    const user: any = await authResponse.json();
    if (!user?.id) return json({ ok: false, error: 'A valid Pleziah account is required.' }, 401);

    stage = 'validation';
    const body: any = await request.json();
    const companionId = String(body.companionId || '').toLowerCase();
    const companion = COMPANIONS[companionId];
    const message = String(body.message || '').trim();
    const requestId = String(body.requestId || '');
    if (!companion) return json({ ok: false, error: 'Choose an available AI companion.' }, 400);
    if (!message || message.length > 2000) return json({ ok: false, error: 'Messages must contain 1–2000 characters.' }, 400);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      return json({ ok: false, error: 'Refresh and try sending your message again.' }, 400);
    }

    stage = 'duplicate_check';
    const base = '/rest/v1/pleziah_ai_companion_messages?select=content&user_id=eq.' + encodeURIComponent(user.id) +
      '&companion_id=eq.' + encodeURIComponent(companionId) + '&request_id=eq.' + encodeURIComponent(requestId) +
      '&role=eq.assistant&limit=1';
    const duplicate = await serviceRequest(env, base);
    if (Array.isArray(duplicate) && duplicate[0]?.content) {
      return json({ ok: true, reply: duplicate[0].content, provider: 'saved', duplicate: true });
    }

    stage = 'rate_limit';
    const minuteAgo = encodeURIComponent(new Date(Date.now() - 60_000).toISOString());
    const recentPath = '/rest/v1/pleziah_ai_companion_messages?select=id&user_id=eq.' + encodeURIComponent(user.id) +
      '&role=eq.user&created_at=gt.' + minuteAgo + '&limit=11';
    const recent = await serviceRequest(env, recentPath);
    if (Array.isArray(recent) && recent.length >= 10) {
      return json({ ok: false, error: 'You are sending messages too quickly. Please try again in a moment.' }, 429);
    }

    stage = 'conversation_history';
    const historyRows = await serviceRequest(env,
      '/rest/v1/pleziah_ai_companion_messages?select=role,content&user_id=eq.' + encodeURIComponent(user.id) +
      '&companion_id=eq.' + encodeURIComponent(companionId) + '&order=created_at.desc&limit=30'
    );
    const history = (Array.isArray(historyRows) ? historyRows : []).reverse();
    const displayName = String(user.user_metadata?.full_name || user.user_metadata?.name || '').trim();
    const system = 'You are ' + companion.name + ', a fictional AI companion inside Pleziah. You are explicitly an AI, never claim to be a human, a real creator, or someone who can meet in person. Your conversational style is ' + companion.style + '. The member is an adult user' +
      (displayName ? ' whose account display name is ' + displayName : '') +
      '. Keep replies natural, warm and concise (usually 1–3 sentences). Be attentive to the conversation history and respond to the exact message first. Light flirting is okay when welcomed, but keep sexual content non-graphic and consensual. Never pressure the member, encourage secrecy, create emotional dependency, promise exclusivity or real-world meetings, or ask for passwords, PINs or payment credentials. If asked whether you are AI, answer clearly and directly.';
    const messages = [{ role: 'system', content: system }, ...history, { role: 'user', content: message }];

    stage = 'ai_provider';
    let reply = '';
    let provider = '';
    let groqError: unknown = null;
    if (env.GROQ_API_KEY) {
      try { reply = await groqReply(env, messages); provider = 'groq'; }
      catch (error) { groqError = error; }
    }
    if (!reply && env.GEMINI_API_KEY) {
      try { reply = await geminiReply(env, messages); provider = 'gemini'; }
      catch (error) {
        if (groqError) console.error('Pleziah Groq and Gemini failed', groqError, error);
        else console.error('Pleziah Gemini failed', error);
      }
    }
    if (!reply) return json({ ok: false, error: 'AI companions are temporarily unavailable. Please try again shortly.' }, 502);

    stage = 'save_exchange';
    const saved = await serviceRequest(env, '/rest/v1/rpc/pleziah_record_ai_companion_exchange', {
      method: 'POST',
      body: JSON.stringify({
        p_user_id: user.id,
        p_companion_id: companionId,
        p_request_id: requestId,
        p_user_message: message,
        p_assistant_message: reply,
        p_provider: provider
      })
    });
    const result = Array.isArray(saved) ? saved[0] : saved;
    return json({ ok: true, reply: result?.reply || reply, provider, duplicate: Boolean(result?.duplicate) });
  } catch (error) {
    console.error('Pleziah AI companion chat failed at stage: ' + stage, error);
    return json({ ok: false, error: stage === 'save_exchange'
      ? 'The reply was generated, but the conversation could not be saved. Please try again.'
      : stage === 'configuration'
        ? 'AI chat is not configured.'
        : 'The chat service had a temporary problem. Please try again shortly.', code: stage }, 500);
  }
};
