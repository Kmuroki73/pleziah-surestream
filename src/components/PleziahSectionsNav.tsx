import { NavLink } from 'react-router-dom';
import { Radio, Clapperboard, Trophy, ShoppingBag, Scissors } from 'lucide-react';
import './PleziahSectionsNav.css';

const items = [
  {to:'/adult',label:'Live',Icon:Radio},
  {to:'/adult/shorts',label:'Shorts',Icon:Clapperboard},
  {to:'/challenges',label:'Challenges',Icon:Trophy},
  {to:'/toys',label:'Toys',Icon:ShoppingBag},
  {to:'/creator/shorts',label:'Creator Studio',Icon:Scissors},
];
export default function PleziahSectionsNav(){
  return <nav className="pz-sections-nav" aria-label="Pleziah sections">
    <span className="pz-sections-brand">PLEZIAH</span>
    {items.map(({to,label,Icon})=><NavLink key={to} to={to} end={to==='/adult'} className={({isActive})=>isActive?'active':''}><Icon size={16}/><span>{label}</span></NavLink>)}
  </nav>;
}
