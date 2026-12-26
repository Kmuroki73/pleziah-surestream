import {useEffect,useState} from 'react';import {useNavigate,useSearchParams} from 'react-router-dom';import {CheckCircle2,LoaderCircle,AlertTriangle} from 'lucide-react';import {supabase} from '../lib/supabase';
export default function PleziahCheckoutReturn(){
 const [params]=useSearchParams(),navigate=useNavigate(),[status,setStatus]=useState('Checking your PayPal membership approval…'),[failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;const run=async()=>{
  if(params.get('chat_payment')==='cancelled'){setStatus('Checkout was cancelled. No membership was activated.');setFailed(true);return}
  const subscriptionId=params.get('subscription_id')||params.get('ba_token');
  if(!subscriptionId){setStatus('No PayPal subscription reference was returned. Your membership has not been activated.');setFailed(true);return}
  const auth=await supabase?.auth.getSession(),session=auth?.data?.session;
  if(!session){setStatus('Sign in again to check your membership.');setFailed(true);return}
  try{const r=await fetch('/api/chat/subscription-status',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.access_token},body:JSON.stringify({subscriptionId})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not verify your membership');if(!active)return;
   if(d.status==='active'&&d.credits>0){setStatus('Your $4.99 monthly Pleziah Chat membership is active. Your 100-message allowance is ready.');setFailed(false);setTimeout(()=>navigate('/conversations',{replace:true}),2200)}
   else{setStatus('PayPal returned your approval. Pleziah is waiting for the verified subscription payment notification before activating your chat allowance. No messages are available yet.');setFailed(false)}
  }catch(e){if(!active)return;setStatus(e instanceof Error?e.message:'Could not verify membership.');setFailed(true)}
 };void run();return()=>{active=false}},[params,navigate]);
 return <main style={{minHeight:'100vh',background:'#100a12',color:'#fff',display:'grid',placeItems:'center',padding:24,fontFamily:'Manrope,system-ui,sans-serif'}}><section style={{maxWidth:460,textAlign:'center',padding:32,border:'1px solid #493148',borderRadius:20,background:'#19111c'}}>{failed?<AlertTriangle size={34} color="#e6a0b4"/>:<CheckCircle2 size={34} color="#e2b2c4"/>}<h1 style={{fontFamily:'Cormorant Garamond,Georgia,serif',fontSize:30}}>Pleziah Chat</h1><p style={{color:'#c8bdcd',lineHeight:1.6}}>{status}</p>{!failed&&<LoaderCircle size={18}/>}<button onClick={()=>navigate('/profile')} style={{marginTop:18,border:0,borderRadius:10,padding:'11px 18px',background:'#d6a1b5',color:'#20101a',fontWeight:900}}>Open account</button></section></main>
}