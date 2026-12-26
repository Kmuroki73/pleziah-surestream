import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, ExternalLink, Radio, RefreshCw, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './AdultShortsPage.css';
import { GITHUB_SHORTS } from '../data/githubShorts';
import PleziahChatPanel from '../components/PleziahChatPanel';
import ShortsStories from '../components/ShortsStories';
import ModelVideoEngagement from '../components/ModelVideoEngagement';
import {MODEL_CLIPS_BY_FILE} from '../data/modelShorts';

type ApiTag = string | { name?: string; slug?: string };
type ApiVideo = {
  id?: number | string; title?: string; description?: string; thumbnail?: string;
  thumbnail_url?: string; tags?: ApiTag[]; categories?: ApiTag[];
  embed?: { url?: string; responsive_iframe?: string }; embed_url?: string;
  player_url?: string; duration?: string | number; duration_seconds?: number;
  view_count?: number; published_at?: string;
};
type FeedVideo = ApiVideo & { _source:'adultembed'|'github'|'r2'; fileUrl?:string; fileName?:string; feedDate?:string; modelName?:string; modelId?:string; storageKey?:string; lane?:string };
const githubFeed: FeedVideo[] = GITHUB_SHORTS.map(item => ({
  id: `github-${item.fileName}`, title: MODEL_CLIPS_BY_FILE.get(item.fileName)?.screenName||item.fileName, description: MODEL_CLIPS_BY_FILE.has(item.fileName)?'Featured model short · screen name':'Original Pleziah video.',
  modelName:MODEL_CLIPS_BY_FILE.get(item.fileName)?.screenName, fileUrl: item.videoUrl, fileName: item.fileName, feedDate: item.publishedAt,
  published_at: item.publishedAt, _source: 'github'
}));
// Keep the newest upload days prominent, but shuffle clips within each day.
 // The previous implementation grouped by the exact upload timestamp. Most
 // clips had unique timestamps, so those one-item groups never changed order.
