import { useEffect, useState, type ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import './PleziahAccessGate.css';

export default function PleziahAccessGate({children}:{children:ReactNode}){
 const [ok,setOk]=useState(false);
 const [denied,setDenied]=useState(false);
 useEffect(()=>{try{setOk(localStorage.getItem('pleziah-18-confirmed-v2')==='yes')}catch{setOk(false)}},[]);
 const confirm=()=>{try{localStorage.setItem('pleziah-18-confirmed-v2','yes')}catch{}setOk(true)};
 if(ok)return <>{children}</>;
 return <main className="pa-gate"><section><div><ShieldCheck size={26}/></div><small>PLEZIAH · ADULTS ONLY</small>{denied?<><h1>Access restricted.</h1><p>This area is intended only for adults. Please leave if you are under 18.</p><button onClick={()=>setDenied(false)}>Return</button></>:<><h1>Confirm you're an adult.</h1><p>Continue only if you are at least 18 and adult content is legal for you to view. This self-declaration is not identity-based age verification and does not replace any legal age-assurance requirement.</p><button onClick={confirm}>I am 18 or older</button><button className="pa-leave" onClick={()=>setDenied(true)}>I am under 18</button></>}</section></main>;
}
