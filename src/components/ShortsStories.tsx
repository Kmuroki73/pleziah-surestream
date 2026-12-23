import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Play,Radio,Volume2,X} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {NEW_MODEL_SHORTS} from '../data/modelShorts';
import './ShortsStories.css';
type Creator={id:string;display_name:string;username:string;avatar_url:string|null;availability_status:'live'|'available'|'offline'};
type Alert={key:string;label:string;detail:string;href:string;live:boolean};
export default function ShortsStories(){const [creators,setCreators]=useState<Creator[]>([]);const [story,setStory]=useState<{name:string;url:string}|null>(null);const [offset,setOffset]=useState(0);
 useEffect(()=>{if(!supabase)return;supabase.from('pleziah_creators').select('id,display_name,username,avatar_url,availability_status').eq('is_approved',true).eq('is_published',true).in('availability_status',['live','available']).order('availability_status',{ascending:false}).limit(12).then(({data})=>setCreators((data||[]) as Creator[]))},[]);
 const alerts=useMemo<Alert[]>(()=>[
  ...creators.filter(c=>c.availability_status==='live').map(c=>({key:'live-'+c.id,label:c.display_name+' is live now',detail:'Join the live room',href:'/models/'+c.username,live:true})),
  ...NEW_MODEL_SHORTS.slice(0,12).map(c=>({key:'clip-'+c.fileName,label:'New clip · '+c.screenName,detail:'Tap to watch with sound',href:'#story-'+c.fileName,live:false}))
 ],[creators]);
 useEffect(()=>{if(alerts.length<2)return;const timer=window.setInterval(()=>setOffset(x=>(x+1)%alerts.length),9500);return()=>window.clearInterval(timer)},[alerts.length]);
 const visibleAlerts=alerts.length?[0,1,2,3].map(i=>alerts[(offset+i)%alerts.length]):[];
 return <><section className="ss-top"><div className="ss-stories-head"><span>STORIES & LIVE</span><Link to="/models">See all creators →</Link></div><div className="ss-story-rail">{creators.filter(c=>c.availability_status==='live').map(c=><Link className="ss-story live" to={'/models/'+c.username} key={c.id}><div className="ss-story-ring"><div className="ss-story-avatar">{c.avatar_url?<img src={c.avatar_url} alt=""/>:<span>{c.display_name.slice(0,1)}</span>}<i><Radio size={10}/></i></div></div><b>{c.display_name}</b><small>LIVE</small></Link>)}{NEW_MODEL_SHORTS.map((c,i)=><button className="ss-story" id={'story-'+c.fileName} key={c.fileName} onClick={()=>setStory({name:c.screenName,url:c.videoUrl})}><div className="ss-story-ring"><div className="ss-story-avatar clip"><Play size={18} fill="currentColor"/></div></div><b>{c.screenName}</b><small>NEW CLIP</small></button>)}</div><div className="ss-toast-stack" aria-live="polite">{visibleAlerts.map(a=><Link className={'ss-toast '+(a.live?'is-live':'')} key={a.key} to={a.href}><span>{a.live?<Radio size={15}/>:<Play size={14}/>}</span><div><b>{a.label}</b><small>{a.detail}</small></div><i/></Link>)}</div></section>{story&&<div className="ss-story-modal" role="dialog" aria-modal="true" aria-label={story.name+' story'} onClick={()=>setStory(null)}><div className="ss-story-view" onClick={e=>e.stopPropagation()}><button className="ss-story-close" onClick={()=>setStory(null)} aria-label="Close story"><X/></button><div className="ss-story-title"><span>{story.name}</span><small>MODEL STORY · SOUND ON</small></div><video src={story.url} controls autoPlay playsInline preload="auto"/> <p><Volume2 size={14}/> Sound plays from the original model clip.</p></div></div>}</>
}
