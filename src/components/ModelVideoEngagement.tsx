import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Heart,MessageCircle,Repeat2,Send} from 'lucide-react';
import {supabase} from '../lib/supabase';
import './ModelVideoEngagement.css';
type Comment={id:string;display_name:string;body:string;created_at:string};
export default function ModelVideoEngagement({videoKey,onLike}:{videoKey:string;onLike?:()=>void}){
 const root=useRef<HTMLDivElement>(null);
 const [ready,setReady]=useState(false),[likes,setLikes]=useState(0),[reposts,setReposts]=useState(0),[commentCount,setCommentCount]=useState(0);
 const [liked,setLiked]=useState(false),[reposted,setReposted]=useState(false),[comments,setComments]=useState<Comment[]>([]);
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(''),[visitor,setVisitor]=useState(''),[name,setName]=useState('Guest');
 useEffect(()=>{try{let id=localStorage.getItem('pleziah-visitor-id');if(!id){id=crypto.randomUUID();localStorage.setItem('pleziah-visitor-id',id)}setVisitor(id);setName(localStorage.getItem('pleziah-comment-name')||'Guest')}catch{setVisitor(crypto.randomUUID())}},[]);
 useEffect(()=>{const node=root.current;if(!node)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setReady(true);observer.disconnect()}},{threshold:.15});observer.observe(node);return()=>observer.disconnect()},[]);
 useEffect(()=>{
  if(!ready||!supabase)return;let alive=true;
  (async()=>{
   const [l,r,c,total]=await Promise.all([
    supabase.from('pleziah_model_video_reactions').select('id',{count:'exact',head:true}).eq('video_key',videoKey).eq('reaction','like'),
    supabase.from('pleziah_model_video_reactions').select('id',{count:'exact',head:true}).eq('video_key',videoKey).eq('reaction','repost'),
    supabase.from('pleziah_bundled_video_comments').select('id,display_name,body,created_at').eq('video_key',videoKey).order('created_at',{ascending:false}).limit(8),
    supabase.from('pleziah_bundled_video_comments').select('id',{count:'exact',head:true}).eq('video_key',videoKey)
   ]);
   if(!alive)return;
   setLikes(l.count||0);setReposts(r.count||0);setComments((c.data||[]) as Comment[]);setCommentCount(total.count||0);
   if(visitor){
    const [likedRow,repostedRow]=await Promise.all([
     supabase.from('pleziah_model_video_reactions').select('id').eq('video_key',videoKey).eq('visitor_id',visitor).eq('reaction','like').maybeSingle(),
     supabase.from('pleziah_model_video_reactions').select('id').eq('video_key',videoKey).eq('visitor_id',visitor).eq('reaction','repost').maybeSingle()
    ]);
    if(alive){setLiked(Boolean(likedRow.data));setReposted(Boolean(repostedRow.data))}
   }
  })();
  return()=>{alive=false};
 },[ready,videoKey,visitor]);
 const like=async()=>{
  if(!visitor||liked)return;
  if(!supabase){setLiked(true);setLikes(x=>x+1);onLike?.();return}
  const {error}=await supabase.from('pleziah_model_video_reactions').insert({video_key:videoKey,visitor_id:visitor,reaction:'like'});
  if(!error){setLiked(true);setLikes(x=>x+1);onLike?.()}
 };
 const repost=async()=>{
  if(!reposted&&supabase&&visitor){
   const {error}=await supabase.from('pleziah_model_video_reactions').insert({video_key:videoKey,visitor_id:visitor,reaction:'repost'});
   if(!error){setReposted(true);setReposts(x=>x+1)}
  }
  const url=window.location.href;
  if(navigator.share){try{await navigator.share({title:'Pleziah short',text:'Watch this on Pleziah',url})}catch{/* Sharing can be dismissed by the visitor. */}}
  else if(navigator.clipboard){try{await navigator.clipboard.writeText(url)}catch{/* Clipboard may be unavailable in embedded browsers. */}}
 };
 const post=async(e:FormEvent)=>{
  e.preventDefault();if(!supabase||!visitor||!draft.trim())return;
  const body=draft.trim().slice(0,500);
  const {error}=await supabase.from('pleziah_bundled_video_comments').insert({video_key:videoKey,visitor_id:visitor,display_name:name.slice(0,40)||'Guest',body});
  if(!error){setDraft('');const {data}=await supabase.from('pleziah_bundled_video_comments').select('id,display_name,body,created_at').eq('video_key',videoKey).order('created_at',{ascending:false}).limit(8);setComments((data||[]) as Comment[]);setCommentCount(x=>x+1)}
 };
 return <div className="mve" ref={root}>
  <div className="mve-actions">
   <button onClick={()=>void like()} aria-label={liked?'Liked':'Like this video'} className={liked?'liked':''}><Heart size={20} fill={liked?'currentColor':'none'}/><span>{likes}</span><small>Like</small></button>
   <button onClick={()=>setOpen(x=>!x)} aria-label="Show comments" className={open?'active':''}><MessageCircle size={20}/><span>{commentCount}</span><small>Comments</small></button>
   <button onClick={()=>void repost()} aria-label={reposted?'Repost again':'Repost this video'} className={reposted?'reposted':''}><Repeat2 size={20}/><span>{reposts}</span><small>Repost</small></button>
  </div>
  {open&&<section className="mve-panel"><header><b>Comments</b><span>Respect creators and other members.</span></header><div className="mve-list">{comments.map(c=><article key={c.id}><b>{c.display_name}</b><p>{c.body}</p></article>)}{!comments.length&&<p className="mve-empty">Be the first to comment.</p>}</div><form onSubmit={post}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={500} placeholder="Add a comment…"/><button disabled={!draft.trim()} aria-label="Post comment"><Send size={15}/></button></form></section>}
 </div>
}