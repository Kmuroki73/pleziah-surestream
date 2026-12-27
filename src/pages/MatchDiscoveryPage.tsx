import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, MessageCircle, RefreshCw, Search, Sparkles, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import '../social.css';

const genderOptions=['Women','Men','Non-binary','Couples','Everyone'];
const interestOptions=['Solo','Couples','LGBTQ+','Sensual','Roleplay','Cosplay','Fitness','Adult toys','Romance','Flirting','Adventure','Conversation','Travel','Music'];
type Match={user_id:string;display_name:string;bio:string;avatar_url:string|null;match_score:number;is_creator:boolean;availability_status:string};
type CreatorMatch={creator_id:string;user_id:string;display_name:string;username:string;bio:string;avatar_url:string|null;content_categories:string[];session_price:number;availability_status:string;match_score:number};

export default function MatchDiscoveryPage(){
 const navigate=useNavigate();const [user,setUser]=useState<any>(null);const [gender,setGender]=useState<string[]>([]);const [interests,setInterests]=useState<string[]>([]);const [identity,setIdentity]=useState('');const [bio,setBio]=useState('');const [shareActivity,setShareActivity]=useState(false);const [showOnline,setShowOnline]=useState(true);const [discoverable,setDiscoverable]=useState(true);
 const [members,setMembers]=useState<Match[]>([]);const [creators,setCreators]=useState<CreatorMatch[]>([]);const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [error,setError]=useState('');const [step,setStep]=useState(1);
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  const {data:{user:u}}=await supabase.auth.getUser();if(!u){setUser(null);setLoading(false);return;}setUser(u);await supabase.rpc('pleziah_ensure_member_profile',{});
  const [{data:prefs},{data:profile}]=await Promise.all([
   supabase.from('pleziah_user_preferences').select('interests,interested_in,gender').eq('user_id',u.id).maybeSingle(),
   supabase.from('pleziah_member_profiles').select('bio,display_name,share_connection_activity,show_online_status,is_discoverable').eq('user_id',u.id).maybeSingle()
  ]);
  setGender(prefs?.interested_in||[]);setInterests(prefs?.interests||[]);setIdentity(prefs?.gender||'');setBio(profile?.bio||'');setShareActivity(profile?.share_connection_activity||false);setShowOnline(profile?.show_online_status??true);setDiscoverable(profile?.is_discoverable??true);
  const [{data:m,error:me},{data:c,error:ce}]=await Promise.all([
   supabase.rpc('pleziah_find_member_matches',{p_limit:60}),
   supabase.rpc('pleziah_find_creator_matches',{p_limit:60})
  ]);
  if(me||ce)setError(me?.message||ce?.message||'Could not load matches.');
  setMembers((m||[]) as Match[]);setCreators((c||[]) as CreatorMatch[]);setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const toggle=(value:string,items:string[],set:(v:string[])=>void)=>set(items.includes(value)?items.filter(x=>x!==value):[...items,value]);
 const save=async()=>{
  if(!supabase||!user)return;setSaving(true);setError('');
  const {error:e}=await supabase.from('pleziah_user_preferences').upsert({user_id:user.id,interests,interested_in:gender,gender:identity||null,updated_at:new Date().toISOString()});
  if(e){setError(e.message);setSaving(false);return;}
  const {error:pe}=await supabase.from('pleziah_member_profiles').upsert({user_id:user.id,bio,share_connection_activity:shareActivity,show_online_status:showOnline,is_discoverable:discoverable,updated_at:new Date().toISOString()});
  if(pe){setError(pe.message);setSaving(false);return;}
  const [{data:m},{data:c}]=await Promise.all([supabase.rpc('pleziah_find_member_matches',{p_limit:60}),supabase.rpc('pleziah_find_creator_matches',{p_limit:60})]);
  setMembers((m||[]) as Match[]);setCreators((c||[]) as CreatorMatch[]);setSaving(false);setStep(3);
 };
 const spark=async(id:string)=>{if(!supabase)return;const {data,error:e}=await supabase.rpc('pleziah_send_spark',{p_target_user_id:id});if(e){setError(e.message);return;}setError(data?.connected?'It’s a mutual connection! You can now message each other.':'Spark sent. If they send one back, you’ll connect.');};
 const start=async(id:string)=>{
  if(!supabase)return;const {data,error:e}=await supabase.rpc('pleziah_start_conversation',{p_other_user_id:id});
  if(e){setError(e.message);return;}navigate('/conversations?with='+String(data));
 };
 if(!user&&!loading)return <main className="pz-social-page"><div className="pz-social-empty"><Heart size={28}/><h1>Find your people</h1><p>Sign in first to save your preferences and discover compatible members.</p><button onClick={()=>navigate('/')}>Sign in / Join</button></div></main>;
 return <main className="pz-social-page">
  <header className="pz-social-page-head"><div><span className="pz-social-kicker">YOUR VIBE, YOUR CHOICE</span><h1>Find your match.</h1><p>Tell us who you're interested in and what you enjoy. We'll do the sorting.</p></div><button className="pz-social-back" onClick={()=>navigate('/conversations')}>Messages <ArrowRight size={15}/></button></header>
  <section className="pz-match-setup">
   <div className="pz-match-steps"><span className={step>=1?'active':''}>01 <small>WHO</small></span><i/><span className={step>=2?'active':''}>02 <small>INTERESTS</small></span><i/><span className={step>=3?'active':''}>03 <small>MATCHES</small></span></div>
   {step===1&&<div className="pz-match-step"><span className="pz-social-kicker">STEP ONE</span><h2>Who are you interested in?</h2><p>Choose as many as you like. You can change this anytime.</p><div className="pz-choice-chips">{genderOptions.map(x=><button key={x} className={gender.includes(x)?'selected':''} onClick={()=>toggle(x,gender,setGender)}>{x}</button>)}</div><div className="pz-match-identity"><label>Your gender (optional)<select value={identity} onChange={e=>setIdentity(e.target.value)}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Non-binary</option></select></label><label>One-line description (optional)<input value={bio} onChange={e=>setBio(e.target.value)} maxLength={500} placeholder="A little about the person behind the profile…"/></label></div><div className="pz-match-privacy"><label><input type="checkbox" checked={showOnline} onChange={e=>setShowOnline(e.target.checked)}/> Show me as online</label><label><input type="checkbox" checked={discoverable} onChange={e=>setDiscoverable(e.target.checked)}/> Show my profile in discovery</label><label><input type="checkbox" checked={shareActivity} onChange={e=>setShareActivity(e.target.checked)}/> Allow mutual connections to appear in community activity (only if both people agree)</label></div><button className="pz-social-primary" onClick={()=>setStep(2)}>Continue <ArrowRight size={16}/></button></div>}
   {step===2&&<div className="pz-match-step"><span className="pz-social-kicker">STEP TWO</span><h2>What's your kind of connection?</h2><p>Pick the interests you'd like to see in people and creators. No pressure to choose everything.</p><div className="pz-choice-chips">{interestOptions.map(x=><button key={x} className={interests.includes(x)?'selected':''} onClick={()=>toggle(x,interests,setInterests)}>{x}</button>)}</div><div className="pz-match-step-actions"><button className="pz-social-secondary" onClick={()=>setStep(1)}>Back</button><button className="pz-social-primary" disabled={saving} onClick={()=>void save()}>{saving?'Finding your matches…':'Show my matches'} <Sparkles size={16}/></button></div></div>}
   {step===3&&<div className="pz-match-results-head"><span className="pz-social-kicker">YOUR DISCOVERY FEED</span><h2>People who share your vibe.</h2><p>Matched using your interests and preferences. Private creator settings stay private.</p><button className="pz-social-secondary" onClick={()=>setStep(1)}>Edit preferences</button></div>}
   {error&&<p className="pz-social-error">{error}</p>}
  </section>
  {step===3&&<div className="pz-match-results">
   {loading?<p className="pz-social-muted">Finding compatible people…</p>:<>
    {creators.map(c=><article className="pz-match-card" key={c.creator_id}><div className="pz-match-avatar">{c.avatar_url?<img src={c.avatar_url} alt=""/>:<UserRound size={27}/>}</div><div className="pz-match-copy"><span className="pz-social-kicker">{c.availability_status==='live'?'LIVE CREATOR':'CREATOR'} · {c.match_score} shared interests</span><h3>{c.display_name}</h3><p>{c.bio||'A creator on Pleziah.'}</p><small>{(c.content_categories||[]).slice(0,4).join(' · ')}</small></div><div className="pz-match-actions"><button onClick={()=>void spark(c.user_id)} aria-label={'Send a spark to '+c.display_name}><Heart size={17}/></button><button onClick={()=>void start(c.user_id)} aria-label={'Message '+c.display_name}><MessageCircle size={18}/></button></div></article>)}
    {members.filter(m=>!creators.some(c=>c.user_id===m.user_id)).map(m=><article className="pz-match-card" key={m.user_id}><div className="pz-match-avatar">{m.avatar_url?<img src={m.avatar_url} alt=""/>:<UserRound size={27}/>}</div><div className="pz-match-copy"><span className="pz-social-kicker">MEMBER · {m.match_score} shared interests</span><h3>{m.display_name}</h3><p>{m.bio||'A Pleziah member.'}</p></div><div className="pz-match-actions"><button onClick={()=>void spark(m.user_id)} aria-label={'Send a spark to '+m.display_name}><Heart size={17}/></button><button onClick={()=>void start(m.user_id)} aria-label={'Message '+m.display_name}><MessageCircle size={18}/></button></div></article>)}
    {!creators.length&&!members.length&&<div className="pz-social-empty"><Search size={28}/><h3>Your first match is waiting.</h3><p>There aren't enough published profiles with matching preferences yet. Invite people to join and come back soon.</p><button onClick={()=>navigate('/models')}>Browse creators</button></div>}
   </>}
  </div>}
 </main>;
}