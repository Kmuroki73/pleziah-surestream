import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Send, ShieldCheck, UserRound, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import '../social.css';

type Conversation={id:string;user_one:string;user_two:string;last_message_at:string};
type Message={id:string;conversation_id:string;sender_id:string;body:string;created_at:string;read_at:string|null};
type Member={user_id:string;display_name:string;avatar_url:string|null;bio?:string};

export default function ConversationsPage(){
 const navigate=useNavigate(); const [params]=useSearchParams();
 const [user,setUser]=useState<any>(null); const [conversations,setConversations]=useState<Conversation[]>([]);
 const [members,setMembers]=useState<Record<string,Member>>({}); const [latestMessages,setLatestMessages]=useState<Record<string,Message>>({}); const [unread,setUnread]=useState<Record<string,number>>({}); const [active,setActive]=useState('');
 const [messages,setMessages]=useState<Message[]>([]); const [draft,setDraft]=useState('');
 const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
 const load=useCallback(async()=>{
  if(!supabase)return;
  const {data:{user:u}}=await supabase.auth.getUser();
  if(!u){setUser(null);setLoading(false);return;} setUser(u);await supabase.rpc('pleziah_ensure_member_profile',{});
  const {error:e,data}=await supabase.from('pleziah_direct_conversations').select('id,user_one,user_two,last_message_at').or('user_one.eq.'+u.id+',user_two.eq.'+u.id).order('last_message_at',{ascending:false});
  if(e){setError(e.message);setLoading(false);return;}
  const rows=(data||[]) as Conversation[];setConversations(rows);
  const ids=[...new Set(rows.map(c=>c.user_one===u.id?c.user_two:c.user_one))];
  if(ids.length){const {data:profiles}=await supabase.from('pleziah_member_profiles').select('user_id,display_name,avatar_url,bio').in('user_id',ids);setMembers(Object.fromEntries((profiles||[]).map((p:any)=>[p.user_id,p])));const [{data:recent},{data:unreadRows}]=await Promise.all([supabase.from('pleziah_direct_messages').select('id,conversation_id,sender_id,body,created_at,read_at').in('conversation_id',rows.map(x=>x.id)).order('created_at',{ascending:false}).limit(200),supabase.from('pleziah_direct_messages').select('conversation_id').in('conversation_id',rows.map(x=>x.id)).neq('sender_id',u.id).is('read_at',null)]);const latest:Record<string,Message>={};(recent||[]).forEach((m:any)=>{if(!latest[m.conversation_id])latest[m.conversation_id]=m});setLatestMessages(latest);const counts:Record<string,number>={};(unreadRows||[]).forEach((m:any)=>counts[m.conversation_id]=(counts[m.conversation_id]||0)+1);setUnread(counts);}
  setActive(current=>current||params.get('with')||rows[0]?.id||'');setLoading(false);
 },[params]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  const client=supabase;if(!client||!active||!user)return;
  let alive=true;
  const getMessages=async()=>{const {data,error:e}=await client.from('pleziah_direct_messages').select('id,conversation_id,sender_id,body,created_at,read_at').eq('conversation_id',active).order('created_at',{ascending:true}).limit(200);if(!alive)return;if(e){setError(e.message);return;}setMessages((data||[]) as Message[]);await client.rpc('pleziah_mark_conversation_read',{p_conversation_id:active});setUnread(prev=>({...prev,[active]:0}));};
  void getMessages();
  const channel=client.channel('pleziah-dm-'+active).on('postgres_changes',{event:'INSERT',schema:'public',table:'pleziah_direct_messages',filter:'conversation_id=eq.'+active},payload=>{const m=payload.new as Message;setMessages(prev=>prev.some(x=>x.id===m.id)?prev:[...prev,m]);setLatestMessages(prev=>({...prev,[active]:m}));if(m.sender_id!==user.id){void client.rpc('pleziah_mark_conversation_read',{p_conversation_id:active});setUnread(prev=>({...prev,[active]:0}));}}).subscribe();
  return()=>{alive=false;void client.removeChannel(channel)};
 },[active,user]);
 const current=conversations.find(c=>c.id===active);
 const otherId=current?(current.user_one===user?.id?current.user_two:current.user_one):'';
 const other=members[otherId];
 const previews=useMemo(()=>({...latestMessages,...Object.fromEntries(messages.map(m=>[m.conversation_id,m]))}),[latestMessages,messages]);
 const send=async(e:FormEvent)=>{e.preventDefault();const body=draft.trim();if(!body||!supabase||!user||!active)return;setBusy(true);setError('');const {error:e2}=await supabase.from('pleziah_direct_messages').insert({conversation_id:active,sender_id:user.id,body});if(e2)setError(e2.message);else setDraft('');setBusy(false);};
 const startWith=async(id:string)=>{if(!supabase)return;const {data,error:e}=await supabase.rpc('pleziah_start_conversation',{p_other_user_id:id});if(e){setError(e.message);return;}await load();setActive(data as string);};
 const selectConversation=async(id:string)=>setActive(id);
 if(!supabase)return <main className="pz-social-page"><div className="pz-social-empty">Messaging is not configured.</div></main>;
 if(!user&&!loading)return <main className="pz-social-page"><div className="pz-social-empty"><MessageCircle size={28}/><h1>Sign in to your messages</h1><p>Your conversations are private to you and the other member.</p><button onClick={()=>navigate('/')}>Sign in to Pleziah</button></div></main>;
 return <main className="pz-social-page">
  <header className="pz-social-page-head"><div><span className="pz-social-kicker">YOUR PEOPLE</span><h1>Messages</h1><p>Real conversations. Just between you and them.</p></div><div className="pz-chat-header-actions"><button className="pz-social-back" onClick={()=>navigate('/companion-chat')}><Sparkles size={15}/> AI Companions</button><button className="pz-social-back" onClick={()=>navigate('/discover')}><ArrowLeft size={15}/> Discover</button></div></header>
  {error&&<p className="pz-social-error">{error}</p>}
  <div className="pz-chat-layout">
   <aside className="pz-chat-list"><div className="pz-chat-list-head"><b>Conversations</b><span>{conversations.length}</span></div>
    {loading?<p className="pz-social-muted">Loading conversations…</p>:conversations.length===0?<div className="pz-chat-no-list"><MessageCircle size={25}/><b>No messages yet</b><p>Find someone whose vibe matches yours and say hello.</p><button onClick={()=>navigate('/discover')}>Find people</button></div>:conversations.map(c=>{const id=c.user_one===user.id?c.user_two:c.user_one;const m=members[id];const last=previews[c.id];return <button key={c.id} className={'pz-chat-row '+(active===c.id?'active':'')} onClick={()=>selectConversation(c.id)}><span className="pz-chat-avatar">{m?.avatar_url?<img src={m.avatar_url} alt=""/>:<UserRound size={19}/>}</span><span className="pz-chat-row-copy"><b>{m?.display_name||'Pleziah member'}</b><small>{last?.body||'Start a conversation'}</small></span><span className="pz-chat-row-time">{unread[c.id]>0?<b className="pz-chat-unread">{unread[c.id]}</b>:last?new Date(last.created_at).toLocaleDateString():'New'}</span></button>})}
   </aside>
   <section className="pz-chat-window">
    {!current?<div className="pz-chat-placeholder"><MessageCircle size={32}/><h2>Your next conversation starts here.</h2><p>Choose a conversation or discover someone new.</p></div>:<>
     <header className="pz-chat-head"><span className="pz-chat-avatar">{other?.avatar_url?<img src={other.avatar_url} alt=""/>:<UserRound size={19}/>}</span><div><b>{other?.display_name||'Pleziah member'}</b><small><ShieldCheck size={12}/> Private conversation</small></div></header>
     <div className="pz-chat-messages">{messages.map(m=><div key={m.id} className={'pz-chat-bubble '+(m.sender_id===user.id?'mine':'')}>{m.body}<small>{new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{m.sender_id===user.id&&m.read_at?' · Seen':''}</small></div>)}</div>
     <form className="pz-chat-compose" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Message '+(other?.display_name||'member')+'…'} maxLength={2000} required/><button disabled={busy||!draft.trim()} aria-label="Send message"><Send size={17}/></button></form>
     <p className="pz-chat-safety">Be respectful. Only message consenting adults. You can leave a conversation at any time.</p>
    </>}
   </section>
  </div>
 </main>;
}