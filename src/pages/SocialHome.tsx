import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowRight,Heart,LockKeyhole,Play,ShieldCheck,Sparkles,X} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {GITHUB_SHORTS} from '../data/githubShorts';
import {buildVideoMetadata} from '../data/videoMetadata';
import '../social.css';
import './HomeDiscovery.css';

type VideoItem={id:string;title:string;description:string;tags?:string[];url?:string;embed?:string;thumbnail?:string;source:'file'|'embed'};

const localVideos:VideoItem[]=GITHUB_SHORTS.map(v=>{const meta=buildVideoMetadata(v.fileName,v.fileName,'A Pleziah community Short.',['shorts'],'shorts');return{id:v.fileName,title:meta.title,description:meta.description,tags:meta.tags,url:v.videoUrl,source:'file'};});
const shuffle=<T,>(items:T[])=>{const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;};

export default function SocialHome(){
 const navigate=useNavigate();
 const [videos,setVideos]=useState<VideoItem[]>([]);
 const [visibleCount,setVisibleCount]=useState(20);
 const [loading,setLoading]=useState(true);
 const [ageOK,setAgeOK]=useState(false);
 const [prompt,setPrompt]=useState<'meet'|'discover'|null>(null);
 const [error,setError]=useState('');
 const [user,setUser]=useState<any>(null);
 const [authOpen,setAuthOpen]=useState(false);
 const [authMode,setAuthMode]=useState<'signup'|'signin'>('signup');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [displayName,setDisplayName]=useState('');
 const [adultConfirm,setAdultConfirm]=useState(false);
 const [authBusy,setAuthBusy]=useState(false);
 const [authError,setAuthError]=useState('');
 const promptTimer=useRef<number|undefined>(undefined);
 const prompted=useRef({first:false,second:false});

 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{
  try{setAgeOK(localStorage.getItem('pleziah-18-confirmed-v2')==='yes')}catch{setAgeOK(false)}
  return()=>{if(promptTimer.current)window.clearTimeout(promptTimer.current)};
 },[]);

 useEffect(()=>{
  if(!ageOK)return;
  let alive=true;
  (async()=>{
   let r2Videos:VideoItem[]=[];
   try{
    const response=await fetch('/api/r2-shorts?category=all&limit=100',{cache:'no-store'});
    if(response.ok){
     const payload=await response.json();
     r2Videos=(Array.isArray(payload.items)?payload.items:[])
      .filter((v:any)=>typeof v.url==='string'&&v.url.startsWith('/api/r2-short?'))
      .map((v:any)=>{const meta=buildVideoMetadata(String(v.id),String(v.title||''),String(v.description||''),Array.isArray(v.tags)?v.tags:[],v.category==='toys'?'toys':v.category==='models'?'models':v.category==='stories'?'stories':'shorts');return{id:String(v.id),title:meta.title,description:meta.description,tags:meta.tags,url:v.url,source:'file' as const};});
    }
   }catch{}
   let communityVideos:VideoItem[]=[];
   try{
    if(supabase){
     const {data}=await supabase.from('pleziah_shorts')
      .select('id,video_url,caption,display_name,created_at')
      .eq('world','adult').eq('publication_status','published')
      .order('created_at',{ascending:false}).limit(100);
     communityVideos=(data||[]).filter((v:any)=>typeof v.video_url==='string'&&/^https?:/i.test(v.video_url))
      .map((v:any)=>{const meta=buildVideoMetadata('community-'+v.id,v.display_name||'',v.caption||'Community Short.',['community'],'shorts');return{id:'community-'+v.id,title:meta.title,description:meta.description,tags:meta.tags,url:v.video_url,source:'file' as const};});
    }
   }catch{}
   const combined=shuffle([...r2Videos,...communityVideos,...localVideos]);
   if(alive){
    setVideos(combined);
    setVisibleCount(20);
    if(!combined.length)setError('No published Shorts are available yet.');
    setLoading(false);
   }
  })();
  return()=>{alive=false};
 },[ageOK]);

 useEffect(()=>{
  if(!videos.length)return;
  const nodes=Array.from(document.querySelectorAll<HTMLElement>('[data-home-short-index]'));
  if(!nodes.length)return;
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting||entry.intersectionRatio<0.55)continue;
    const index=Number((entry.target as HTMLElement).dataset.homeShortIndex);
    if(index===0&&!prompted.current.first){
     prompted.current.first=true;
     try{if(sessionStorage.getItem('pleziah-home-meet-prompt')==='yes')return;sessionStorage.setItem('pleziah-home-meet-prompt','yes')}catch{}
     promptTimer.current=window.setTimeout(()=>setPrompt(current=>current||'meet'),900);
    }
    if(index===3&&!prompted.current.second){
     prompted.current.second=true;
     try{if(sessionStorage.getItem('pleziah-home-discover-prompt')==='yes')return;sessionStorage.setItem('pleziah-home-discover-prompt','yes')}catch{}
     promptTimer.current=window.setTimeout(()=>setPrompt(current=>current||'discover'),900);
    }
   }
  },{threshold:[0.55,0.7]});
  nodes.forEach(node=>observer.observe(node));
  return()=>observer.disconnect();
 },[videos]);

 const finishAuth=async()=>{if(!supabase)throw new Error('Sign-in is not configured.');const {data:{user:current},error:e}=await supabase.auth.getUser();if(e||!current)throw e||new Error('Please sign in again.');const {error:pe}=await supabase.rpc('pleziah_ensure_member_profile',{p_display_name:displayName||null});if(pe)throw pe;setUser(current);setAuthOpen(false);navigate('/discover')};
 const submitAuth=async(e:FormEvent)=>{e.preventDefault();if(!adultConfirm){setAuthError('Please confirm that you are 18 or older.');return}if(!supabase){setAuthError('Sign-in is temporarily unavailable.');return}setAuthBusy(true);setAuthError('');try{if(authMode==='signup'){const {data,error:e}=await supabase.auth.signUp({email,password,options:{data:{full_name:displayName},emailRedirectTo:window.location.origin+'/auth/callback'}});if(e)throw e;if(!data.session){setAuthError('Check your email to confirm your account, then sign in.');setAuthBusy(false);return}}else{const {error:e}=await supabase.auth.signInWithPassword({email,password});if(e)throw e}await finishAuth()}catch(e){setAuthError(e instanceof Error?e.message:'Could not sign in.')}finally{setAuthBusy(false)}};
 const googleAuth=async()=>{if(!supabase)return;if(!adultConfirm){setAuthError('Please confirm that you are 18 or older.');return}setAuthBusy(true);setAuthError('');try{localStorage.setItem('pleziah-auth-return','/discover');const {error:e}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/auth/callback'}});if(e)throw e}catch(e){setAuthError(e instanceof Error?e.message:'Google sign-in failed.');setAuthBusy(false)}};
 const confirmAge=()=>{try{localStorage.setItem('pleziah-18-confirmed-v2','yes')}catch{}setAgeOK(true)};
 const openPrompt=(to:string)=>{setPrompt(null);navigate(to)};

 return <main className="pz-home-discovery">
  <header className="pz-home-topbar"><Link to="/" className="pz-home-brand"><b>P</b><span>PLEZIAH<small>AFTER DARK</small></span></Link><nav><Link to="/adult/shorts">XXXShorts</Link><Link to="/discover">Find your Freaky Half</Link><Link to="/conversations">Chats</Link></nav><button onClick={()=>user?navigate('/discover'):setAuthOpen(true)}>{user?<Heart size={14}/>:<LockKeyhole size={14}/>} {user?'My matches':'Join / Sign in'}</button></header>
  <section className="pz-home-intro"><div><span className="pz-social-kicker"><Sparkles size={13}/> PLEZIAH DISCOVERY</span><h1>Scroll into<br/><em>something new.</em></h1><p>Watch the Shorts. When you are ready, find your kind of connection.</p></div><div className="pz-home-intro-links"><span><ShieldCheck size={15}/> Adults only · 18+</span><span><Heart size={15}/> Consent first</span></div></section>
  {!ageOK?<section className="pz-home-age"><ShieldCheck size={28}/><h2>Adults only</h2><p>Confirm that you are 18 or older before viewing adult content. This prompt is an additional check, not formal age verification.</p><button onClick={confirmAge}>I am 18 or older <ArrowRight size={16}/></button></section>:<>
   <section className="pz-home-section-head"><div><span className="pz-social-kicker">THE PLEZIAH FEED</span><h2>XXXShorts</h2><p>R2 originals, GitHub favourites and new community clips. Twenty at a time.</p></div><Link to="/adult/shorts">See all Shorts <ArrowRight size={15}/></Link></section>
   <section className="pz-home-shorts">
    {loading&&!videos.length?<div className="pz-home-loading">Loading Shorts…</div>:videos.slice(0,visibleCount).map((v,i)=><article className="pz-home-short" data-home-short-index={i} key={v.id}>
     <div className="pz-home-short-media">
      {v.url?<video src={v.url} controls playsInline preload={i===0?'auto':'metadata'}/>:v.embed?<iframe src={v.embed} title={v.title} loading={i===0?'eager':'lazy'} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen/>:v.thumbnail?<img src={v.thumbnail} alt="Short preview"/>:<div className="pz-home-no-video"><Play size={28}/></div>}
      <div className="pz-home-short-gradient"/>
      <div className="pz-home-short-caption"><span>PLEZIAH · XXXSHORTS</span><h3>{v.title}</h3><p>{v.description}</p>{v.tags?.length?<p className="pz-home-short-hashtags">{v.tags.slice(0,8).map(tag=>'#'+tag).join(' ')}</p>:null}</div>
      <span className="pz-home-short-number">{String(i+1).padStart(2,'0')} / {String(videos.length).padStart(2,'0')}</span>
     </div>
    </article>)}
    {!loading&&!videos.length&&<div className="pz-home-loading">{error||'No Shorts are available right now.'}</div>}
    {visibleCount<videos.length&&<button className="pz-home-load-more" onClick={()=>setVisibleCount(count=>Math.min(videos.length,count+20))}>Load 20 more videos <ArrowRight size={16}/><small>{videos.length-visibleCount} waiting</small></button>}
   </section>
   <section className="pz-home-next-step">
    <span className="pz-social-kicker"><Heart size={13}/> READY TO CONNECT?</span>
    <h2>Find Your Freaky Half.</h2>
    <p>Set your preferences, discover people who share your interests, and start a real connection.</p>
    <Link to="/discover">Find your Freaky Half <ArrowRight size={16}/></Link>
   </section>
  </>}
  <footer className="pz-home-footer">PLEZIAH · 18+ ONLY · RESPECT · CONSENT · PRIVACY</footer>

  {authOpen&&<div className="pz-home-prompt-scrim" onClick={()=>setAuthOpen(false)}><section className="pz-home-auth-modal" role="dialog" aria-modal="true" aria-labelledby="pz-home-auth-title" onClick={e=>e.stopPropagation()}><button className="pz-home-prompt-close" onClick={()=>setAuthOpen(false)} aria-label="Close"><X size={18}/></button><span className="pz-social-kicker">YOUR SPACE. YOUR RULES.</span><h2 id="pz-home-auth-title">{authMode==='signup'?'Join Pleziah':'Welcome back'}</h2><p>{authMode==='signup'?'Create an account to find people and start real conversations.':'Sign in to pick up where you left off.'}</p><button className="pz-home-google" onClick={()=>void googleAuth()} disabled={authBusy}><b>G</b> Continue with Google</button><div className="pz-home-auth-or">or use email</div><form onSubmit={submitAuth}><label>{authMode==='signup'?'Display name':''}{authMode==='signup'&&<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={70} placeholder="What should people call you?"/>}</label><label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" required minLength={8} autoComplete={authMode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><label className="pz-home-age-check"><input type="checkbox" checked={adultConfirm} onChange={e=>setAdultConfirm(e.target.checked)}/> I confirm I am 18 or older and agree to the community rules.</label><button className="pz-home-auth-submit" disabled={authBusy}>{authBusy?'Please wait…':authMode==='signup'?'Create account':'Sign in'} <ArrowRight size={15}/></button></form><button className="pz-home-auth-switch" onClick={()=>{setAuthMode(authMode==='signup'?'signin':'signup');setAuthError('')}}>{authMode==='signup'?'Already a member? Sign in':'New here? Create an account'}</button>{authError&&<p className="pz-home-auth-error" role="alert">{authError}</p>}</section></div>}
  {prompt&&<div className="pz-home-prompt-scrim" onClick={()=>setPrompt(null)}><section className="pz-home-prompt" role="dialog" aria-modal="true" aria-labelledby="pz-home-prompt-title" onClick={e=>e.stopPropagation()}><button className="pz-home-prompt-close" onClick={()=>setPrompt(null)} aria-label="Close"><X size={18}/></button><span className="pz-social-kicker"><Heart size={13}/> A LITTLE MORE PLEZIAH</span><h2 id="pz-home-prompt-title">{prompt==='meet'?'Meet your Freaky Half.':'Enjoying the scroll?'}</h2><p>{prompt==='meet'?'Find people who share your interests. Set your preferences and discover your kind of connection.':'There is more to discover. Explore the full Shorts feed or find people who match your vibe.'}</p><div className="pz-home-prompt-actions">{prompt==='meet'?<><button className="primary" onClick={()=>openPrompt('/discover')}>Find your match <Heart size={15}/></button><button className="secondary" onClick={()=>setPrompt(null)}>Keep watching</button></>:<><button className="primary" onClick={()=>openPrompt('/adult/shorts')}>Explore XXXShorts <Play size={15}/></button><button className="secondary" onClick={()=>openPrompt('/discover')}>Find your match <Heart size={15}/></button></>}</div><small>No pressure. You can keep scrolling.</small></section></div>}
 </main>;
}