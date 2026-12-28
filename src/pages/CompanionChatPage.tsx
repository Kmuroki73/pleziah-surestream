import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, CheckCircle2, LockKeyhole, MessageCircle, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './CompanionChatPage.css';

type Companion = { id: string; name: string; role: string; description: string; initials: string };
type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; created_at: string };

const companions: Companion[] = [
  { id: 'ari', name: 'Ari', role: 'Thoughtful & curious', description: 'Travel, books and conversations that go a little deeper.', initials: 'A' },
  { id: 'zuri', name: 'Zuri', role: 'Warm & playful', description: 'Music, confidence, humour and lively banter.', initials: 'Z' },
  { id: 'kai', name: 'Kai', role: 'Adventurous & grounded', description: 'Fitness, new experiences and fresh perspectives.', initials: 'K' },
  { id: 'leo', name: 'Leo', role: 'Easygoing & funny', description: 'Football, culture and a relaxed chat.', initials: 'L' }
];

export default function CompanionChatPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [ageOK, setAgeOK] = useState(false);
  const [activeId, setActiveId] = useState(companions[0].id);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const active = useMemo(() => companions.find(item => item.id === activeId) || companions[0], [activeId]);

  useEffect(() => {
    try { setAgeOK(localStorage.getItem('pleziah-18-confirmed-v2') === 'yes'); } catch { setAgeOK(false); }
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session || null);
      setUser(data.session?.user || null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!alive) return;
      setSession(nextSession);
      setUser(nextSession?.user || null);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !user || !ageOK) { setMessages([]); return; }
    let alive = true;
    setLoading(true);
    supabase.from('pleziah_ai_companion_messages')
      .select('id,role,content,created_at')
      .eq('user_id', user.id)
      .eq('companion_id', activeId)
      .order('created_at', { ascending: true })
      .limit(100)
      .then(({ data, error: queryError }) => {
        if (!alive) return;
        if (queryError) setError('Chat history is unavailable. Check the Pleziah database migration.');
        else setMessages((data || []) as ChatMessage[]);
        setLoading(false);
      });
    return () => { alive = false; };
  }, [user, activeId, ageOK]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const confirmAge = () => {
    try { localStorage.setItem('pleziah-18-confirmed-v2', 'yes'); } catch { /* storage may be unavailable */ }
    setAgeOK(true);
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !supabase || !session?.access_token || sending) return;
    if (message.length > 2000) { setError('Please keep messages under 2,000 characters.'); return; }
    setSending(true);
    setError('');
    const requestId = crypto.randomUUID();
    try {
      const response = await fetch('/api/companion-chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ companionId: activeId, message, requestId })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok || typeof result.reply !== 'string') {
        throw new Error(result.error || 'Could not send your message.');
      }
      const now = new Date().toISOString();
      setMessages(current => [...current,
        { id: requestId + '-user', role: 'user', content: message, created_at: now },
        { id: requestId + '-assistant', role: 'assistant', content: result.reply, created_at: now }
      ]);
      setDraft('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chat is temporarily unavailable.');
    } finally {
      setSending(false);
    }
  };

  if (!supabase) return <main className="pz-social-page"><div className="pz-social-empty"><LockKeyhole size={28}/><h1>Chat is unavailable</h1><p>Pleziah sign-in is not configured on this deployment.</p></div></main>;
  if (loading && !user) return <main className="pz-companion-page"><div className="pz-companion-loading">Opening your AI lounge…</div></main>;

  return <main className="pz-companion-page">
    <header className="pz-companion-header">
      <div><span className="pz-social-kicker"><Sparkles size={13}/> PLEZIAH AI LOUNGE</span><h1>Meet your AI companions.</h1><p>Private, profile-based AI conversations. Every companion is clearly labelled as AI.</p></div>
      <div className="pz-companion-header-actions"><Link to="/conversations"><MessageCircle size={15}/> Human chats</Link><Link to="/discover"><ArrowLeft size={15}/> Discover</Link></div>
    </header>
    {!ageOK ? <section className="pz-companion-gate"><ShieldCheck size={28}/><h2>Adults only · 18+</h2><p>Confirm that you are 18 or older before opening the Pleziah AI lounge. This is a self-attestation, not formal age verification.</p><button onClick={confirmAge}>I am 18 or older <CheckCircle2 size={16}/></button></section>
      : !user ? <section className="pz-companion-gate"><LockKeyhole size={28}/><h2>Sign in to your AI lounge</h2><p>Your companion conversations are private and saved to your Pleziah account.</p><button onClick={() => navigate('/')}>Join / Sign in <ArrowLeft size={16}/></button></section>
      : <section className="pz-companion-layout">
        <aside className="pz-companion-roster">
          <div className="pz-companion-roster-head"><b>Your companions</b><span>AI · 18+</span></div>
          {companions.map(item => <button key={item.id} className={'pz-companion-choice ' + (activeId === item.id ? 'active' : '')} onClick={() => { setActiveId(item.id); setError(''); }}>
            <span className="pz-companion-avatar">{item.initials}<i><Bot size={11}/></i></span>
            <span className="pz-companion-choice-copy"><b>{item.name}</b><small>{item.role}</small><em>{item.description}</em></span>
          </button>)}
          <p className="pz-companion-disclosure">AI-generated replies. Not human profiles, real creators or people available to meet.</p>
        </aside>
        <section className="pz-companion-window">
          <header className="pz-companion-chat-head"><span className="pz-companion-avatar">{active.initials}<i><Bot size={11}/></i></span><div><b>{active.name}</b><small><span/> AI companion · private chat</small></div><span className="pz-companion-verified"><ShieldCheck size={14}/> AI labelled</span></header>
          <div className="pz-companion-messages">
            {loading ? <div className="pz-companion-loading">Loading your conversation…</div> : messages.length ? messages.map(item => <article key={item.id} className={'pz-companion-bubble ' + (item.role === 'user' ? 'mine' : '')}><p>{item.content}</p><small>{new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{item.role === 'assistant' ? ' · AI' : ''}</small></article>) : <div className="pz-companion-welcome"><span><Bot size={23}/></span><b>Start a conversation with {active.name}.</b><p>{active.description} Ask a question, share a thought or just say hello.</p></div>}
            {sending && <div className="pz-companion-typing" aria-label={active.name + ' is replying'}><i/><i/><i/></div>}
            <div ref={endRef}/>
          </div>
          <form className="pz-companion-compose" onSubmit={send}><textarea value={draft} onChange={event => setDraft(event.target.value)} rows={1} maxLength={2000} placeholder={'Message ' + active.name + '…'} required/><button disabled={sending || !draft.trim()} aria-label="Send message"><Send size={17}/></button></form>
          <p className="pz-companion-footnote">Keep it respectful. Light flirting is okay; replies stay non-graphic. Your chat history is private to your account.</p>
        </section>
      </section>}
    {error && <p className="pz-companion-error" role="alert">{error}</p>}
  </main>;
}
