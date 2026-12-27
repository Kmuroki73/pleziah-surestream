import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Clapperboard, Plus, ShoppingBag, UserRound, MessageCircle, MapPin, Users, CalendarHeart } from 'lucide-react';
import { useState } from 'react';
import './PleziahSectionsNav.css';

const links = [
  {to:'/models',label:'Live Models',Icon:Heart},
  {to:'/adult/shorts',label:'Shorts',Icon:Clapperboard},
  {to:'/toys',label:'Toys',Icon:ShoppingBag},
  {to:'/profile',label:'Profile',Icon:UserRound},
];
const plusChoices = [
  {label:'Who Wanna F#ck Around You',detail:'Discover adults nearby',to:'/models?intent=nearby',Icon:MapPin},
  {label:'Hook Ups',detail:'Meet people looking to connect',to:'/models?intent=hookups',Icon:Users},
  {label:'Plan a Date',detail:'Make a plan and meet up',to:'/models?intent=date',Icon:CalendarHeart},
];
export default function PleziahSectionsNav(){
  const location=useLocation(),navigate=useNavigate();
  const [plusOpen,setPlusOpen]=useState(false);
  if(location.pathname.startsWith('/central-admin')||location.pathname.startsWith('/dash'))return null;
  return <nav className="pz-main-nav" aria-label="Pleziah main navigation">
    <NavLink to="/models" className="pz-nav-brand" aria-label="Pleziah home"><span>P</span><b>PLEZIAH</b><small>AFTER DARK</small></NavLink>
    <div className="pz-nav-links">{links.slice(0,2).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}</div>
    <div className="pz-plus-wrap">
      <button className="pz-nav-live" onClick={()=>setPlusOpen(v=>!v)} aria-label="Open connection options" aria-expanded={plusOpen}><Plus size={25}/></button>
      {plusOpen&&<div className="pz-plus-menu">{plusChoices.map(({label,detail,to,Icon})=><button key={to} onClick={()=>{setPlusOpen(false);navigate(to)}}><Icon size={18}/><span><b>{label}</b><small>{detail}</small></span></button>)}</div>}
    </div>
    <div className="pz-nav-links pz-nav-right">{links.slice(2).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}<NavLink to="/conversations" className={({isActive})=>isActive?'active':''}><MessageCircle size={17}/><span>Chat</span></NavLink></div>
  </nav>;
}