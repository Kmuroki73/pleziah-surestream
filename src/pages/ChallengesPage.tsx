import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,Hash,Play,Plus,Search,ShieldCheck,Trophy,Upload} from 'lucide-react';
import {supabase} from '../lib/supabase';
import './PleziahSections.css';
type Challenge={id:string;title:string;description:string;hashtag:string;created_at:string;entries_count?:number};
type Entry={id:string;challenge_id:string;video_url:string;caption:string;created_at:string};
export default function ChallengesPage(){
 const [items,setItems]=useState<Challenge[]>([]),[entries,setEntries]=useState<Entry[]>([]);
 const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[tag,setTag]=useState(''),[message,setMessage]=useState('');
 const [files,setFiles]=useState<Record<string,File|null>>({}),[captions,setCaptions]=useState<Record<string,string>>({}),[busy,setBusy]=useState('');
 const load=async()=>{const client=supabase;if(!client)return;
  const {data}=await client.from('pleziah_challenges').select('id,title,description,hashtag,created_at').eq('status','published').order('created_at',{ascending:false});
  const rows=(data||[]) as Challenge[];if(!rows.length){setItems([]);setEntries([]);return}
  const {data:entryRows}=await client.from('pleziah_challenge_entries').select('id,challenge_id,video_url,caption,created_at').in('challenge_id',rows.map(x=>x.id)).eq('status','published').order('created_at',{ascending:false});
  const raw=(entryRows||[]) as Entry[];const counts:Record<string,number>={};for(const e of raw)counts[e.challenge_id]=(counts[e.challenge_id]||0)+1;
  const signed=await Promise.all(raw.map(async e=>{const {data:url}=await client.storage.from('pleziah-challenge-entries').createSignedUrl(e.video_url,3600);return {...e,video_url:url?.signedUrl||''}}));
  setEntries(signed.filter(e=>e.video_url));setItems(rows.map(x=>({...x,entries_count:counts[x.id]||0})).sort((a,b)=>(b.entries_count||0)-(a.entries_count||0)));
 };
 useEffect(()=>{void load()},[]);
 async function create(){if(!supabase)return;const {data:{user}}=await supabase.auth.getUser();if(!user){setMessage('Sign in to propose a challenge.');return}if(title.trim().length<3||!tag.trim()){setMessage('Add a clear title and hashtag.');return}
  const {error}=await supabase.from('pleziah_challenges').insert({user_id:user.id,title:title.trim(),description:description.trim(),hashtag:tag.replace(/^#/,'').trim().toLowerCase(),status:'pending_review'});
  setMessage(error?'Could not submit challenge: '+error.message:'Challenge sent for review.');if(!error){setTitle('');setDescription('');setTag('')}
 }
 async function join(challenge:Challenge){const client=supabase;if(!client)return;const file=files[challenge.id];if(!file)return;const {data:{user}}=await client.auth.getUser();if(!user){setMessage('Sign in to enter a challenge.');return}setBusy(challenge.id);
  try{const path=user.id+'/challenges/'+challenge.id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
   const {error:uploadError}=await client.storage.from('pleziah-challenge-entries').upload(path,file,{contentType:file.type});if(uploadError)throw uploadError;
   const {error}=await client.from('pleziah_challenge_entries').insert({challenge_id:challenge.id,user_id:user.id,video_url:path,caption:(captions[challenge.id]||'').trim(),status:'pending_review'});
   if(error)throw error;setMessage('Video submitted for review; it will count after approval.');setFiles(old=>({...old,[challenge.id]:null}));setCaptions(old=>({...old,[challenge.id]:''}));await load()
  }catch(e){setMessage(e instanceof Error?e.message:'Could not submit entry.')}finally{setBusy('')}
 }
 return <main className="pz-section-page pz-challenges-next">
  <header className="pz-section-hero"><span className="pz-kicker">COMMUNITY ARENA · HASHTAG CHALLENGES</span><h1>Make a moment.<br/>Move the feed.</h1><p>Start a prompt, post a video entry, and climb the trending board as approved entries arrive.</p><a href="#challenge-create" className="pz-action-primary"><Plus size={16}/> Start a challenge</a></header>
  <section id="challenge-create" className="pz-challenge-create"><h2><Plus size={18}/> Create a challenge</h2><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={100} placeholder="Challenge title"/><textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} placeholder="Theme, rules and what members should create"/><label className="pz-hashtag-input"><Hash size={16}/><input value={tag} onChange={e=>setTag(e.target.value.replace(/[^a-zA-Z0-9_]/g,''))} maxLength={40} placeholder="Challenge hashtag"/></label><button className="pz-action-primary" onClick={()=>void create()}><ShieldCheck size={15}/> Submit for review</button>{message&&<p role="status">{message}</p>}</section>
  <div className="pz-section-title"><div><span className="pz-kicker">TRENDING BY APPROVED ENTRIES</span><h2>Challenge board</h2></div><span>{items.length} active</span></div>
  <div className="pz-challenge-grid">{items.map((challenge,index)=><article key={challenge.id} className="pz-challenge-card pz-challenge-next-card"><div className="pz-challenge-rank"><Trophy size={18}/><span>#{index+1} · {challenge.entries_count} approved entries</span></div><h3>{challenge.title}</h3><p>{challenge.description}</p><b>#{challenge.hashtag}</b>
   <Link className="pz-challenge-search" to={'/adult/shorts?q='+encodeURIComponent(challenge.hashtag)}><Search size={14}/> Find videos for this challenge <ArrowUpRight size={13}/></Link>
   <div className="pz-challenge-entries">{entries.filter(e=>e.challenge_id===challenge.id).slice(0,3).map(entry=><article key={entry.id}><video src={entry.video_url} controls playsInline preload="metadata"/>{entry.caption&&<p>{entry.caption}</p>}</article>)}</div>
   <div className="pz-entry-box"><label className="pz-entry-pick"><Upload size={14}/> {files[challenge.id]?.name||'Choose your video'}<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>setFiles(old=>({...old,[challenge.id]:e.target.files?.[0]||null}))}/></label><input value={captions[challenge.id]||''} onChange={e=>setCaptions(old=>({...old,[challenge.id]:e.target.value}))} placeholder="Caption (optional)"/><button disabled={!files[challenge.id]||busy===challenge.id} onClick={()=>void join(challenge)}><Play size={13}/>{busy===challenge.id?'Submitting…':'Enter challenge'}</button></div>
  </article>)}</div>
  {!items.length&&<div className="pz-challenge-empty"><Trophy size={23}/><p>Approved challenges will appear here. Propose the first one.</p></div>}
  <p className="pz-rights-note"><ShieldCheck size={14}/> Entries count after moderation. Upload adult content you own or have permission to share.</p>
 </main>
}