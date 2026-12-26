import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Clapperboard, Plus, ShoppingBag, UserRound, MessageCircle } from 'lucide-react';
import './PleziahSectionsNav.css';

const links = [
  {to:'/models',label:'Models & Chat',Icon:Heart},
  {to:'/adult/shorts',label:'XXXShorts',Icon:Clapperboard},
  {to:'/toys',label:'Toys',Icon:ShoppingBag},
  {to:'/profile',label:'Profile',Icon:UserRound},
];
export default function PleziahSectionsNav(){
  const location=useLocation(),navigate=useNavigate();
  if(location.pathname.startsWith('/central-admin')||location.pathname.startsWith('/dash'))return null;
  return <nav className="pz-main-nav" aria-label="Pleziah main navigation">
    <NavLink to="/models" className="pz-nav-brand" aria-label="Pleziah home"><span>P</span><b>PLEZIAH</b><small>AFTER DARK</small></NavLink>
    <div className="pz-nav-links">{links.slice(0,2).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}</div>
    <button className="pz-nav-live" onClick={()=>navigate('/go-live')} aria-label="Create a live session"><Plus size={23}/><span>GO LIVE</span></button>
    <div className="pz-nav-links pz-nav-right">{links.slice(2).map(({to,label,Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={17}/><span>{label}</span></NavLink>)}<NavLink to="/conversations" className={({isActive})=>isActive?'active':''}><MessageCircle size={17}/><span>Chat</span></NavLink></div>
  </nav>;
}
