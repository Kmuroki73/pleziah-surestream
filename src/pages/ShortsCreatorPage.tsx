import { useRef, useState } from 'react';
import { Scissors, Upload, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './PleziahSections.css';

export default function ShortsCreatorPage(){
 const input=useRef<HTMLInputElement>(null),videoRef=useRef<HTMLVideoElement>(null);
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[start,setStart]=useState(0),[duration,setDuration]=useState(20),[caption,setCaption]=useState(''),[tags,setTags]=useState(''),[rightsConfirmed,setRightsConfirmed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const choose=(f?:File)=>{if(!f)return;if(!f.type.startsWith('video/')){setMessage('Choose a video file.');return}if(f.size>250*1024*1024){setMessage('Maximum source size is 250 MB.');return}setFile(f);setPreview(URL.createObjectURL(f));setStart(0);setMessage('')};
 async function makeClip(){
  if(!file||!videoRef.current)return;if(!supabase){setMessage('Connect Supabase before publishing.');return}
  const {data:{user}}=await supabase.auth.getUser();if(!user){setMessage('Sign in before creating a Short.');return}
  setBusy(true);setMessage('Preparing your clip…');
  try{
   const source=videoRef.current;const canvas=document.createElement('canvas');const width=720,height=1280;canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Video canvas unavailable');
   const stream=canvas.captureStream(30);const sourceStream=(source as HTMLVideoElement&{captureStream?:()=>MediaStream}).captureStream?.();
   sourceStream?.getAudioTracks().forEach(track=>stream.addTrack(track));
   const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
   const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);const chunks:BlobPart[]=[];
   const draw=()=>{if(source.paused||source.ended)return;const sw=source.videoWidth,sh=source.videoHeight;if(sw&&sh){const scale=Math.max(width/sw,height/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(source,(width-dw)/2,(height-dh)/2,dw,dh)}requestAnimationFrame(draw)};
   const stopped=new Promise<Blob>((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>reject(new Error('Clip recording failed'));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||'video/webm'}))});
   source.pause();source.currentTime=Math.min(start,Math.max(0,source.duration-1));await new Promise<void>(resolve=>{if(source.readyState>=2)resolve();else source.onseeked=()=>resolve()});
   recorder.start(250);await source.play();draw();await new Promise(resolve=>window.setTimeout(resolve,Math.max(3,Math.min(60,duration))*1000));source.pause();recorder.stop();
   const blob=await stopped;stream.getTracks().forEach(t=>t.stop());if(blob.size<1000)throw new Error('The clip was empty. Try another section of the video.');
   const path=user.id+'/'+Date.now()+'.webm';const {error:uploadError}=await supabase.storage.from('pleziah-shorts').upload(path,blob,{contentType:'video/webm',upsert:false});if(uploadError)throw uploadError;
   const url=supabase.storage.from('pleziah-shorts').getPublicUrl(path).data.publicUrl;
   const hashtags=tags.split(/[ ,]+/).map(x=>x.replace(/^#/,'').trim().toLowerCase()).filter(Boolean).slice(0,12);
   const {error:insertError}=await supabase.from('pleziah_shorts').insert({user_id:user.id,display_name:user.user_metadata?.display_name||user.email?.split('@')[0]||'Creator',video_url:url,caption:caption.trim(),world:'adult',media_type:'video',publication_status:'pending_review',hashtags,source_rights_confirmed:true});
   if(insertError)throw insertError;setMessage('Short created and submitted for review. Once approved, it will appear in the feed automatically.');
  }catch(e){setMessage(e instanceof Error?e.message:'Could not create this Short.')}finally{setBusy(false)}
 }
 return <main className="pz-section-page"><header className="pz-section-hero"><span className="pz-kicker">PLEZIAH CREATOR STUDIO</span><h1>Make a Short in moments.</h1><p>Upload a video you own or are authorised to edit, choose a moment, and create a portrait clip ready for review.</p></header><section className="pz-studio-grid"><div className="pz-studio-preview">{preview?<video ref={videoRef} src={preview} controls playsInline onLoadedMetadata={e=>setDuration(Math.min(20,Math.floor(e.currentTarget.duration||20)))}/>:<button className="pz-upload-drop" onClick={()=>input.current?.click()}><Upload size={30}/><b>Choose source video</b><span>MP4, MOV or WebM · up to 250 MB</span></button>}<input ref={input} hidden type="file" accept="video/*" onChange={e=>choose(e.target.files?.[0])}/></div><div className="pz-studio-controls"><label>Clip starts at (seconds)<input type="number" min="0" value={start} onChange={e=>setStart(Math.max(0,Number(e.target.value)||0))}/></label><label>Clip length<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[10,15,20,30,45,60].map(n=><option key={n} value={n}>{n} seconds</option>)}</select></label><label>Caption<input value={caption} onChange={e=>setCaption(e.target.value)} maxLength={180} placeholder="Describe your Short"/></label><label>Hashtags<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="creator, trending, category"/></label><label className="pz-consent-note"><input type="checkbox" checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)}/><ShieldCheck size={17}/> I confirm I own or have distribution rights to this source and have documented consent from every adult appearing in it. All clips enter moderation before publishing.</label><button className="pz-action-primary" disabled={!file||!rightsConfirmed||busy} onClick={()=>void makeClip()}><Sparkles size={16}/>{busy?'Creating clip…':'Create & submit Short'}</button>{message&&<p className="pz-inline-error" role="status">{message}</p>}</div></section></main>;
}
