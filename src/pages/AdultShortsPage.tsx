import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, Bookmark, Heart, Play, Search, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { GITHUB_SHORTS } from '../data/githubShorts';
import { buildVideoMetadata } from '../data/videoMetadata';
import './AdultShortsPage.css';

type Source='r2'|'github'|'community'|'partner';
type FeedVideo={
 id:string;title:string;description:string;url?:string;embed?:string;thumbnail?:string;
 tags:string[];source:Source;shortId?:string;uploaded?:string;
};
type R2Item={id:string;title?:string;description?:string;url?:string;thumbnail?:string;tags?:string[];uploaded?:string};
type PartnerItem={id?:string|number;title?:string;description?:string;thumbnail?:string;thumbnail_url?:string;embed?:{url?:string};embed_url?:string;player_url?:string;tags?:Array<string|{name?:string;slug?:string}>;categories?:Array<string|{name?:string;slug?:string}>;published_at?:string};
const githubVideos:FeedVideo[]=GITHUB_SHORTS.map(item=>{const meta=buildVideoMetadata('github-'+item.fileName,item.fileName,'Original Pleziah video.',['originals','shorts'],'shorts');return{
 id:'github-'+item.fileName,title:meta.title,description:meta.description,url:item.videoUrl,tags:meta.tags,source:'github',uploaded:item.publishedAt
};});
const shuffle=(items:FeedVideo[])=>{
 const result=[...items];
 for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
};
const normalizeTag=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,'-');
const tagsOf=(video:FeedVideo)=>video.tags.map(normalizeTag).filter(Boolean);
const sourceLabel:Record<Source,string>={r2:'R2 ORIGINAL',github:'GITHUB ORIGINAL',community:'COMMUNITY SHORT',partner:'PARTNER VIDEO'};

