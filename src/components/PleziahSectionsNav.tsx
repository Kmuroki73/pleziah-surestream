import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Clapperboard, Plus, ShoppingBag, UserRound, MessageCircle, Sparkles, Radio, Users, Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import './PleziahSectionsNav.css';
const links=[
 {to:'/',label:'Home',Icon:Heart},
 {to:'/discover',label:'Discover',Icon:Sparkles},
 {to:'/adult/shorts',label:'Shorts',Icon:Clapperboard},
 {to:'/models',label:'Creators',Icon:UserRound},
 {to:'/conversations',label:'Chats',Icon:MessageCircle}
];
const choices=[
 {label:'Go Live',detail:'Set up a room for your community',to:'/live/create',Icon:Radio},
 {label:'Find My Match',detail:'People who fit your vibe',to:'/discover',Icon:Heart},
 {label:'Private Room',detail:'Invite someone you connected with',to:'/conversations',Icon:Users},
 {label:'AI Companions',detail:'Private chats with clearly labelled AI personalities',to:'/companion-chat',Icon:Sparkles},
 {label:'Explore Creators',detail:'Meet approved Pleziah creators',to:'/models',Icon:ShoppingBag}
];
export default function PleziahSectionsNav(){
 const location=useLocation(),navigate=useNavigate();const [open,setOpen]=useState(false);const [unread,setUnread]=useState(0);
 useEffect(()=>{
  const client=supabase;if(!client)return;
  let alive=true;let channel:any=null;
  const attach=async()=>{
   const {data:{user}}=await client.auth.getUser();
   if(!alive)return;
   if(!user){setUnread(0);return}
   const refresh=async()=>{
    const {count}=await client.from('pleziah_member_notifications').select('id',{count:'exact',head:true}).eq('user_id',user.id).is('read_at',null);
    if(alive)setUnread(count||0);
   };
   await refresh();
   if(!channel)channel=client.channel('pleziah-nav-notifications-'+user.id)
    .on('postgres_changes',{event:'*',schema:'public',table:'pleziah_member_notifications',filter:'user_id=eq.'+user.id},()=>{void refresh()})
    .subscribe();
  };
  void attach();
  const {data:{subscription}}=client.auth.onAuthStateChange(()=>{
   if(channel){void client.removeChannel(channel);channel=null}
   setUnread(0);void attach();
  });
  return()=>{alive=false;subscription.unsubscribe();if(channel)void client.removeChannel(channel)};
 },[]);
 if(location.pathname.startsWith('/central-admin')||location.pathname.startsWith('/dash')||location.pathname==='/auth/callback')return null;
 return <nav className="pz-main-nav" aria-label="Pleziah main navigation">
  <NavLink to="/" className="pz-nav-brand"><span>P</span><b>PLEZIAH</b><small>AFTER DARK</small></NavLink>
  <div className="pz-nav-links pz-nav-primary">{links.slice(0,3).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}</div>
  <div className="pz-plus-wrap"><button className="pz-nav-live" onClick={()=>setOpen(v=>!v)} aria-label="Open connection options" aria-expanded={open}><Plus size={25}/></button>{open&&<div className="pz-plus-menu">{choices.map(({label,detail,to,Icon})=><button key={to+label} onClick={()=>{setOpen(false);navigate(to)}}><Icon size={18}/><span><b>{label}</b><small>{detail}</small></span></button>)}</div>}</div>
  <div className="pz-nav-links pz-nav-right">{links.slice(3).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}<NavLink to="/notifications" className={({isActive})=>'pz-nav-notifications '+(isActive?'active':'')} aria-label={'Notifications, '+unread+' unread'}><Bell size={17}/><span>Alerts</span>{unread>0&&<i>{unread>9?'9+':unread}</i>}</NavLink><NavLink to="/toys"><ShoppingBag size={17}/><span>Toys</span></NavLink></div>
 </nav>;
}
