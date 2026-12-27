import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Clapperboard, Plus, ShoppingBag, UserRound, MessageCircle, Sparkles, Radio, Users } from 'lucide-react';
import { useState } from 'react';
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
 {label:'Explore Creators',detail:'Meet approved Pleziah creators',to:'/models',Icon:ShoppingBag}
];
export default function PleziahSectionsNav(){
 const location=useLocation(),navigate=useNavigate();const [open,setOpen]=useState(false);
 if(location.pathname.startsWith('/central-admin')||location.pathname.startsWith('/dash')||location.pathname==='/auth/callback')return null;
 return <nav className="pz-main-nav" aria-label="Pleziah main navigation">
  <NavLink to="/" className="pz-nav-brand"><span>P</span><b>PLEZIAH</b><small>AFTER DARK</small></NavLink>
  <div className="pz-nav-links pz-nav-primary">{links.slice(0,3).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}</div>
  <div className="pz-plus-wrap"><button className="pz-nav-live" onClick={()=>setOpen(v=>!v)} aria-label="Open connection options" aria-expanded={open}><Plus size={25}/></button>{open&&<div className="pz-plus-menu">{choices.map(({label,detail,to,Icon})=><button key={to+label} onClick={()=>{setOpen(false);navigate(to)}}><Icon size={18}/><span><b>{label}</b><small>{detail}</small></span></button>)}</div>}</div>
  <div className="pz-nav-links pz-nav-right">{links.slice(3).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}<NavLink to="/toys"><ShoppingBag size={17}/><span>Toys</span></NavLink></div>
 </nav>;
}