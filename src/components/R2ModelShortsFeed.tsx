import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Clapperboard,RefreshCw,ShieldCheck} from 'lucide-react';
import PleziahChatPanel from './PleziahChatPanel';
import ModelVideoEngagement from './ModelVideoEngagement';
import './R2ModelShortsFeed.css';

type ModelClip={
 id:string;storageKey:string;lane:'models';title:string;caption:string;
 modelId:string;modelName:string;playbackUrl:string;uploadedAt?:string|null;
};

function ModelClipCard({clip}:{clip:ModelClip}){
 const video=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
  const node=video.current;if(!node)return;
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(entry.isIntersecting)void node.play().catch(()=>{});
    else node.pause();
   }
  },{threshold:.55});
  observer.observe(node);
  return()=>observer.disconnect();
 },[clip.playbackUrl]);
 return <article className="r2-model-card">
  <div className="r2-model-player">
   <video ref={video} src={clip.playbackUrl} controls autoPlay muted loop playsInline preload="metadata"/>
   <ModelVideoEngagement videoKey={clip.id}/>
  </div>
  <div className="r2-model-caption">
   <small>{clip.modelName} · MODEL SHORT</small>
   <strong>{clip.title}</strong>
   {clip.caption&&<p>{clip.caption}</p>}
  </div>
  <PleziahChatPanel videoId={clip.id} initialModelId={clip.modelId} lockModel/>
 </article>;
}

export default function R2ModelShortsFeed({title='MODEL SHORTS'}:{title?:string}){
 const [clips,setClips]=useState<ModelClip[]>([]);
 const [ageOK,setAgeOK]=useState(false);
 const [marketReady,setMarketReady]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   let confirmed=false;
   try{confirmed=localStorage.getItem('pleziah-18-confirmed-v2')==='yes'}catch{}
   if(!active)return;
   setAgeOK(confirmed);
   if(!confirmed){setLoading(false);return}
   try{
    const marketResponse=await fetch('/api/pleziah-market',{cache:'no-store'});
    const market=await marketResponse.json();
    if(!active)return;
    setMarketReady(market.enabled===true);
    if(market.enabled!==true){setLoading(false);return}
    const response=await fetch('/api/model-videos',{cache:'no-store'});
    const data=await response.json();
    if(!response.ok||!data.ok)throw new Error(data.error||'Model videos are temporarily unavailable.');
    const rows=(Array.isArray(data.videos)?data.videos:[])
     .filter((item:any)=>item.lane==='models'&&item.modelId&&item.playbackUrl)
     .map((item:any)=>({id:String(item.id),storageKey:String(item.storageKey),lane:'models' as const,title:String(item.title||'Model short'),caption:String(item.caption||''),modelId:String(item.modelId),modelName:String(item.modelName||'Pleziah model'),playbackUrl:String(item.playbackUrl),uploadedAt:item.uploadedAt||null}));
    if(active)setClips(rows);
   }catch(e){if(active)setError(e instanceof Error?e.message:'Could not load model videos.')}
   finally{if(active)setLoading(false)}
  };
  void load();
  return()=>{active=false};
 },[]);
 return <section className="r2-model-feed" aria-label="Pleziah model video feed">
  <header className="r2-model-feed-head"><div><small>PLEZIAH · FULL-WIDTH VIDEO</small><h2>{title}</h2><p>Every published clip opens the chat for its assigned model.</p></div><span>{clips.length?clips.length+' clips':''}</span></header>
  {!ageOK?<div className="r2-model-gate"><ShieldCheck size={23}/><b>Adults only</b><p>Confirm adult access in Shorts before viewing model videos.</p><Link to="/adult/shorts">Open Shorts</Link></div>:!marketReady?<div className="r2-model-gate"><ShieldCheck size={23}/><b>Not available in this market yet</b><p>Model clips remain hidden until adult distribution and age-assurance approval are enabled for this location.</p></div>:loading?<div className="r2-model-state"><RefreshCw size={17}/> Loading model videos…</div>:error?<div className="r2-model-state">{error}</div>:clips.length?<div className="r2-model-list">{clips.map(clip=><ModelClipCard key={clip.id} clip={clip}/>)}</div>:<div className="r2-model-state"><Clapperboard size={20}/><span>No model videos have been published yet. Assign and publish the R2 clips in the model media catalogue.</span></div>}
 </section>;
}
