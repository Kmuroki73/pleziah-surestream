import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function PleziahPresence(){
 const [count,setCount]=useState(0);const [notice,setNotice]=useState('');
 useEffect(()=>{
  if(!supabase)return;
  let channel:any=null;let timer:number|undefined;let joined=false;let currentId='';
  const clear=()=>{if(channel){void supabase!.removeChannel(channel);channel=null;}setCount(0);joined=false;};
  const start=async(user:any)=>{
   clear();currentId=user.id;
   const {data:profile}=await supabase!.from('pleziah_member_profiles').select('show_online_status').eq('user_id',user.id).maybeSingle();
   channel=supabase!.channel('pleziah-community-presence',{config:{presence:{key:user.id}}});
   channel.on('presence',{event:'sync'},()=>{const state=channel?.presenceState?.()||{};setCount(Object.keys(state).length)});
   channel.on('presence',{event:'join'},({key}:any)=>{if(joined&&key!==currentId){setNotice('Someone just joined Pleziah. Say hello.');if(timer)window.clearTimeout(timer);timer=window.setTimeout(()=>setNotice(''),4200)}});
   channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'pleziah_public_activity'},(payload:any)=>{const text=payload.new?.message;if(text){setNotice(text);if(timer)window.clearTimeout(timer);timer=window.setTimeout(()=>setNotice(''),5200)}});
   channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'pleziah_member_notifications',filter:'user_id=eq.'+user.id},(payload:any)=>{const kind=payload.new?.kind;setNotice(kind==='message_received'?'You have a new private message.':kind==='connection_made'?'It’s a mutual connection. Say hello!':'Someone sent you a spark.');if(timer)window.clearTimeout(timer);timer=window.setTimeout(()=>setNotice(''),5200)});
   channel.subscribe(async(status:string)=>{if(status==='SUBSCRIBED'){if(profile?.show_online_status!==false)await channel.track({online:true,at:new Date().toISOString()});joined=true}});
  };
  void supabase.auth.getUser().then(({data})=>{if(data.user)void start(data.user)});
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user)void start(session.user);else clear()});
  return()=>{subscription.unsubscribe();if(timer)window.clearTimeout(timer);clear()};
 },[]);
 if(!count&&!notice)return null;
 return <div className="pz-presence-wrap">{count>0&&<div className="pz-presence-pill"><i/><Users size={13}/><b>{count.toLocaleString()}</b> online</div>}{notice&&<div className="pz-presence-toast" role="status">{notice}</div>}</div>;
}