const shuffleWithinUploadBatch = (items:FeedVideo[]) => {
  const groups = new Map<string,FeedVideo[]>();
  for (const item of items) {
    const raw = item.feedDate || item.published_at || '';
    const time = Date.parse(raw);
    const key = Number.isFinite(time) ? new Date(time).toISOString().slice(0,10) : 'older';
    const group = groups.get(key) || [];
    group.push(item);
    groups.set(key,group);
  }
  return [...groups.entries()]
    .sort(([a],[b]) => {
      if (a === 'older') return 1;
      if (b === 'older') return -1;
      return b.localeCompare(a);
    })
    .flatMap(([,group]) => {
      const shuffled = [...group];
      for (let i=shuffled.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
      }
      return shuffled;
    });
};
type LiveSession={id:string;title:string;host_name:string;preview_url:string|null;creator_id:string|null};
type ShortRow = { id:string; video_url:string; caption:string; display_name:string; hashtags?:string[]; created_at:string; media_type?:string };
type FeedMode = 'for-you' | 'explore' | 'xxxshorts' | 'fetish' | 'popular';
const sections = [
  {label:'For You',mode:'for-you' as FeedMode,icon:'✦'},
  {label:'Explore',mode:'explore' as FeedMode,icon:'⌕'},
  {label:'Most Liked',mode:'popular' as FeedMode,icon:'♥'},
  {label:'Live',to:'/adult',icon:'◉'},
  {label:'XXXShorts',mode:'xxxshorts' as FeedMode,icon:'▣'},
  {label:'Erotic Books',to:'/library',icon:'▤'},
  {label:'Fetish',mode:'fetish' as FeedMode,icon:'◇'},
  {label:'Toys',to:'/toys',icon:'♡'},
  {label:'Games',to:'/games',icon:'▦'}
];
const values = (items?:ApiTag[]) => (items||[]).map(t => typeof t === 'string' ? t : (t.slug || t.name || '')).filter(Boolean);
const tagsOf = (v:ApiVideo) => [...values(v.tags),...values(v.categories)];
const playerOf = (v:ApiVideo) => v.embed?.url || v.embed_url || v.player_url || '';
const titleOf = (v:ApiVideo) => v.title || 'Featured video';
export default function AdultShortsPage(){
 const [searchParams]=useSearchParams();
 const [videos,setVideos]=useState<FeedVideo[]>([]);
 const [shorts,setShorts]=useState<ShortRow[]>([]);
 const [liveSessions,setLiveSessions]=useState<LiveSession[]>([]);
 const [query,setQuery]=useState(searchParams.get('q')||'');
 const [activeTag,setActiveTag]=useState('');
 const [mode,setMode]=useState<FeedMode>(searchParams.get('feed')==='xxxshorts'?'xxxshorts':searchParams.get('feed')==='popular'?'popular':searchParams.get('feed')==='explore'?'explore':searchParams.get('feed')==='fetish'?'fetish':'for-you');
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [preferences,setPreferences]=useState<string[]>([]);
 const [marketReady,setMarketReady]=useState(false);
 const [ageOK,setAgeOK]=useState(false);
 const [landscape,setLandscape]=useState(false);
 const [saved,setSaved]=useState<string[]>([]);
 const [page,setPage]=useState(1);
 const [likeTotals,setLikeTotals]=useState<Record<string,number>>({});
 useEffect(()=>{
  try{
   setPreferences(JSON.parse(localStorage.getItem('pleziah-short-preferences')||'[]'));
   setSaved(JSON.parse(localStorage.getItem('pleziah-saved-shorts')||'[]'));
   setAgeOK(localStorage.getItem('pleziah-18-confirmed-v2')==='yes');
  }catch{setPreferences([]);setSaved([]);setAgeOK(false)}
  fetch('/api/pleziah-market').then(r=>r.json()).then(d=>setMarketReady(d.enabled===true)).catch(()=>setMarketReady(false));
 },[]);
 const load=async(term=query,tag=activeTag,feed=mode,nextPage=1,append=false)=>{
  setLoading(true);setError('');
  try{
   const params=new URLSearchParams({page:String(nextPage),sort:feed==='popular'?'popular':'newest'});
   if(term.trim())params.set('query',term.trim());
   if(tag)params.set('tags',tag);
   if(feed==='fetish'&&!tag)params.set('query','fetish');
   params.set('max_duration','600');
   if(feed==='xxxshorts'){
    const r=await fetch('/api/model-videos',{cache:'no-store'});
    const d=await r.json();
    if(!r.ok||!d.ok)throw new Error(d.error||'R2 video catalogue unavailable');
    const results:FeedVideo[]=(Array.isArray(d.videos)?d.videos:[])
     .map((video:any)=>({
      id:video.id,title:video.title,description:video.caption||'A featured Pleziah model short.',
      modelId:video.modelId,modelName:video.modelName,fileUrl:video.playbackUrl,
      fileName:String(video.storageKey||'').split('/').pop()||'Pleziah video',
      storageKey:video.storageKey,lane:video.lane,feedDate:video.uploadedAt,
      published_at:video.uploadedAt,_source:'r2' as const
     }))
     .filter((video:FeedVideo)=>!term.trim()||[video.title,video.description,video.modelName,video.fileName].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
    setVideos(results);setPage(1);return;
   }
   const r=await fetch('/api/adult-videos?'+params.toString());
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||'Video catalogue unavailable');
   const results:FeedVideo[]=(Array.isArray(d.results)?d.results:Array.isArray(d.videos)?d.videos:[])
    .map((video:ApiVideo)=>({...video,_source:'adultembed' as const,feedDate:video.published_at}));
   const localResults = GITHUB_SHORTS
    .filter(item=>!term.trim()||item.fileName.toLowerCase().includes(term.trim().toLowerCase()))
    .map(item=>({...githubFeed.find(v=>v.fileName===item.fileName)!}));
   setVideos(old=>shuffleWithinUploadBatch(append?[...old,...results]:[...results,...localResults]));
   setPage(nextPage);
  }catch(e){
   setError(e instanceof Error?e.message:'Could not load video catalogue');
   if(!append&&feed!=='xxxshorts'){
    const localResults=githubFeed.filter(v=>!term.trim()||String(v.fileName||'').toLowerCase().includes(term.trim().toLowerCase()));
    setVideos(shuffleWithinUploadBatch(localResults));
   }else if(!append&&feed==='xxxshorts'){
    setVideos([]);
   }
  }
  finally{setLoading(false)}
 };
 useEffect(()=>{if(marketReady&&ageOK)void load(searchParams.get('q')||'',activeTag,mode,1,false)},[marketReady,ageOK,mode]);
 useEffect(()=>{if(!supabase||!ageOK||!marketReady)return;supabase.from('pleziah_model_video_reactions').select('video_key').then(({data})=>{const counts:Record<string,number>={};for(const row of data||[])counts[row.video_key]=(counts[row.video_key]||0)+1;setLikeTotals(counts)})},[ageOK,marketReady]);
 useEffect(()=>{
  if(!supabase||!marketReady||!ageOK)return;
  supabase.from('pleziah_live_sessions').select('id,title,host_name,preview_url,creator_id').eq('world','adult').eq('status','live').eq('is_published',true).order('starts_at',{ascending:false}).limit(12).then(({data})=>setLiveSessions((data||[]) as LiveSession[]));
  supabase.from('pleziah_shorts').select('id,video_url,caption,display_name,hashtags,created_at,media_type').eq('world','adult').eq('publication_status','published').order('created_at',{ascending:false}).limit(60).then(({data})=>setShorts((data||[]) as ShortRow[]));
 },[marketReady,ageOK]);
 const allTags=useMemo(()=>Array.from(new Set(videos.flatMap(tagsOf))).slice(0,30),[videos]);
 const visible=useMemo(()=>videos.filter(v=>!activeTag||tagsOf(v).includes(activeTag)).sort((a,b)=>mode==='popular'?(likeTotals[String(b.id||'')]||0)-(likeTotals[String(a.id||'')]||0):tagsOf(b).filter(t=>preferences.includes(t)).length-tagsOf(a).filter(t=>preferences.includes(t)).length),[videos,activeTag,preferences,mode,likeTotals]);
 const togglePreference=(tag:string)=>{
  const next=preferences.includes(tag)?preferences.filter(x=>x!==tag):[...preferences,tag];
  setPreferences(next);try{localStorage.setItem('pleziah-short-preferences',JSON.stringify(next))}catch{}
 };
 const saveVideo=(id:string,tags:string[]=[] )=>{
  const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];
  setSaved(next);try{localStorage.setItem('pleziah-saved-shorts',JSON.stringify(next))}catch{};if(!saved.includes(id)&&tags.length){const interests=Array.from(new Set([...preferences,...tags])).slice(0,40);setPreferences(interests);try{localStorage.setItem('pleziah-short-preferences',JSON.stringify(interests))}catch{}}
 };
 const share=(title:string)=>{
  if(navigator.share)void navigator.share({title,text:'Discover on Pleziah',url:location.href}).catch(()=>{});
  else void navigator.clipboard?.writeText(location.href);
 };
 const activeLabel=sections.find(s=>'mode'in s&&s.mode===mode)?.label||'For You';
 const renderLive=(s:LiveSession)=> <article className="ae-video-card ae-live-card" key={'live-'+s.id}><div className="ae-video-heading"><div><span className="ae-kicker"><Radio size={12}/> LIVE NOW · VERIFIED HOST</span><h2>{s.title||s.host_name}</h2></div></div><div className="ae-player-wrap">{s.preview_url?<iframe src={s.preview_url} title={s.title||s.host_name} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<div className="ae-player-fallback"><Radio size={28}/><span>{s.host_name} is live in Pleziah</span></div>}</div><ModelVideoEngagement videoKey={'live-'+s.id}/><div className="ae-video-meta"><p>Live with {s.host_name}</p><div className="ae-actions"><Link to="/adult"><Radio size={14}/> Enter live room</Link><Link to="/models"><Sparkles size={14}/> Creator profile</Link></div></div></article>;
 const renderVideo=(v:FeedVideo,index:number)=>{
  const id=String(v.id??index),player=playerOf(v);
  return <article className="ae-video-card" key={id}>
   <div className="ae-video-heading"><div><span className="ae-kicker">{v.modelName?'FEATURED MODEL · '+v.modelName.toUpperCase():v._source==='r2'?'PLEZIAH XXXSHORTS':'PLEZIAH SHORTS'}</span><h2>{titleOf(v)}</h2></div><button className="ae-icon-button" onClick={()=>saveVideo(id,tagsOf(v))} aria-label={saved.includes(id)?'Remove saved video':'Save video'}><Bookmark size={17} fill={saved.includes(id)?'currentColor':'none'}/></button></div>
   <div className={`ae-player-wrap ${landscape?'is-landscape':''}`}>
    {(v._source==='github'||v._source==='r2')&&v.fileUrl?<video src={v.fileUrl} controls playsInline preload="metadata"/>:player?<iframe src={player} title={titleOf(v)} loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<div className="ae-player-fallback">{v.thumbnail||v.thumbnail_url?<img src={v.thumbnail||v.thumbnail_url} alt=""/>:<ShieldCheck/>}<span>Player link unavailable</span></div>}
   </div>
   <ModelVideoEngagement videoKey={id} onLike={()=>setLikeTotals(old=>({...old,[id]:(old[id]||0)+1}))}/>
   <div className="ae-video-meta"><p>{v.description||'Watch on Pleziah.'}</p><div className="ae-tag-list">{tagsOf(v).slice(0,5).map(t=><button key={t} onClick={()=>{setActiveTag(t);togglePreference(t);void load(query,t,mode,1,false)}}>#{t.replace(/-/g,' ')}</button>)}</div>
    <div className="ae-actions">{player&&<a href={player} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Open player</a>}<button onClick={()=>share(titleOf(v))}><Share2 size={14}/> Share</button><button onClick={()=>saveVideo(id)}><Bookmark size={14}/> {saved.includes(id)?'Saved':'Save'}</button></div>
    {v._source==='adultembed'?<small className="ae-ad-note">Partner player · AdultEmbed ads appear inside the player. Pleziah does not cover or interrupt them.</small>:v._source==='r2'?<small className="ae-ad-note">Pleziah original · securely streamed from Cloudflare R2.</small>:<small className="ae-ad-note">Original Pleziah video · served from the legacy GitHub media library.</small>}
   </div>
   {v._source==='r2'&&v.modelId&&<PleziahChatPanel videoId={id} initialModelId={v.modelId} lockModel/>}
  </article>;
 };
 return <main className="ae-page">
  <ShortsStories/>
  <header className="ae-site-header"><Link to="/" className="ae-site-brand"><b>P</b> PLEZIAH</Link><nav><Link to="/">Home</Link><Link to="/adult">Live</Link><Link to="/conversations">Chats</Link><Link to="/wallet">Wallet</Link><Link to="/models">Creators</Link><Link to="/posts">Posts</Link><Link to="/profile">Profile</Link></nav></header>
  <nav className="ae-mobile-categories ae-categories-top" aria-label="Pleziah categories">{sections.map(s=>'to'in s?<Link key={s.label} to={s.to || '/adult'}>{s.label}</Link>:<button key={s.label} className={mode===s.mode?'active':''} onClick={()=>{setMode(s.mode!);setActiveTag('')}}>{s.label}</button>)}</nav>
  <div className="ae-topline"><div><span className="ae-kicker">PLEZIAH · DISCOVERY</span><h1>Find your next favourite.</h1></div><div className="ae-search"><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==='Enter'&&load()} placeholder="Search videos, creators or tags"/><button onClick={()=>load(query,activeTag,mode,1,false)} disabled={loading}><RefreshCw size={15}/></button></div></div>
  <div className="ae-layout">
   <aside className="ae-left-nav"><b>DISCOVER</b>{sections.map(s=>'to'in s?<Link key={s.label} to={s.to || '/adult'}><span>{s.icon}</span>{s.label}</Link>:<button key={s.label} className={mode===s.mode?'active':''} onClick={()=>{setMode(s.mode!);setActiveTag('')}}><span>{s.icon}</span>{s.label}</button>)}</aside>
   <section className="ae-main-column">
    
    {videos[0]&&<section className="ae-trending-hero"><div className="ae-trending-copy"><span className="ae-kicker"><Sparkles size={13}/> TRENDING NOW</span><h2>{titleOf(videos[0])}</h2><p>{videos[0].description||'Discover trending videos selected from the AdultEmbed catalogue.'}</p><button onClick={()=>document.getElementById('ae-feed-start')?.scrollIntoView({behavior:'smooth'})}>Watch in feed</button></div>{videos[0].thumbnail||videos[0].thumbnail_url?<img src={videos[0].thumbnail||videos[0].thumbnail_url} alt="Trending video"/>:<div className="ae-hero-placeholder">PLEZIAH</div>}</section>}
    <div className="ae-feed-head" id="ae-feed-start"><div><span className="ae-kicker">YOUR DISCOVERY FEED</span><h2>{activeTag?'#'+activeTag:activeLabel}</h2></div><div className="ae-feed-controls"><button className={!landscape?'selected':''} onClick={()=>setLandscape(false)}>Auto</button><button className={landscape?'selected':''} onClick={()=>setLandscape(true)}>Landscape</button></div></div>
    <div className="ae-tags"><button className={!activeTag?'selected':''} onClick={()=>{setActiveTag('');void load(query,'',mode,1,false)}}>All</button>{allTags.map(t=><button key={t} className={activeTag===t?'selected':''} onClick={()=>{setActiveTag(t);void load(query,t,mode)}}>#{t.replace(/-/g,' ')}</button>)}</div>
    <div className="ae-preferences"><small>PERSONALISE FOR YOU</small>{allTags.slice(0,12).map(t=><button key={t} className={preferences.includes(t)?'selected':''} onClick={()=>togglePreference(t)}>{preferences.includes(t)?'✓ ':''}#{t.replace(/-/g,' ')}</button>)}{preferences.length>0&&<button onClick={()=>{setPreferences([]);try{localStorage.removeItem('pleziah-short-preferences')}catch{}}}>Clear interests</button>}</div>
    {!ageOK?<section className="ae-gate"><ShieldCheck size={24}/><h2>Adults only</h2><p>Adult content is restricted. Age confirmation here is only an additional prompt, not legally sufficient age verification.</p><button onClick={()=>{localStorage.setItem('pleziah-18-confirmed-v2','yes');setAgeOK(true)}}>I am 18 or older</button></section>:!marketReady?<section className="ae-gate"><ShieldCheck size={24}/><h2>Not available yet</h2><p>The adult catalogue is disabled for this location until Pleziah completes the required age-assurance and market approvals.</p></section>:error&&visible.length===0&&liveSessions.length===0?<p className="ae-error">{error}</p>:loading&&visible.length===0&&liveSessions.length===0?<div className="ae-loading"><RefreshCw size={18}/> Loading videos…</div>:<>{error&&<p className="ae-error">{error}</p>}<div className="ae-feed">{liveSessions.map(renderLive)}{visible.map((v,i)=><Fragment key={String(v.id??i)}>{renderVideo(v,i)}{(i+1)%5===0&&<Link to="/adult" className="ae-live-insert"><span><Radio size={20}/></span><div><small>AFTER {i+1} SHORTS</small><strong>Step into Pleziah Live</strong><p>Explore live creators and rooms.</p></div><b>Open Live →</b></Link>}</Fragment>)}</div></>}
    {ageOK&&marketReady&&visible.length>0&&<button className="ae-load-more" onClick={()=>void load(query,activeTag,mode,page+1,true)} disabled={loading}>{loading?'Loading…':'Load more shorts'}</button>}
     {ageOK&&marketReady&&shorts.length>0&&<section className="ae-originals"><div className="ae-feed-head"><div><span className="ae-kicker">PLEZIAH ORIGINALS</span><h2>Community Shorts</h2></div><span>{shorts.length} clips</span></div><div className="ae-original-grid">{shorts.map(s=><article key={s.id}><video src={s.video_url} controls playsInline preload="metadata"/><div><b>{s.display_name}</b><p>{s.caption}</p><button onClick={()=>share(s.caption)}><Share2 size={14}/> Share</button></div></article>)}</div></section>}
   </section>
   <aside className="ae-right-rail"><section><span className="ae-kicker">POPULAR TAGS</span><h3>Explore interests</h3><div className="ae-popular-tags">{allTags.slice(0,12).map(t=><button key={t} onClick={()=>{setActiveTag(t);void load(query,t,mode)}}>#{t.replace(/-/g,' ')}</button>)}</div></section><section className="ae-ad-slot"><small>SPONSORED</small><b>Pleziah partner space</b><p>Reserved for approved page-level banners. Never placed over the AdultEmbed player.</p></section><section className="ae-rail-links"><Link to="/adult"><Radio size={15}/> Live creators</Link><Link to="/library">Erotic books</Link><Link to="/toys">Toys & accessories</Link><Link to="/sports">Games</Link></section></aside>
  </div>
 </main>;
}
