import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { ShieldCheck, LockKeyhole } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './AgeGate.css';

const STORAGE_KEY = 'pleziah-age-consent-v3';
export default function AgeGate() {
  const location = useLocation();
  const [accepted, setAccepted] = useState(false);
  const [checked, setChecked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let valid = false;
    try { valid = localStorage.getItem(STORAGE_KEY) === 'yes'; } catch { valid = false; }
    setAccepted(valid);
  }, [location.pathname]);
  const confirm = async (event:FormEvent) => {
    event.preventDefault();
    if (!checked) return;
    try { localStorage.setItem(STORAGE_KEY, 'yes'); } catch { /* Keep the gate for this visit. */ }
    setAccepted(true);
    if (supabase) {
      const {data}=await supabase.auth.getSession();
      if(data.session) {
        await fetch('/api/auth/consent',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+data.session.access_token},body:JSON.stringify({ageDeclared18Plus:true,termsAccepted:true})}).catch(()=>null);
      }
    }
  };
  if (accepted) return null;
  return <div className="pz-age-backdrop" role="dialog" aria-modal="true" aria-labelledby="pz-age-title">
    <form className="pz-age-card" onSubmit={confirm}>
      <div className="pz-age-symbol">P</div>
      <span className="pz-age-kicker"><LockKeyhole size={13}/> PLEZIAH · AFTER DARK</span>
      <h1 id="pz-age-title">A world for adults.</h1>
      <p className="pz-age-lead">Pleziah contains adult-oriented creator media, conversations and lifestyle products.</p>
      <label className="pz-age-check">
        <input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)} />
        <span>I confirm that I am at least 18 years old and agree to enter this adults-only experience.</span>
      </label>
      <button type="submit" disabled={!checked}><ShieldCheck size={17}/> Confirm and enter</button>
      <button type="button" className="pz-age-exit" onClick={()=>setLeaving(true)}>I am under 18</button>
      {leaving&&<p className="pz-age-exit-note">Access is restricted. Please close this page.</p>}
      <small>Age confirmation is an additional access prompt, not identity or legal age verification. Access may also be restricted by location and applicable law.</small>
    </form>
  </div>;
}