export default function AdultShortsPage(){
 const [videos,setVideos]=useState<FeedVideo[]>([]);
 const [visibleCount,setVisibleCount]=useState(20);
 const [query,setQuery]=useState('');
 const [activeTag,setActiveTag]=useState('');
 const [sourceFilter,setSourceFilter]=useState<'all'|Source>('all');
 const [loading,setLoading]=useState(true);
 const [ageOK,setAgeOK]=useState(false);
 const [saved,setSaved]=useState<string[]>([]);
 const [error,setError]=useState('');

 useEffect(()=>{
  try{
   setAgeOK(localStorage.getItem('pleziah-18-confirmed-v2')==='yes');
   setSaved(JSON.parse(localStorage.getItem('pleziah-saved-shorts')||'[]'));
  }catch{setAgeOK(false);setSaved([])}
 },[]);

 useEffect(()=>{
  if(!ageOK)return;
  let alive=true;
  (async()=>{
   setLoading(true);setError('');
   const r2Promise=fetch('/api/r2-shorts?category=shorts&limit=100',{cache:'no-store'})
    .then(async r=>r.ok?await r.json():null).catch(()=>null);
   const partnerPromise=fetch('/api/adult-videos?page=1&sort=popular&max_duration=600',{cache:'no-store'})
    .then(async r=>r.ok?await r.json():null).catch(()=>null);
   const [r2Payload,partnerPayload]=await Promise.all([r2Promise,partnerPromise]);
   const r2Videos:FeedVideo[]=(Array.isArray(r2Payload?.items)?r2Payload.items:[])
    .filter((item:R2Item)=>typeof item.url==='string'&&item.url.startsWith('/api/r2-short?'))
    .map((item:R2Item)=>{const meta=buildVideoMetadata(item.id,item.title,item.description,item.tags||['shorts'],'shorts');return{id:item.id,title:meta.title,description:meta.description,url:item.url,tags:meta.tags,source:'r2' as const,uploaded:item.uploaded};});
   let communityVideos:FeedVideo[]=[];
   if(supabase){
    try{
     const {data}=await supabase.from('pleziah_shorts')
      .select('id,video_url,caption,display_name,hashtags,created_at')
      .eq('world','adult').eq('publication_status','published')
      .order('created_at',{ascending:false}).limit(100);
     communityVideos=(data||[]).filter((item:any)=>typeof item.video_url==='string'&&/^https?:/i.test(item.video_url))
      .map((item:any)=>{const meta=buildVideoMetadata('community-'+item.id,item.display_name||'',item.caption||'Community video.',item.hashtags||['community'],'shorts');return{id:'community-'+item.id,shortId:item.id,title:meta.title,description:meta.description,url:item.video_url,tags:meta.tags,source:'community' as const,uploaded:item.created_at};});
    }catch{}
   }
   const partnerVideos:FeedVideo[]=(Array.isArray(partnerPayload?.results)?partnerPayload.results:Array.isArray(partnerPayload?.videos)?partnerPayload.videos:[])
    .map((item:PartnerItem,index:number)=>({
     id:'partner-'+String(item.id??index),title:item.title||'Partner video',description:item.description||'Featured video.',
     embed:item.embed?.url||item.embed_url||item.player_url||undefined,thumbnail:item.thumbnail||item.thumbnail_url,
     tags:[...(item.tags||[]).map(t=>typeof t==='string'?t:(t.slug||t.name||'')),...(item.categories||[]).map(t=>typeof t==='string'?t:(t.slug||t.name||''))].filter(Boolean),
     source:'partner' as const,uploaded:item.published_at
    })).filter((item:FeedVideo)=>!!item.embed||!!item.thumbnail);
   const combined=shuffle([...r2Videos,...communityVideos,...githubVideos,...partnerVideos]);
   if(alive){
    setVideos(combined);setVisibleCount(20);
    if(!combined.length)setError('No videos are available yet.');
    setLoading(false);
   }
  })();
  return()=>{alive=false};
 },[ageOK]);

 const tags=useMemo(()=>Array.from(new Set(videos.flatMap(tagsOf))).sort(),[videos]);
 const filtered=useMemo(()=>videos.filter(video=>{
  const matchesQuery=!query.trim()||[video.title,video.description,...video.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const matchesTag=!activeTag||tagsOf(video).includes(activeTag);
  const matchesSource=sourceFilter==='all'||video.source===sourceFilter;
  return matchesQuery&&matchesTag&&matchesSource;
 }),[videos,query,activeTag,sourceFilter]);
 const visible=filtered.slice(0,visibleCount);

 const saveVideo=(id:string)=>{
  const next=saved.includes(id)?saved.filter(value=>value!==id):[...saved,id];
  setSaved(next);try{localStorage.setItem('pleziah-saved-shorts',JSON.stringify(next))}catch{}
 };
 const shareVideo=async(title:string)=>{
  if(navigator.share){try{await navigator.share({title,text:'Discover this video on Pleziah',url:window.location.href})}catch{}}
  else{try{await navigator.clipboard.writeText(window.location.href)}catch{}}
 };
 const confirmAge=()=>{try{localStorage.setItem('pleziah-18-confirmed-v2','yes')}catch{}setAgeOK(true)};

 return <main className="ae-page ae-next-feed">
  <header className="ae-site-header">
   <Link to="/" className="ae-site-brand"><b>P</b> PLEZIAH <small>AFTER DARK</small></Link>
   <nav><Link to="/">Home</Link><Link to="/discover">Find your match</Link><Link to="/notifications">Notifications</Link><Link to="/toys">Toys</Link></nav>
  </header>
  {!ageOK?<section className="ae-gate ae-age-gate"><ShieldCheck size={26}/><span className="ae-kicker">PLEZIAH · 18+</span><h1>Adults only.</h1><p>Please confirm you are 18 or older to continue to the adult video feed. This self-attestation is not formal age verification.</p><button onClick={confirmAge}>I am 18 or older <ArrowDown size={15}/></button><Link to="/">Back to Pleziah</Link></section>:<>
   <section className="ae-feed-intro">
    <div><span className="ae-kicker"><Sparkles size={13}/> THE PLEZIAH VIDEO ROOM</span><h1>XXX<span>Shorts.</span></h1><p>One feed. All the originals. Scroll at your pace, save what you love, and meet someone who shares your interests.</p></div>
    <Link to="/discover" className="ae-match-cta"><Heart size={17}/> Find your Freaky Half</Link>
   </section>
   <section className="ae-feed-tools">
    <div className="ae-search"><Search size={16}/><input value={query} onChange={event=>{setQuery(event.target.value);setVisibleCount(20)}} placeholder="Search clips, names or interests"/></div>
    <div className="ae-source-filters">
     {(['all','r2','github','community','partner'] as const).map(source=><button key={source} className={sourceFilter===source?'selected':''} onClick={()=>{setSourceFilter(source);setVisibleCount(20)}}>{source==='all'?'All videos':source==='r2'?'R2':source==='github'?'GitHub':source==='community'?'Community':'Partners'}</button>)}
    </div>
    <div className="ae-tags"><button className={!activeTag?'selected':''} onClick={()=>{setActiveTag('');setVisibleCount(20)}}>All categories</button>{tags.map(tag=><button key={tag} className={activeTag===tag?'selected':''} onClick={()=>{setActiveTag(tag);setVisibleCount(20)}}>#{tag.replace(/-/g,' ')}</button>)}</div>
   </section>
   <div className="ae-feed-summary"><span>{filtered.length.toLocaleString()} videos</span><span>Showing {visible.length.toLocaleString()} · batches of 20</span></div>
   {loading?<div className="ae-loading">Loading your video room…</div>:error&&videos.length===0?<div className="ae-empty"><Play size={26}/><h2>More clips are on the way.</h2><p>{error}</p></div>:filtered.length===0?<div className="ae-empty"><Search size={26}/><h2>No matching videos.</h2><p>Try another search or category.</p><button onClick={()=>{setQuery('');setActiveTag('');setSourceFilter('all')}}>Clear filters</button></div>:<section className="ae-feed" aria-label="XXXShorts video feed">
    {visible.map((video,index)=><article className="ae-video-card" key={video.id} id={'video-'+video.id}>
     <div className="ae-player-wrap">
      {video.url?<video src={video.url} controls playsInline preload={index===0?'auto':'metadata'} poster={video.thumbnail} />:video.embed?<iframe src={video.embed} title={video.title} loading={index===0?'eager':'lazy'} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:video.thumbnail?<img src={video.thumbnail} alt={video.title}/>:<div className="ae-player-fallback"><Play size={32}/></div>}
      <div className="ae-video-vignette"/>
      <div className="ae-video-caption"><small>{sourceLabel[video.source]}</small><h2>{video.title}</h2><p>{video.description}</p><div>{tagsOf(video).slice(0,8).map(tag=><button key={tag} onClick={()=>{setActiveTag(tag);setVisibleCount(20)}}>#{tag.replace(/-/g,' ')}</button>)}</div></div>
      <div className="ae-video-actions">
       <button className={saved.includes(video.id)?'is-active':''} onClick={()=>saveVideo(video.id)} aria-label={saved.includes(video.id)?'Remove saved video':'Save video'}><Bookmark size={19}/><small>{saved.includes(video.id)?'Saved':'Save'}</small></button>
       <button onClick={()=>void shareVideo(video.title)} aria-label="Share video"><Share2 size={19}/><small>Share</small></button>
       <Link to="/discover" aria-label="Find a match"><Heart size={20}/><small>Match</small></Link>
      </div>
     </div>
    </article>)}
   </section>}
   {visibleCount<filtered.length&&<button className="ae-load-more" onClick={()=>setVisibleCount(count=>Math.min(filtered.length,count+20))}>Load 20 more <ArrowDown size={15}/><small>{filtered.length-visibleCount} remaining</small></button>}
   <section className="ae-feed-end"><span className="ae-kicker">YOUR NEXT CONNECTION</span><h2>Find Your Freaky Half.</h2><p>Great chemistry starts with shared interests. Tell Pleziah what you like and discover your people.</p><Link to="/discover">Set your preferences <Heart size={16}/></Link></section>
  </>}
 </main>;
}
