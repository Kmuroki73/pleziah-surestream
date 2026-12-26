import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,CheckCircle2,Cloud,RefreshCw,Save,ShieldCheck,Video,Play,X} from 'lucide-react';
import {supabase} from '../lib/supabase';
import './ModelMediaAdminPage.css';

type Model={id:string;display_name:string;age:number;age_verified:boolean;is_published:boolean};
type InventoryItem={
 storageKey:string;fileName:string;lane:'models'|'shorts'|'other';size:number;uploadedAt:string|null;
 modelId:string;modelName:string;title:string;caption:string;status:string;videoId:string|null
};
type Edit={modelId:string;title:string;caption:string};
const bytes=(n:number)=>n>=1024*1024?(n/1024/1024).toFixed(1)+' MB':(n/1024).toFixed(0)+' KB';
const laneName=(lane:string)=>lane==='models'?'Model video':lane==='shorts'?'XXXShorts':'Other video';

export default function ModelMediaAdminPage(){
 const [session,setSession]=useState<any>(null),[authorized,setAuthorized]=useState(false),[busy,setBusy]=useState(true);
 const [models,setModels]=useState<Model[]>([]),[videos,setVideos]=useState<InventoryItem[]>([]);
 const [edits,setEdits]=useState<Record<string,Edit>>({}),[savingKey,setSavingKey]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [previewUrls,setPreviewUrls]=useState<Record<string,string>>({}),[previewingKey,setPreviewingKey]=useState('');
 const previewUrlsRef=useRef<Record<string,string>>({});
 useEffect(()=>()=>{Object.values(previewUrlsRef.current).forEach(url=>URL.revokeObjectURL(url));},[]);
 const preview=async(item:InventoryItem)=>{
  if(!session?.access_token)return;
  setPreviewingKey(item.storageKey);setError('');
  try{
   const response=await fetch('/api/model-video?key='+encodeURIComponent(item.storageKey)+'&admin=1',{headers:{authorization:'Bearer '+session.access_token},cache:'no-store'});
   if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||'Could not preview this R2 video.');}
   const blob=await response.blob(),url=URL.createObjectURL(blob);
   const previous=previewUrlsRef.current[item.storageKey];if(previous)URL.revokeObjectURL(previous);
   previewUrlsRef.current={...previewUrlsRef.current,[item.storageKey]:url};
   setPreviewUrls(old=>({...old,[item.storageKey]:url}));
  }catch(e){setError(e instanceof Error?e.message:'Unable to preview this video.');}
  finally{setPreviewingKey('')}
 };
 const closePreview=(key:string)=>{
  const url=previewUrlsRef.current[key];if(url)URL.revokeObjectURL(url);
  const next={...previewUrlsRef.current};delete next[key];previewUrlsRef.current=next;
  setPreviewUrls(old=>{const copy={...old};delete copy[key];return copy;});
 };
 const load=useCallback(async(activeSession:any)=>{
  if(!supabase||!activeSession?.access_token)return;
  setBusy(true);setError('');
  try{
   const [modelResult,inventoryResponse]=await Promise.all([
    supabase.from('pleziah_ai_models').select('id,display_name,age,age_verified,is_published').eq('is_published',true).eq('age_verified',true).gte('age',21).lte('age',35).order('display_name'),
    fetch('/api/model-videos?admin=1',{headers:{authorization:'Bearer '+activeSession.access_token},cache:'no-store'})
   ]);
   if(modelResult.error)throw new Error(modelResult.error.message);
   const inventory=await inventoryResponse.json();
   if(!inventoryResponse.ok||!inventory.ok)throw new Error(inventory.error||'Could not read the R2 media folder.');
   setModels((modelResult.data||[]) as Model[]);
   const rows=(inventory.videos||[]) as InventoryItem[];
   setVideos(rows);
   setEdits(Object.fromEntries(rows.map(item=>[item.storageKey,{
    modelId:item.modelId||'',title:item.title||item.fileName.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' '),caption:item.caption||''
   }])));
   if(!inventory.mappingReady)setError('The R2 inventory is visible, but the Pleziah model-video database migration has not been applied yet.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to load model media.');}
  finally{setBusy(false)}
 },[]);
 const check=useCallback(async()=>{
  if(!supabase){setBusy(false);setError('Pleziah Supabase runtime configuration is missing.');return}
  const {data}=await supabase.auth.getSession();
  setSession(data.session);
  if(!data.session){setAuthorized(false);setBusy(false);return}
  const admin=await supabase.rpc('is_pleziah_admin');
  setAuthorized(admin.data===true);
  if(admin.error)setError(admin.error.message);
  else if(admin.data!==true)setError('This account is not registered as a Pleziah administrator.');
  setBusy(false);
  if(admin.data===true)await load(data.session);
 },[load]);
 useEffect(()=>{void check();if(!supabase)return;const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setAuthorized(false);if(next)void check();else setBusy(false)});return()=>subscription.unsubscribe()},[check]);
 const stats=useMemo(()=>({
  total:videos.length,assigned:videos.filter(v=>v.status==='published'||Boolean(edits[v.storageKey]?.modelId)).length,
  published:videos.filter(v=>v.status==='published').length,unassigned:videos.filter(v=>!edits[v.storageKey]?.modelId).length,
  totalBytes:videos.reduce((sum,v)=>sum+v.size,0)
 }),[videos,edits]);
 const updateEdit=(key:string,patch:Partial<Edit>)=>setEdits(old=>({...old,[key]:{...(old[key]||{modelId:'',title:'',caption:''}),...patch}}));
 const save=async(item:InventoryItem,status:'draft'|'published')=>{
  if(!supabase)return;
  const edit=edits[item.storageKey];
  if(!edit?.modelId){setError('Assign a verified model before publishing this video.');return}
  if(!edit.title.trim()){setError('Give the video a title.');return}
  setSavingKey(item.storageKey);setError('');setNotice('');
  const result=await supabase.rpc('admin_upsert_pleziah_model_video',{
   p_storage_key:item.storageKey,p_lane:item.lane,p_model_id:edit.modelId,
   p_title:edit.title.trim(),p_caption:edit.caption.trim(),p_status:status,p_sort_order:0
  });
  setSavingKey('');
  if(result.error){setError(result.error.message);return}
  setNotice(status==='published'?'Video published to the R2-backed XXXShorts catalogue.':'Video saved as a draft.');
  if(session)await load(session);
 };
 const signIn=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!supabase)return;
  const form=new FormData(e.currentTarget),email=String(form.get('email')||''),password=String(form.get('password')||'');
  setBusy(true);setError('');
  const result=await supabase.auth.signInWithPassword({email,password});
  if(result.error){setError(result.error.message);setBusy(false);return}
  setSession(result.data.session);
  const admin=await supabase.rpc('is_pleziah_admin');
  if(admin.data!==true){setError('This account is not registered as a Pleziah administrator.');setAuthorized(false);setBusy(false);return}
  setAuthorized(true);await load(result.data.session);
 };
 if(busy&&!authorized)return <main className="pz-media-admin"><div className="pz-media-loading">Checking Pleziah administrator access…</div></main>;
 if(!authorized)return <main className="pz-media-admin"><form className="pz-media-login" onSubmit={signIn}><ShieldCheck size={30}/><span>PLEZIAH MEDIA STUDIO</span><h1>Owner sign in</h1><label>Email<input name="email" type="email" required autoComplete="email"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button disabled={busy}>Sign in securely</button>{error&&<p className="pz-media-error">{error}</p>}<Link to="/central-admin">Back to Control Centre</Link></form></main>;
 return <main className="pz-media-admin">
  <header className="pz-media-header"><div><Link to="/central-admin"><ArrowLeft size={15}/> Control Centre</Link><span>PLEZIAH · R2 MEDIA</span><h1>Model Video Catalogue</h1><p>Assign each R2 video to its verified model before publishing it to XXXShorts.</p></div><button onClick={()=>session&&void load(session)} disabled={busy}><RefreshCw size={15}/> Refresh R2</button></header>
  <section className="pz-media-stats"><article><small>R2 VIDEOS</small><b>{stats.total}</b></article><article><small>PUBLISHED</small><b>{stats.published}</b></article><article><small>NEED A MODEL</small><b>{stats.unassigned}</b></article><article><small>R2 LIBRARY SIZE</small><b>{bytes(stats.totalBytes)}</b></article></section>
  <section className="pz-media-note"><Cloud size={18}/><div><b>Video files stay in Cloudflare R2</b><p>Only titles, captions, model assignments and publication status are saved in Supabase. Chat rewards continue to credit the member who sends the message: $0.25 pending funding per successful AI reply.</p></div></section>
  {error&&<p className="pz-media-error">{error}</p>}{notice&&<p className="pz-media-success">{notice}</p>}
  {busy?<div className="pz-media-loading">Loading R2 inventory…</div>:!videos.length?<section className="pz-media-empty"><Video size={30}/><h2>No R2 videos found</h2><p>Check the PLEZIAH_R2 binding and the prefix <code>pleziah/pleziah/</code> in Cloudflare Pages.</p></section>:<section className="pz-media-grid">{videos.map(item=>{
   const edit=edits[item.storageKey]||{modelId:'',title:item.fileName,caption:''};
   return <article className="pz-media-card" key={item.storageKey}>
    <div className="pz-media-card-head"><span>{laneName(item.lane)}</span><b>{bytes(item.size)}</b></div>
    <div className="pz-media-file"><Video size={18}/><strong title={item.fileName}>{item.fileName}</strong></div>
    <small className="pz-media-key">{item.storageKey}</small>
    {previewUrls[item.storageKey]?<div className="pz-media-preview"><video src={previewUrls[item.storageKey]} controls playsInline preload="metadata"/><button type="button" className="pz-media-preview-close" onClick={()=>closePreview(item.storageKey)}><X size={13}/> Close preview</button></div>:<button type="button" className="pz-media-preview-button" disabled={previewingKey===item.storageKey} onClick={()=>void preview(item)}><Play size={14}/>{previewingKey===item.storageKey?'Loading preview…':'Preview clip'}</button>}
    <label>Model<select value={edit.modelId} onChange={e=>updateEdit(item.storageKey,{modelId:e.target.value})}><option value="">Assign verified model…</option>{models.map(model=><option value={model.id} key={model.id}>{model.display_name}</option>)}</select></label>
    <label>Video title<input maxLength={160} value={edit.title} onChange={e=>updateEdit(item.storageKey,{title:e.target.value})}/></label>
    <label>Caption<textarea rows={2} maxLength={1000} value={edit.caption} onChange={e=>updateEdit(item.storageKey,{caption:e.target.value})}/></label>
    <div className="pz-media-card-foot"><span className={'pz-media-status '+item.status}>{item.status==='published'?'Published':item.status==='draft'?'Draft':'Not mapped'}</span><button disabled={!edit.modelId||!edit.title.trim()||savingKey===item.storageKey||models.length===0} onClick={()=>void save(item,'published')}><CheckCircle2 size={14}/>{savingKey===item.storageKey?'Saving…':item.status==='published'?'Update & publish':'Assign & publish'}</button></div>
   </article>
  })}</section>}
  <footer>Signed in as {session?.user?.email||'Pleziah admin'} · Preview downloads only the selected clip for review. Published playback stays in private R2 and remains market-gated.</footer>
 </main>
}
