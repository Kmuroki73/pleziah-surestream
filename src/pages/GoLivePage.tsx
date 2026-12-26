import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Camera,LockKeyhole,Radio,ShieldCheck,Video,Wifi,Square} from 'lucide-react';
import {supabase} from '../lib/supabase';
import './GoLivePage.css';

type LiveConfig={ok:boolean;providerConfigured:boolean;broadcastEnabled:boolean;provider:string|null;status:'provider_required'|'ready_for_provider'};

export default function GoLivePage(){
 const videoRef=useRef<HTMLVideoElement>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const [title,setTitle]=useState('');
 const [session,setSession]=useState<any>(null);
 const [cameraReady,setCameraReady]=useState(false);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [config,setConfig]=useState<LiveConfig|null>(null);

 useEffect(()=>{
  let active=true;
  supabase?.auth.getSession().then(({data})=>{if(active)setSession(data.session)});
  return()=>{active=false;streamRef.current?.getTracks().forEach(track=>track.stop())};
 },[]);

 const stopPreview=()=>{
  streamRef.current?.getTracks().forEach(track=>track.stop());
  streamRef.current=null;
  if(videoRef.current)videoRef.current.srcObject=null;
  setCameraReady(false);
 };
 const preview=async()=>{
  setNotice('');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera preview requires a secure browser connection.');
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:true});
   stopPreview();
   streamRef.current=stream;
   if(videoRef.current){videoRef.current.srcObject=stream;await videoRef.current.play().catch(()=>{})}
   setCameraReady(true);
  }catch(error){
   setNotice(error instanceof Error?error.message:'Camera or microphone permission was not granted. Check browser permissions and try again.');
  }
 };
 const checkProvider=async()=>{
  if(!session){setNotice('Sign in before preparing a live room.');return}
  if(!title.trim()){setNotice('Add a title for your live room.');return}
  setBusy(true);setNotice('');
  try{
   const response=await fetch('/api/live/config',{cache:'no-store'});
   if(!response.ok)throw new Error('Could not check live provider configuration. Try again.');
   const data:LiveConfig=await response.json();
   setConfig(data);
   if(!data.providerConfigured)throw new Error('Your room details are ready, but Pleziah has not connected a streaming provider yet. You can preview your camera; public broadcasting will become available after provider setup.');
   if(!data.broadcastEnabled)throw new Error('A provider is configured, but broadcaster session creation is not enabled yet.');
   setNotice('Provider connection detected. A creator broadcast session still needs to be provisioned.');
  }catch(error){
   setConfig(null);
   setNotice(error instanceof Error?error.message:'Unable to check live setup.');
  }finally{setBusy(false)}
 };

 return <main className="pz-live-page">
  <header><span>PLEZIAH LIVE STUDIO</span><h1>Make the room yours.</h1><p>Prepare your room, check your camera and get ready to broadcast.</p></header>
  <div className="pz-live-grid">
   <section className="pz-live-preview">
    {cameraReady?<video ref={videoRef} autoPlay muted playsInline/>:<div className="pz-live-camera-placeholder"><Camera size={38}/><b>Your camera preview</b><span>Private preview only. Nothing is being broadcast.</span></div>}
    <button onClick={()=>void preview()}><Camera size={16}/>{cameraReady?'Refresh camera & mic':'Enable camera & mic'}</button>
    {cameraReady&&<button className="pz-live-stop-preview" onClick={stopPreview}><Square size={14}/>Stop preview</button>}
   </section>
   <section className="pz-live-setup">
    <span><Radio size={15}/> BROADCAST SETUP</span><h2>Prepare your live room.</h2>
    <label>Room title<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={100} placeholder="Give your room a title"/></label>
    <div className="pz-live-checks">
     <p><ShieldCheck size={16}/> Adult age-assurance and creator consent checks must pass.</p>
     <p><LockKeyhole size={16}/> Only verified creators can be granted live access.</p>
     <p><Wifi size={16}/> Streaming provider: {config?.providerConfigured?(config.provider||'Connected'):'Not connected yet'}.</p>
    </div>
    <button className="pz-live-start" onClick={()=>void checkProvider()} disabled={busy||!title.trim()}><Video size={17}/>{busy?'Checking connection…':'Check provider connection'}</button>
    {notice&&<p className="pz-live-notice" role="status">{notice}</p>}
    <small>Camera preview is local to your device. No public stream or recording is created. Live broadcasting will be enabled after a provider, secure ingest credentials, creator authorization and viewer playback are integrated.</small>
   </section>
  </div>
  <div className="pz-live-footer"><Link to="/models">Back to models</Link><Link to="/adult/shorts">Explore XXXShorts</Link></div>
 </main>;
}
