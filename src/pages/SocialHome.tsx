import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, LockKeyhole, MessageCircle, Radio, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import '../social.css';

export default function SocialHome() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [mode, setMode] = useState<'signin'|'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user ?? null));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  const finish = async () => {
    if (!supabase) throw new Error('Pleziah sign-in is not configured yet.');
    const {data:{user:current},error:authError} = await supabase.auth.getUser();
    if (authError || !current) throw authError || new Error('Please sign in again.');
    const {error:profileError} = await supabase.rpc('pleziah_ensure_member_profile',{p_display_name:displayName || null});
    if (profileError) throw profileError;
    setUser(current);
    navigate('/discover');
  };

  const submit = async (event:FormEvent) => {
    event.preventDefault();
    if (!adult) { setError('You must confirm that you are 18 or older to join.'); return; }
    if (!supabase) { setError('Sign-in is temporarily unavailable.'); return; }
    setBusy(true); setError('');
    try {
      if (mode === 'signup') {
        const {data,error:authError} = await supabase.auth.signUp({email,password,options:{data:{full_name:displayName},emailRedirectTo:window.location.origin+'/auth/callback'}});
        if (authError) throw authError;
        if (!data.session) { setError('Check your email to confirm your account, then sign in.'); setBusy(false); return; }
      } else {
        const {error:authError} = await supabase.auth.signInWithPassword({email,password});
        if (authError) throw authError;
      }
      await finish();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign in. Try again.'); }
    finally { setBusy(false); }
  };

  const google = async () => {
    if (!supabase) return;
    if (!adult) { setError('Confirm that you are 18 or older first.'); return; }
    setBusy(true); setError('');
    try {
      localStorage.setItem('pleziah-auth-return','/discover');
      const {error:e} = await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/auth/callback'}});
      if (e) throw e;
    } catch(e) { setError(e instanceof Error?e.message:'Google sign-in failed.'); setBusy(false); }
  };

  return <main className="pz-social-home">
    <section className="pz-social-hero">
      <div className="pz-social-hero-glow"/>
      <div className="pz-social-hero-copy">
        <span className="pz-social-kicker"><Sparkles size={13}/> THE PLEZIAH COMMUNITY</span>
        <h1>Find Your<br/><em>Freaky Half.</em></h1>
        <p>Real people. Shared interests. Unexpected connections. Meet people who get your vibe.</p>
        <div className="pz-social-proof"><span><Users size={15}/> A community for grown-ups</span><span><ShieldCheck size={15}/> Adults only · 18+</span></div>
      </div>
      <div className="pz-social-auth-wrap">
        {user ? <div className="pz-social-auth">
          <div className="pz-social-auth-icon"><Heart size={22}/></div>
          <span className="pz-social-kicker">YOU'RE SIGNED IN</span>
          <h2>Ready to connect?</h2>
          <p>Your next conversation could start with one shared interest.</p>
          <button className="pz-social-primary" onClick={()=>navigate('/discover')}>Find your people <ArrowRight size={17}/></button>
          <button className="pz-social-secondary" onClick={()=>navigate('/conversations')}><MessageCircle size={16}/> Open messages</button>
        </div> : <div className="pz-social-auth">
          <div className="pz-social-auth-icon"><LockKeyhole size={22}/></div>
          <span className="pz-social-kicker">YOUR SPACE. YOUR RULES.</span>
          <h2>{mode==='signup'?'Join Pleziah':'Welcome back'}</h2>
          <p>{mode==='signup'?'Create your account to discover people and start real conversations.':'Sign in to pick up where you left off.'}</p>
          <button className="pz-social-google" onClick={google} disabled={busy}><b>G</b> Continue with Google</button>
          <div className="pz-social-or"><span/>or use email<span/></div>
          <form onSubmit={submit} className="pz-social-form">
            {mode==='signup'&&<label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="What should people call you?" maxLength={70}/></label>}
            <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
            <label>Password<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
            <label className="pz-social-age"><input type="checkbox" checked={adult} onChange={e=>setAdult(e.target.checked)}/><span>I confirm I am 18 or older and agree to Pleziah's community rules.</span></label>
            <button className="pz-social-primary" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':'Sign in'} <ArrowRight size={17}/></button>
          </form>
          <button className="pz-social-switch" onClick={()=>{setMode(mode==='signup'?'signin':'signup');setError('')}}>{mode==='signup'?'Already a member? Sign in':'New here? Create an account'}</button>
          {error&&<p className="pz-social-error" role="alert">{error}</p>}
        </div>}
      </div>
      <div className="pz-social-hero-foot">PLEZIAH <span>AFTER DARK</span><small>Respect · Consent · Privacy</small></div>
    </section>
    <section className="pz-social-benefits">
      <div><span><Heart size={18}/></span><b>Find your people</b><p>Choose who you're interested in and what you're into.</p></div>
      <div><span><MessageCircle size={18}/></span><b>Talk for real</b><p>Private conversations between real members. No AI pretending to be people.</p></div>
      <div><span><Radio size={18}/></span><b>Catch the moment</b><p>See who's around and join live community rooms.</p></div>
    </section>
    <section className="pz-social-explore">
      <div><span className="pz-social-kicker">THE COMMUNITY IS YOURS</span><h2>Scroll. Discover. Connect.</h2><p>Enjoy the existing Shorts experience, meet creators and start conversations when you're ready.</p></div>
      <div className="pz-social-explore-actions">
        <button onClick={()=>navigate('/adult/shorts')}>Watch Shorts <ArrowRight size={16}/></button>
        <button onClick={()=>navigate('/models')}>Meet creators <ArrowRight size={16}/></button>
      </div>
    </section>
    <footer className="pz-social-footer">PLEZIAH · 18+ ONLY · A community built around consent and real connections.</footer>
  </main>;
}