import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Heart, MessageCircle, Sparkles, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './NotificationsPage.css';

type Notification={id:string;actor_user_id:string|null;kind:'spark_received'|'connection_made'|'message_received'|string;entity_id:string|null;read_at:string|null;created_at:string};
type Actor={user_id:string;display_name:string;avatar_url:string|null};
const messageFor=(kind:string,actor:string)=>({
 spark_received:{title:'A spark just landed',body:actor+' is interested in meeting you.',Icon:Heart},
 connection_made:{title:'It is a match',body:'You and '+actor+' have made a mutual connection.',Icon:Sparkles},
 message_received:{title:'A new message',body:actor+' sent you a private message.',Icon:MessageCircle}
}[kind]||{title:'Pleziah update',body:'You have a new notification.',Icon:Bell});

export default function NotificationsPage(){
 const navigate=useNavigate();
 const [user,setUser]=useState<any>(null);
 const [items,setItems]=useState<Notification[]>([]);
 const [actors,setActors]=useState<Record<string,Actor>>({});
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return}
  const {data:{user:current}}=await supabase.auth.getUser();
  if(!current){setUser(null);setItems([]);setLoading(false);return}
  setUser(current);
  const {data,error:loadError}=await supabase.from('pleziah_member_notifications')
   .select('id,actor_user_id,kind,entity_id,read_at,created_at')
   .eq('user_id',current.id).order('created_at',{ascending:false}).limit(100);
  if(loadError){setError(loadError.message);setLoading(false);return}
  const rows=(data||[]) as Notification[];
  setItems(rows);
  const actorIds=[...new Set(rows.map(row=>row.actor_user_id).filter((id):id is string=>!!id))];
  if(actorIds.length){
   const [{data:profiles},{data:creators}]=await Promise.all([
    supabase.from('pleziah_member_profiles').select('user_id,display_name,avatar_url').in('user_id',actorIds),
    supabase.from('pleziah_creators').select('user_id,display_name,avatar_url').in('user_id',actorIds).eq('is_approved',true).eq('is_published',true)
   ]);
   const actorMap:Record<string,Actor>={};
   (profiles||[]).forEach((profile:any)=>actorMap[profile.user_id]=profile);
   (creators||[]).forEach((creator:any)=>actorMap[creator.user_id]={user_id:creator.user_id,display_name:creator.display_name,avatar_url:creator.avatar_url});
   setActors(actorMap);
  }else setActors({});
  setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  if(!supabase||!user)return;
  const client=supabase;
  const channel=client.channel('pleziah-notifications-page-'+user.id)
   .on('postgres_changes',{event:'*',schema:'public',table:'pleziah_member_notifications',filter:'user_id=eq.'+user.id},()=>{void load()})
   .subscribe();
  return()=>{void client.removeChannel(channel)};
 },[user,load]);
 const markRead=async(item:Notification)=>{
  if(!supabase||!user||item.read_at)return;
  const readAt=new Date().toISOString();
  const {error:e}=await supabase.from('pleziah_member_notifications').update({read_at:readAt}).eq('id',item.id).eq('user_id',user.id);
  if(e){setError(e.message);return}
  setItems(previous=>previous.map(row=>row.id===item.id?{...row,read_at:readAt}:row));
 };
 const markAll=async()=>{
  if(!supabase||!user)return;
  setBusy(true);setError('');
  const readAt=new Date().toISOString();
  const {error:e}=await supabase.from('pleziah_member_notifications').update({read_at:readAt}).eq('user_id',user.id).is('read_at',null);
  if(e)setError(e.message);else setItems(previous=>previous.map(row=>({...row,read_at:row.read_at||readAt})));
  setBusy(false);
 };
 const openItem=async(item:Notification)=>{
  await markRead(item);
  if(item.kind==='message_received'&&item.entity_id)navigate('/conversations?with='+encodeURIComponent(item.entity_id));
  else navigate('/discover');
 };
 const unread=items.filter(item=>!item.read_at).length;
 if(!supabase)return <main className="pz-notifications-page"><div className="pz-notifications-empty"><Bell size={28}/><h1>Notifications</h1><p>Notifications are not available right now.</p></div></main>;
 if(!loading&&!user)return <main className="pz-notifications-page"><div className="pz-notifications-empty"><Bell size={28}/><h1>Your notifications are private.</h1><p>Sign in to see messages, sparks and new connections.</p><button onClick={()=>navigate('/')}>Join or sign in</button></div></main>;
 return <main className="pz-notifications-page">
  <header className="pz-notifications-hero"><div><span>PLEZIAH · YOUR PEOPLE</span><h1>Notifications.</h1><p>Messages, sparks and connections, all in one place.</p></div><div className="pz-notifications-count"><b>{unread}</b><small>UNREAD</small></div></header>
  <section className="pz-notifications-panel">
   <div className="pz-notifications-toolbar"><div><span>YOUR INBOX</span><b>{items.length} updates</b></div><button onClick={()=>void markAll()} disabled={!unread||busy}><CheckCheck size={15}/>{busy?'Updating…':'Mark all read'}</button></div>
   {error&&<p className="pz-notification-error">{error}</p>}
   {loading?<div className="pz-notifications-empty">Loading notifications…</div>:items.length===0?<div className="pz-notifications-empty"><Bell size={28}/><h2>Nothing new yet.</h2><p>When someone sends a spark, makes a connection or messages you, it will appear here.</p></div>:<div className="pz-notification-list">{items.map(item=>{
    const actor=actors[item.actor_user_id||''];
    const detail=messageFor(item.kind,actor?.display_name||'Someone');
    const Icon=detail.Icon;
    return <button key={item.id} className={'pz-notification-row '+(!item.read_at?'unread':'')} onClick={()=>void openItem(item)}>
     <span className="pz-notification-avatar">{actor?.avatar_url?<img src={actor.avatar_url} alt=""/>:<Icon size={19}/>}</span>
     <span className="pz-notification-copy"><b>{detail.title}</b><span>{detail.body}</span><small>{new Date(item.created_at).toLocaleString()}</small></span>
     {!item.read_at&&<i aria-label="Unread"/>}
    </button>
   })}</div>}
  </section>
 </main>;
}
