import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MessageCircle, Radio, Send, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './PleziahChatPage.css';

type LoungeMessage = { id:string; display_name:string; body:string; created_at:string };
const ROOM_KEY = 'pleziah-after-dark-lounge';
function getVisitorId() {
  try {
    let id = localStorage.getItem('pleziah-feed-visitor-v1');
    if (!id) { id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'guest-' + Math.random().toString(36).slice(2); localStorage.setItem('pleziah-feed-visitor-v1', id); }
    return id;
  } catch { return 'guest-' + Math.random().toString(36).slice(2); }
}
export default function PleziahChatPage() {
  const visitorId = useMemo(getVisitorId, []);
  const [messages,setMessages] = useState<LoungeMessage[]>([]);
  const [name,setName] = useState(()=>{try{return localStorage.getItem('pleziah-feed-display-name')||'Guest'}catch{return 'Guest'}});
  const [body,setBody] = useState('');
  const [loading,setLoading] = useState(true);
  const [sending,setSending] = useState(false);
  const [notice,setNotice] = useState('');
  const load = useCallback(async () => {
    if (!supabase) { setNotice('Connect Supabase in Cloudflare Pages to activate community chat.'); setLoading(false); return; }
    const {data,error} = await supabase.from('pleziah_bundled_video_comments')
      .select('id,display_name,body,created_at').eq('video_key',ROOM_KEY)
      .order('created_at',{ascending:false}).limit(100);
    if (error) setNotice('Chat is temporarily unavailable. Check the Supabase connection and table permissions.');
    else { setMessages(((data||[]) as LoungeMessage[]).reverse()); setNotice(''); }
    setLoading(false);
  },[]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),9000);return()=>window.clearInterval(timer)},[load]);
  async function send(event:FormEvent) {
    event.preventDefault(); if(!supabase||!body.trim()||sending)return;
    const cleanName=(name.trim()||'Guest').slice(0,40);
    setSending(true);setNotice('');
    try{localStorage.setItem('pleziah-feed-display-name',cleanName)}catch{}
    const {error}=await supabase.from('pleziah_bundled_video_comments').insert({
      video_key:ROOM_KEY,visitor_id:visitorId,display_name:cleanName,body:body.trim().slice(0,500)
    });
    if(error)setNotice(error.message);
    else{setBody('');await load();}
    setSending(false);
  }
  return <main className="pc-page">
    <header className="pc-header"><Link to="/" className="pc-brand"><b>P</b><span>PLEZIAH</span><small>COMMUNITY</small></Link><nav><Link to="/adult/shorts">Shorts</Link><Link to="/adult">Live</Link><Link to="/toys">Toys</Link></nav><Link className="pc-back" to="/"><ArrowLeft size={14}/> Home</Link></header>
    <section className="pc-hero"><div><span className="pc-kicker"><Sparkles size={13}/> PLEZIAH COMMUNITY</span><h1>After Dark <em>Lounge.</em></h1><p>A shared community room for adults to talk, meet the moment and exchange ideas. Public messages — not private DMs.</p><div className="pc-room-status"><span/><b>COMMUNITY LOUNGE</b><small>Be kind · Keep it consensual · Protect your privacy</small></div></div><div className="pc-hero-art"><div><MessageCircle size={38}/></div><span><Users size={14}/> Open conversation</span></div></section>
    <div className="pc-layout">
      <section className="pc-chat-card">
        <div className="pc-chat-head"><div><span className="pc-kicker"><Radio size={12}/> PUBLIC ROOM</span><h2>The Lounge</h2></div><span className="pc-online"><i/> Refreshes live</span></div>
        <div className="pc-message-list">
          {loading?<div className="pc-empty">Loading the lounge…</div>:messages.length===0?<div className="pc-empty"><MessageCircle size={25}/><b>Start the conversation.</b><span>Keep it friendly, respectful and free of personal details.</span></div>:messages.map((message)=><article className="pc-message" key={message.id}><span className="pc-avatar">{(message.display_name||'G').slice(0,1).toUpperCase()}</span><div><header><b>{message.display_name||'Guest'}</b><time>{new Date(message.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time></header><p>{message.body}</p></div></article>)}
        </div>
        <form className="pc-compose" onSubmit={send}><label>Display name<input value={name} onChange={e=>setName(e.target.value)} maxLength={40} placeholder="Guest"/></label><div><input value={body} onChange={e=>setBody(e.target.value)} maxLength={500} placeholder="Share a thought with the room…" aria-label="Message"/><button disabled={!body.trim()||sending||!supabase} aria-label="Send message"><Send size={17}/></button></div><small>Messages are public. Do not share phone numbers, locations, financial details or private images.</small></form>
        {notice&&<p className="pc-notice" role="status">{notice}</p>}
      </section>
      <aside className="pc-side"><div><ShieldCheck size={21}/><h3>Respect comes first.</h3><p>Only consenting adults. No harassment, coercion, threats, doxxing or non-consensual content.</p></div><div><Users size={21}/><h3>A shared space.</h3><p>Choose an alias and keep conversations public. This room does not offer private messaging.</p></div><div><Sparkles size={21}/><h3>Keep exploring.</h3><Link to="/adult/shorts">Watch Shorts <ArrowUpRight size={14}/></Link><Link to="/adult">Find live creators <ArrowUpRight size={14}/></Link></div></aside>
    </div>
    <footer className="pc-footer">© 2026 Pleziah · Adults only · Community standards apply</footer>
  </main>;
}
