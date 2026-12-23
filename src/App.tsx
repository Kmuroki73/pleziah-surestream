import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import {
  ArrowDownRight, ArrowRight, Bell, Download, CalendarDays, CarFront, Check, CheckCircle2,
  ChevronDown, ChevronLeft, ChevronRight, CircleUserRound, ClipboardList, Clock3,
  Compass, FileCheck2, FileText, Flame, Fuel, Gauge, Heart, ImagePlus, KeyRound,
  LayoutGrid, LogOut, MapPin, Menu, MessageCircle, MoreHorizontal, PackageCheck,
  Play, Plus, Search, Send, Settings, ShieldCheck, ShoppingBag, SlidersHorizontal,
  Sparkles, Star, Tag, Truck, Upload, Video, Wallet, X, Phone, Mail, Globe2,
  Camera, Bookmark, Share2, Eye, CircleHelp
} from 'lucide-react';
import './mercpoint.css';

const DB_URL = String(import.meta.env.VITE_MERCPOINT_SUPABASE_URL || '').trim();
const DB_KEY = String(import.meta.env.VITE_MERCPOINT_SUPABASE_PUBLISHABLE_KEY || '').trim();
const db: SupabaseClient | null = DB_URL && DB_KEY ? createClient(DB_URL, DB_KEY) : null;
const SALES_PHONE = '+254729321412';
const SALES_EMAIL = 'sales@mercpointmotors.co.ke';
const WHATSAPP = '254729321412';

type MediaItem = { url: string; type: 'image' | 'video'; name?: string };
type Vehicle = {
  id: string; make: string; model: string; year: number; mileage_km: number;
  fuel_type: string; transmission: string; engine_cc: number; body_type?: string;
  price_kes?: number | null; status?: string; image_url?: string | null;
  media?: MediaItem[]; description?: string; inspection_score?: number;
  kra_cleared?: boolean; logbook_ready?: boolean; source?: string;
};
type Post = {
  id: string; caption: string; category: string; media: MediaItem[];
  created_at?: string; author?: string; avatar?: string; likes?: number;
  comments?: number; vehicle?: string; vehicle_id?: string | null; is_demo?: boolean;
};
type Profile = { id: string; full_name?: string; avatar_url?: string; role?: string };
type Screen = 'home' | 'live' | 'sales' | 'imports' | 'trade' | 'orders' | 'account' | 'admin';

const IMAGE = {
  mazda: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1500&q=85',
  suv: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1500&q=85',
  city: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1500&q=85',
  drive: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1500&q=85',
  interior: 'https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=1500&q=85',
  road: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1500&q=85'
};

const DEMO_VEHICLES: Vehicle[] = [
  { id: 'demo-mazda-2019', make: 'Mazda', model: 'CX-5 Exclusive Edition', year: 2019, mileage_km: 69895, fuel_type: 'Diesel', transmission: 'Automatic', engine_cc: 2200, body_type: 'SUV', image_url: IMAGE.mazda, description: 'Exclusive Edition · 150-point inspection · Price on enquiry', source: 'Showroom preview' },
  { id: 'demo-mazda-2020', make: 'Mazda', model: 'CX-5', year: 2020, mileage_km: 79000, fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: 2500, body_type: 'SUV', image_url: IMAGE.drive, description: 'Premium SUV · Inspection details on request · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-harrier-2020', make: 'Toyota', model: 'Harrier Premium Style Noir', year: 2020, mileage_km: 102000, fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: 2000, body_type: 'SUV', image_url: IMAGE.suv, description: 'Premium Style Noir Edition · 150-point inspection · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-harrier-2020b', make: 'Toyota', model: 'Harrier', year: 2020, mileage_km: 100000, fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: 2000, body_type: 'SUV', image_url: IMAGE.city, description: 'Automatic · Petrol · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-mazda-2019b', make: 'Mazda', model: 'CX-5', year: 2019, mileage_km: 69000, fuel_type: 'Diesel', transmission: 'Automatic', engine_cc: 2200, body_type: 'SUV', image_url: IMAGE.road, description: 'Diesel · Automatic · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-note-2014', make: 'Nissan', model: 'Note', year: 2014, mileage_km: 132000, fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: 1200, body_type: 'Hatchback', image_url: IMAGE.road, description: 'Compact city car · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-volvo-2017', make: 'Volvo', model: 'V60', year: 2017, mileage_km: 76000, fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: 2000, body_type: 'Wagon', image_url: IMAGE.interior, description: 'Premium wagon · Price on enquiry', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-subaru-2016', make: 'Subaru', model: 'Legacy', year: 2016, mileage_km: 127000, fuel_type: 'Details on enquiry', transmission: 'Details on enquiry', engine_cc: 0, body_type: 'Details on enquiry', image_url: IMAGE.drive, description: '2016 · 127,000 km · Confirm specification with sales', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' },
  { id: 'demo-auris-2015', make: 'Toyota', model: 'Auris', year: 2015, mileage_km: 106000, fuel_type: 'Details on enquiry', transmission: 'Details on enquiry', engine_cc: 0, body_type: 'Details on enquiry', image_url: IMAGE.city, description: '2015 · 106,000 km · Confirm specification with sales', inspection_score: 150, kra_cleared: true, logbook_ready: true, source: 'Showroom preview' }
];

const DEMO_POSTS: Post[] = [
  { id: 'demo-post-1', caption: 'A proper walkaround changes everything. Take in the stance, the cabin and the details before you book your viewing. 2020 Mazda CX-5 — ask our team for the full dossier and today’s availability.', category: 'New arrival', media: [{ url: IMAGE.drive, type: 'image' }, { url: IMAGE.interior, type: 'image' }], author: 'Mercpoint Showroom', likes: 86, comments: 12, vehicle: '2020 Mazda CX-5', is_demo: true },
  { id: 'demo-post-2', caption: 'Mombasa showroom stock. 150-point inspection, KRA-cleared paperwork and logbook ready. No paper imports. Come see the exact vehicle before you decide.', category: 'Showroom story', media: [{ url: IMAGE.suv, type: 'image' }], author: 'Mercpoint Motors', likes: 124, comments: 18, vehicle: '2020 Toyota Harrier', is_demo: true },
  { id: 'demo-post-3', caption: 'Your next drive should feel right from the first seat. Ask us about a viewing, a trade-in valuation or available hire-purchase options.', category: 'Buyer guide', media: [{ url: IMAGE.mazda, type: 'image' }], author: 'Mercpoint Motors', likes: 53, comments: 7, is_demo: true }
];

const money = (amount?: number | null) => amount ? 'KES ' + amount.toLocaleString('en-KE') : 'Price on enquiry';
const compact = (n?: number) => (n || 0).toLocaleString('en-KE');
const mediaFrom = (row: any): MediaItem[] => {
  const arr = Array.isArray(row?.media) ? row.media : [];
  return arr.filter((m: any) => m && m.url && (m.type === 'image' || m.type === 'video'));
};
const timeAgo = (value?: string) => {
  if (!value) return 'Showroom update';
  const mins = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (mins < 60) return mins + 'm ago';
  if (mins < 1440) return Math.floor(mins / 60) + 'h ago';
  return Math.floor(mins / 1440) + 'd ago';
};

function IconButton({ children, onClick, label, className = '' }: { children: ReactNode; onClick?: () => void; label: string; className?: string }) {
  return <button type="button" className={'icon-btn ' + className} onClick={onClick} aria-label={label} title={label}>{children}</button>;
}

function Brand({ compact: isCompact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  return <button className="brand-lockup" onClick={onClick} aria-label="Mercpoint home">
    <span className="brand-symbol"><span>M</span></span>
    {!isCompact && <span className="brand-word"><strong>MERCPOINT</strong><small>MOTORS · MOMBASA</small></span>}
  </button>;
}

function AuthModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: (session: Session, profile: Profile) => void }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('');
    if (!db) { setError('Secure sign-in is not connected yet. Add the Mercpoint-only Supabase URL and anon key to this Cloudflare Pages project, then run the Mercpoint database setup SQL.'); return; }
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return; }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const result = await db.auth.signUp({ email, password, options: { data: { full_name: name.trim() } } });
        if (result.error) throw result.error;
        if (result.data.session) {
          const profile = { id: result.data.session.user.id, full_name: name.trim(), role: 'customer' };
          onSuccess(result.data.session, profile); onClose();
        } else setMessage('Check your email to confirm your account. You can sign in after confirmation.');
      } else {
        const result = await db.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        const p = await db.from('profiles').select('id,full_name,avatar_url,role').eq('id', result.data.user.id).maybeSingle();
        onSuccess(result.data.session, (p.data || { id: result.data.user.id, full_name: email.split('@')[0], role: 'customer' }) as Profile);
        onClose();
      }
    } catch (err: any) { setError(err?.message || 'We could not sign you in. Please try again.'); }
    finally { setBusy(false); }
  };
  const google = async () => {
    if (!db) { setError('Connect the Mercpoint Supabase project first.'); return; }
    setBusy(true); const { error: e } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (e) { setError(e.message); setBusy(false); }
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div className="modal-head"><Brand compact /><IconButton label="Close" onClick={onClose}><X size={20}/></IconButton></div>
      <div className="auth-kicker">MERCPOINT ACCOUNT</div>
      <h2 id="auth-title">{mode === 'signin' ? 'Welcome back.' : 'Join the showroom.'}</h2>
      <p className="muted">Save vehicles, ask questions, follow orders and keep your delivery details in one place.</p>
      <div className="auth-switch"><button className={mode === 'signin' ? 'active' : ''} onClick={() => setMode('signin')}>Sign in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button></div>
      <form className="form-stack" onSubmit={submit}>
        {mode === 'signup' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="name" required minLength={2}/></label>}
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={8}/></label>
        {error && <div className="form-alert error">{error}</div>}
        {message && <div className="form-alert success">{message}</div>}
        <button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in securely' : 'Create my account'} <ArrowRight size={17}/></button>
      </form>
      <div className="auth-or"><span/>or<span/></div>
      <button className="btn btn-google btn-wide" onClick={google} disabled={busy}><span className="google-g">G</span> Continue with Google</button>
      <p className="auth-foot"><ShieldCheck size={14}/> Your account is kept separate from Pleziah.</p>
      {!db && <p className="auth-setup-note">Sign-in UI is ready. The live authentication service activates when Mercpoint’s own Supabase keys are configured.</p>}
    </section>
  </div>;
}

function PostComposer({ user, onPost, onNeedAuth }: { user: Profile | null; onPost: (caption: string, category: string, files: File[]) => Promise<void>; onNeedAuth: () => void }) {
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Showroom update');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) { onNeedAuth(); return; }
    if (!caption.trim() && !files.length) { setNotice('Add a message, a photo or a video first.'); return; }
    setBusy(true); setNotice('');
    try { await onPost(caption, category, files); setCaption(''); setFiles([]); setNotice('Posted to the showroom feed.'); }
    catch (err: any) { setNotice(err?.message || 'The post could not be published.'); }
    finally { setBusy(false); }
  };
  return <form className="composer" onSubmit={submit}>
    <div className="composer-top"><div className="avatar avatar-staff">M</div><textarea value={caption} onChange={e => setCaption(e.target.value)} placeholder={user ? 'Share a showroom update, a vehicle walkaround or a delivery moment…' : 'Sign in to post a showroom update…'} rows={2}/></div>
    {files.length > 0 && <div className="selected-files">{files.map((f, i) => <span key={i}>{f.type.startsWith('video') ? <Video size={13}/> : <ImagePlus size={13}/>} {f.name}<button type="button" onClick={() => setFiles(old => old.filter((_, ix) => ix !== i))}><X size={12}/></button></span>)}</div>}
    <div className="composer-bottom"><div className="composer-tools"><button type="button" onClick={() => fileInput.current?.click()}><ImagePlus size={17}/> Photo / video</button><select value={category} onChange={e => setCategory(e.target.value)} aria-label="Post category"><option>Showroom update</option><option>New arrival</option><option>Vehicle walkaround</option><option>Sold & delivered</option><option>Offer</option><option>Buyer guide</option></select><input ref={fileInput} type="file" accept="image/*,video/*" multiple hidden onChange={e => setFiles(old => [...old, ...Array.from(e.target.files || [])].slice(0, 8))}/></div><button className="btn btn-primary btn-post" disabled={busy}>{busy ? 'Publishing…' : 'Post'} <Send size={14}/></button></div>
    {notice && <div className="composer-notice">{notice}</div>}
    {!user && <div className="composer-gate">Public visitors can browse. Sign in to like, comment or post.</div>}
  </form>;
}

function MediaStage({ media, title }: { media: MediaItem[]; title: string }) {
  const [index, setIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const current = media[index];
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.55) video.play().catch(() => undefined);
        else video.pause();
      });
    }, { threshold: [0, 0.55, 1] });
    observer.observe(video);
    return () => observer.disconnect();
  }, [current?.url]);
  if (!current) return null;
  return <div className="media-stage">
    {current.type === 'video'
      ? <video ref={videoRef} src={current.url} poster={media.find(m => m.type === 'image')?.url} controls playsInline muted loop preload="metadata" aria-label={title}/>
      : <img src={current.url} alt={title} loading="lazy"/>}
    {media.length > 1 && <><button className="media-arrow previous" onClick={() => setIndex(i => (i - 1 + media.length) % media.length)} aria-label="Previous media"><ChevronLeft/></button><button className="media-arrow next" onClick={() => setIndex(i => (i + 1) % media.length)} aria-label="Next media"><ChevronRight/></button><div className="media-dots">{media.map((m, i) => <button key={m.url + i} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={'Show media ' + (i + 1)}/>)}</div></>}
    {current.type === 'video' && <span className="media-type"><Play size={12}/> VIDEO</span>}
  </div>;
}

function FeedCard({ post, liked, onLike, onComment, onEnquire }: { post: Post; liked: boolean; onLike: () => void; onComment: (message: string) => Promise<void>; onEnquire: () => void }) {
  const [comment, setComment] = useState('');
  const [showComment, setShowComment] = useState(false);
  const [notice, setNotice] = useState('');
  const [commentRows, setCommentRows] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const loadComments = useCallback(async () => {
    if (!db || post.id.startsWith('demo-')) { setCommentRows([]); return; }
    setLoadingComments(true);
    const result = await db.from('post_comments').select('id,body,created_at,profiles!post_comments_user_id_fkey(full_name)').eq('post_id', post.id).order('created_at', { ascending: true }).limit(20);
    if (!result.error && result.data) setCommentRows(result.data);
    setLoadingComments(false);
  }, [post.id]);
  useEffect(() => { if (showComment) loadComments(); }, [showComment, loadComments]);
  const share = async () => {
    const text = post.caption + ' — Mercpoint Motors';
    if (navigator.share) { try { await navigator.share({ title: 'Mercpoint Motors', text, url: window.location.href }); } catch { /* dismissed */ } }
    else { await navigator.clipboard?.writeText(text); setNotice('Post copied.'); }
  };
  const sendComment = async (e: FormEvent) => {
    e.preventDefault(); if (!comment.trim()) return;
    try { await onComment(comment); setComment(''); await loadComments(); setNotice('Comment added.'); }
    catch (err: any) { setNotice(err?.message || 'Sign in to comment.'); }
  };
  return <article className="feed-card">
    <div className="feed-card-head"><div className="author"><div className="avatar avatar-staff">{(post.author || 'M').charAt(0)}</div><div><strong>{post.author || 'Mercpoint Motors'}</strong><small><span className="verified-dot"><Check size={9}/></span> {post.category} · {timeAgo(post.created_at)}</small></div></div><button className="tiny-menu" aria-label="More post options"><MoreHorizontal size={19}/></button></div>
    <p className="feed-caption">{post.caption}</p>
    {post.vehicle && <button className="linked-vehicle" onClick={onEnquire}><CarFront size={14}/>{post.vehicle}<span>Ask about this car <ArrowRight size={13}/></span></button>}
    {post.is_demo && <div className="preview-disclaimer">SAMPLE FEED PREVIEW · ILLUSTRATIVE IMAGERY</div>}<MediaStage media={post.media} title={post.caption}/>
    <div className="feed-actions"><button className={liked ? 'liked' : ''} onClick={onLike}><Heart size={19} fill={liked ? 'currentColor' : 'none'}/><span>{compact((post.likes || 0) + (liked ? 1 : 0))}</span></button><button onClick={() => setShowComment(v => !v)}><MessageCircle size={19}/><span>{compact(post.comments)}</span></button><button onClick={share}><Share2 size={18}/><span>Share</span></button><button className="feed-bookmark" onClick={onEnquire}><Bookmark size={18}/></button></div>
    {showComment && <div className="comment-panel">{loadingComments && <div className="comment-loading">Loading conversation…</div>}{commentRows.map(row => <div className="comment-row" key={row.id}><div className="comment-avatar">{(row.profiles?.full_name || 'M').charAt(0).toUpperCase()}</div><div><strong>{row.profiles?.full_name || 'Mercpoint member'}</strong><p>{row.body}</p><small>{timeAgo(row.created_at)}</small></div></div>)}{!loadingComments && !commentRows.length && <div className="comment-loading">{post.is_demo ? 'Sample post comments will appear when the live feed is connected.' : 'No comments yet. Start the conversation.'}</div>}<form className="comment-form" onSubmit={sendComment}><input value={comment} onChange={e => setComment(e.target.value)} placeholder="Ask a question or leave a comment…"/><button aria-label="Send comment"><Send size={16}/></button></form></div>}
    {notice && <div className="inline-notice">{notice}</div>}
  </article>;
}

function VehicleCard({ vehicle, saved, onSave, onEnquire }: { vehicle: Vehicle; saved: boolean; onSave: () => void; onEnquire: (v: Vehicle) => void }) {
  const img = vehicle.image_url || vehicle.media?.find(m => m.type === 'image')?.url || IMAGE.suv;
  return <article className="vehicle-card">
    <div className="vehicle-photo"><img src={img} alt={vehicle.year + ' ' + vehicle.make + ' ' + vehicle.model} loading="lazy"/><span className="stock-pill"><span/> {vehicle.id.startsWith('demo-') ? 'Featured stock preview' : vehicle.status === 'reserved' ? 'Reserved' : 'Showroom stock'}</span>
      {vehicle.id.startsWith('demo-') && <span className="illustrative-pill">ILLUSTRATIVE PHOTO</span>}<button className={'save-car ' + (saved ? 'saved' : '')} onClick={onSave} aria-label="Save vehicle"><Heart size={18} fill={saved ? 'currentColor' : 'none'}/></button><span className="inspection-pill"><ShieldCheck size={13}/> {vehicle.inspection_score ? vehicle.inspection_score + '-PT CHECK' : 'INSPECTION ON REQUEST'}</span></div>
    <div className="vehicle-details"><div className="vehicle-year">{vehicle.year} · {vehicle.body_type || 'PREMIUM'}</div><h3>{vehicle.make} {vehicle.model}</h3><div className="vehicle-specs"><span><Gauge size={14}/>{compact(vehicle.mileage_km)} km</span><span><Fuel size={14}/>{vehicle.fuel_type}</span><span><Settings size={14}/>{vehicle.transmission}</span></div><div className="vehicle-price-row"><strong>{money(vehicle.price_kes)}</strong><span><CheckCircle2 size={13}/> {vehicle.kra_cleared ? 'KRA cleared' : 'Documents to confirm'}</span></div><button className="btn btn-dark btn-wide" onClick={() => onEnquire(vehicle)}>View details & enquire <ArrowRight size={16}/></button></div>
  </article>;
}

function EnquiryModal({ vehicle, user, onClose, onNeedAuth, onSubmit }: { vehicle: Vehicle; user: Profile | null; onClose: () => void; onNeedAuth: () => void; onSubmit: (data: any) => Promise<void> }) {
  const [name, setName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState('Cash');
  const [message, setMessage] = useState('I would like to arrange a viewing and receive the full inspection dossier.');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!user) { onNeedAuth(); return; }
    setBusy(true); setNotice('');
    try { await onSubmit({ vehicle_id: vehicle.id.startsWith('demo-') ? null : vehicle.id, vehicle_label: vehicle.year + ' ' + vehicle.make + ' ' + vehicle.model, customer_name: name, phone, purchase_method: method, message }); setNotice('Your enquiry has been sent. The showroom team will contact you to confirm the next step.'); }
    catch (err: any) { setNotice(err?.message || 'Could not send enquiry.'); }
    finally { setBusy(false); }
  };
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className="standard-modal"><div className="modal-head"><div><small>VEHICLE ENQUIRY</small><h2>{vehicle.year} {vehicle.make} {vehicle.model}</h2></div><IconButton label="Close" onClick={onClose}><X/></IconButton></div><div className="modal-car-summary"><img src={vehicle.image_url || IMAGE.suv} alt="Vehicle"/><div><strong>{money(vehicle.price_kes)}</strong><p>{compact(vehicle.mileage_km)} km · {vehicle.fuel_type} · {vehicle.transmission}</p><span><ShieldCheck size={13}/> Inspection & documents available on request</span></div></div><form className="form-stack" onSubmit={submit}><label>Your name<input value={name} onChange={e => setName(e.target.value)} required/></label><label>Phone / WhatsApp<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+254…" required/></label><label>Preferred purchase method<select value={method} onChange={e => setMethod(e.target.value)}><option>Cash</option><option>M-Pesa</option><option>Bank transfer</option><option>Hire purchase</option><option>Bank / SACCO financing</option><option>Trade-in + balance</option></select></label><label>Message<textarea rows={3} value={message} onChange={e => setMessage(e.target.value)}/></label><button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Sending…' : 'Send showroom enquiry'} <ArrowRight size={16}/></button></form>{notice && <div className="form-alert success">{notice}</div>}<p className="modal-safety">No vehicle is reserved and no payment is collected by submitting an enquiry. A team member confirms availability and terms with you.</p></section></div>;
}

function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>(DEMO_VEHICLES);
  const [posts, setPosts] = useState<Post[]>(DEMO_POSTS);
  const [liked, setLiked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [make, setMake] = useState('All makes');
  const [feedCategory, setFeedCategory] = useState('For you');
  const [orders, setOrders] = useState<any[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [savedVehicleIds, setSavedVehicleIds] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [showImportForm, setShowImportForm] = useState(false);
  const [showTradeForm, setShowTradeForm] = useState(false);
  const [orderPayment, setOrderPayment] = useState('M-Pesa');
  const [commentsByPost, setCommentsByPost] = useState<Record<string, any[]>>({});
  const isStaff = profile?.role === 'admin' || profile?.role === 'staff';
  useEffect(() => {
    const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener('beforeinstallprompt', capture);
    return () => window.removeEventListener('beforeinstallprompt', capture);
  }, []);
  const installApp = async () => {
    if (!installPrompt) { window.alert('To install Mercpoint, open your browser menu and choose Install app or Add to Home screen. On iPhone, tap Share, then Add to Home Screen.'); return; }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') setInstallPrompt(null);
  };
  const configured = Boolean(db);

  const notify = (value: string) => { setToast(value); window.setTimeout(() => setToast(''), 3600); };
  const loadData = useCallback(async () => {
    if (!db) return;
    const [v, p] = await Promise.all([
      db.from('vehicles').select('*').in('status', ['available', 'reserved']).order('created_at', { ascending: false }),
      db.from('posts').select('id,caption,category,media,created_at,vehicle_id,vehicle_label,profiles!posts_user_id_fkey(full_name,avatar_url),post_likes(count),post_comments(count)').eq('is_public', true).order('created_at', { ascending: false }).limit(40)
    ]);
    if (!v.error && Array.isArray(v.data) && v.data.length) setVehicles(v.data as Vehicle[]);
    if (!p.error && Array.isArray(p.data) && p.data.length) setPosts(p.data.map((row: any) => ({
      id: row.id, caption: row.caption || '', category: row.category || 'Showroom update',
      media: mediaFrom(row), created_at: row.created_at,
      author: row.profiles?.full_name || 'Mercpoint member',
      avatar: row.profiles?.avatar_url, likes: row.post_likes?.[0]?.count || 0,
      comments: row.post_comments?.[0]?.count || 0, vehicle: row.vehicle_label, vehicle_id: row.vehicle_id
    })));
  }, []);

  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data }) => { setSession(data.session); if (data.session) loadProfile(data.session.user.id); });
    const { data: listener } = db.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) window.setTimeout(() => loadProfile(s.user.id), 0); else { setProfile(null); setOrders([]); setImports([]); setSavedVehicleIds([]); setLiked([]); }
    });
    return () => listener.subscription.unsubscribe();
  }, [loadData]);

  const loadProfile = async (id: string) => {
    if (!db) return;
    const { data } = await db.from('profiles').select('id,full_name,avatar_url,role').eq('id', id).maybeSingle();
    setProfile(data || { id, full_name: 'Mercpoint customer', role: 'customer' });
    loadData();
    const [o, im, saved, userLikes] = await Promise.all([
      db.from('orders').select('id,order_number,status,total_kes,created_at,vehicle_label,payment_records(id,method,amount_kes,transaction_reference,status,submitted_at),deliveries(id,delivery_address,delivery_phone,scheduled_at,status,tracking_note)').eq('user_id', id).order('created_at', { ascending: false }),
      db.from('import_requests').select('id,make,model,origin_country,status,created_at').eq('user_id', id).order('created_at', { ascending: false }),
      db.from('saved_vehicles').select('vehicle_id').eq('user_id', id),
      db.from('post_likes').select('post_id').eq('user_id', id)
    ]);
    if (!o.error && o.data) setOrders(o.data);
    if (!im.error && im.data) setImports(im.data);
    if (!saved.error && saved.data) setSavedVehicleIds(saved.data.map((row: any) => row.vehicle_id));
    if (!userLikes.error && userLikes.data) setLiked(userLikes.data.map((row: any) => row.post_id));
  };

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    const handle = () => { setMobileMenu(false); setShowAccountMenu(false); };
    window.addEventListener('resize', handle);
    return () => window.removeEventListener('resize', handle);
  }, []);

  const availableMakes = useMemo(() => ['All makes', ...Array.from(new Set(vehicles.map(v => v.make))).sort()], [vehicles]);
  const filteredVehicles = useMemo(() => vehicles.filter(v => {
    const full = (v.make + ' ' + v.model + ' ' + v.year).toLowerCase();
    return (make === 'All makes' || v.make === make) && (!query || full.includes(query.toLowerCase()));
  }), [vehicles, make, query]);
  const nav = (to: Screen) => { setScreen(to); setMobileMenu(false); setShowAccountMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const createPost = async (caption: string, category: string, files: File[]) => {
    if (!db || !session) throw new Error('Sign in and connect the Mercpoint database before posting.');
    const media: MediaItem[] = [];
    for (const file of files) {
      if (file.size > 120 * 1024 * 1024) throw new Error(file.name + ' is larger than the 120 MB upload limit.');
      const path = session.user.id + '/' + Date.now() + '-' + crypto.randomUUID() + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
      const upload = await db.storage.from('mercpoint-media').upload(path, file, { contentType: file.type, upsert: false });
      if (upload.error) throw upload.error;
      const { data } = db.storage.from('mercpoint-media').getPublicUrl(path);
      media.push({ url: data.publicUrl, type: file.type.startsWith('video/') ? 'video' : 'image', name: file.name });
    }
    const { error } = await db.from('posts').insert({ user_id: session.user.id, caption: caption.trim(), category, media, is_public: true });
    if (error) throw error;
    await loadData();
  };

  const toggleLike = async (post: Post) => {
    if (post.is_demo || post.id.startsWith('demo-')) { notify('This is a sample preview. Likes become active on published showroom posts.'); return; }
    if (!session || !db) { setShowAuth(true); return; }
    const wasLiked = liked.includes(post.id);
    setLiked(old => wasLiked ? old.filter(id => id !== post.id) : [...old, post.id]);
    const result = wasLiked
      ? await db.from('post_likes').delete().eq('post_id', post.id).eq('user_id', session.user.id)
      : await db.from('post_likes').insert({ post_id: post.id, user_id: session.user.id });
    if (result.error) { setLiked(old => wasLiked ? [...old, post.id] : old.filter(id => id !== post.id)); notify(result.error.message); }
  };

  const addComment = async (post: Post, body: string) => {
    if (post.is_demo || post.id.startsWith('demo-')) throw new Error('This is a sample preview. Comments activate on published showroom posts.');
    if (!session || !db) { setShowAuth(true); throw new Error('Sign in to leave a comment.'); }
    const { error } = await db.from('post_comments').insert({ post_id: post.id, user_id: session.user.id, body: body.trim() });
    if (error) throw error;
    setPosts(old => old.map(p => p.id === post.id ? { ...p, comments: (p.comments || 0) + 1 } : p));
  };

  const submitEnquiry = async (data: any) => {
    if (!db || !session) { setShowAuth(true); throw new Error('Sign in and connect the Mercpoint service to send an enquiry.'); }
    const { error } = await db.from('enquiries').insert({
      user_id: session.user.id, vehicle_id: data.vehicle_id,
      vehicle_label: data.vehicle_label, customer_name: data.customer_name,
      phone: data.phone, purchase_method: data.purchase_method, message: data.message, status: 'new'
    });
    if (error) throw error;
  };

  const sendImport = async (data: any) => {
    if (!db || !session) throw new Error('Sign in and connect Mercpoint accounts before submitting an import request.');
    const { error } = await db.from('import_requests').insert({ ...data, user_id: session.user.id, status: 'quote_requested' });
    if (error) throw error;
    notify('Import brief submitted. The sourcing team will review your specification.');
    setShowImportForm(false);
    loadProfile(session.user.id);
  };

  const sendPayment = async (data: any) => {
    if (!db || !session) throw new Error('Sign in and connect the Mercpoint account service first.');
    const { error } = await db.from('payment_records').insert({
      order_id: data.order_id, user_id: session.user.id, method: data.method,
      amount_kes: Number(data.amount_kes), transaction_reference: data.transaction_reference.trim()
    });
    if (error) throw error;
    await loadProfile(session.user.id);
    notify('Payment details submitted for staff verification. Keep your official receipt.');
  };

  const sendTradeIn = async (data: any) => {
    if (!db || !session) throw new Error('Sign in and connect Mercpoint accounts before submitting a trade-in.');
    const { error } = await db.from('trade_ins').insert({ ...data, user_id: session.user.id, status: 'valuation_requested' });
    if (error) throw error;
    notify('Trade-in details submitted. The team will review your valuation request.');
    setShowTradeForm(false);
  };

  const toggleSaved = async (vehicle: Vehicle) => {
    if (vehicle.id.startsWith('demo-')) { notify('This is a sample vehicle preview. Shortlists activate on live showroom stock.'); return; }
    if (!session || !db) { setShowAuth(true); return; }
    const exists = savedVehicleIds.includes(vehicle.id);
    setSavedVehicleIds(old => exists ? old.filter(id => id !== vehicle.id) : [...old, vehicle.id]);
    const result = exists
      ? await db.from('saved_vehicles').delete().eq('user_id', session.user.id).eq('vehicle_id', vehicle.id)
      : await db.from('saved_vehicles').insert({ user_id: session.user.id, vehicle_id: vehicle.id });
    if (result.error) {
      setSavedVehicleIds(old => exists ? [...old, vehicle.id] : old.filter(id => id !== vehicle.id));
      notify(result.error.message);
    }
  };

  const signOut = async () => { if (db) await db.auth.signOut(); setSession(null); setProfile(null); setOrders([]); setImports([]); setSavedVehicleIds([]); setLiked([]); setShowAccountMenu(false); notify('You are signed out.'); };

  const menuItems: { id: Screen; label: string; icon: any }[] = [
    { id: 'home', label: 'Discover', icon: Compass },
    { id: 'live', label: 'Live feed', icon: Play },
    { id: 'sales', label: 'Sales', icon: CarFront },
    { id: 'imports', label: 'Imports', icon: Globe2 },
    { id: 'trade', label: 'Trade-in', icon: ArrowDownRight }
  ];

  return <div className="mercpoint-app">
    <header className="topbar">
      <div className="topbar-inner"><Brand onClick={() => nav('home')}/>
        <nav className="desktop-nav">{menuItems.map(item => <button key={item.id} className={screen === item.id ? 'active' : ''} onClick={() => nav(item.id)}>{item.label}</button>)}</nav>
        <div className="topbar-actions"><button className="install-app-button" onClick={installApp}><Download size={15}/><span>Install app</span></button><button className="header-icon" onClick={() => nav('orders')} aria-label="Orders"><ClipboardList size={19}/></button><button className="header-icon" onClick={() => setShowSaved(v => !v)} aria-label="Saved vehicles"><Heart size={19}/></button>
          {session ? <div className="account-wrap"><button className="account-button" onClick={() => setShowAccountMenu(v => !v)}><span className="avatar avatar-user">{(profile?.full_name || 'M').charAt(0).toUpperCase()}</span><span className="account-name">{profile?.full_name || 'My account'}</span><ChevronDown size={14}/></button>{showAccountMenu && <div className="account-menu"><button onClick={() => nav('account')}><CircleUserRound size={16}/> My account</button><button onClick={() => nav('orders')}><ClipboardList size={16}/> My orders</button><button onClick={() => setShowSaved(true)}><Heart size={16}/> Saved vehicles</button>{isStaff && <button onClick={() => nav('admin')}><LayoutGrid size={16}/> Staff studio</button>}<button onClick={signOut}><LogOut size={16}/> Sign out</button></div>}</div> : <button className="btn btn-primary btn-signin" onClick={() => setShowAuth(true)}>Sign in <ArrowRight size={15}/></button>}
          <button className="mobile-menu-button" onClick={() => setMobileMenu(v => !v)} aria-label="Open navigation">{mobileMenu ? <X/> : <Menu/>}</button>
        </div>
      </div>
      {mobileMenu && <div className="mobile-menu">{menuItems.map(item => <button key={item.id} onClick={() => nav(item.id)}>{<item.icon size={18}/>} {item.label}</button>)}<button onClick={() => nav('orders')}><ClipboardList size={18}/> Orders & deliveries</button><button onClick={() => setShowSaved(true)}><Heart size={18}/> Saved vehicles</button><button onClick={() => session ? nav('account') : setShowAuth(true)}><CircleUserRound size={18}/> Account</button></div>}
    </header>

    <main>
      {screen === 'home' && <HomeScreen vehicles={vehicles} posts={posts} savedVehicleIds={savedVehicleIds} onSave={toggleSaved} onNav={nav} onEnquire={setSelectedVehicle} onSignIn={() => setShowAuth(true)}/>}
      {screen === 'live' && <LiveScreen posts={posts} vehicles={vehicles} user={profile} liked={liked} onPost={createPost} onNeedAuth={() => setShowAuth(true)} onLike={toggleLike} onComment={addComment} onEnquire={v => setSelectedVehicle(v)}/>}
      {screen === 'sales' && <SalesScreen vehicles={filteredVehicles} makes={availableMakes} make={make} setMake={setMake} query={query} setQuery={setQuery} savedVehicleIds={savedVehicleIds} onSave={toggleSaved} onEnquire={setSelectedVehicle} onNav={nav}/>}
      {screen === 'imports' && <ImportsScreen user={profile} imports={imports} onNeedAuth={() => setShowAuth(true)} onSubmit={sendImport} onOpenForm={() => profile ? setShowImportForm(true) : setShowAuth(true)}/>}
      {screen === 'trade' && <TradeScreen user={profile} onOpenForm={() => profile ? setShowTradeForm(true) : setShowAuth(true)} onNav={nav}/>}
      {screen === 'orders' && <OrdersScreen user={profile} orders={orders} onNeedAuth={() => setShowAuth(true)} onNav={nav} onPay={sendPayment}/>}
      {screen === 'account' && <AccountScreen user={profile} orders={orders} imports={imports} savedCount={savedVehicleIds.length} configured={configured} onSignIn={() => setShowAuth(true)} onSignOut={signOut} onNav={nav} onSaved={() => setShowSaved(true)} isStaff={isStaff}/>}
      {screen === 'admin' && <AdminScreen user={profile} vehicles={vehicles} onRefresh={loadData} onToast={notify}/>}
    </main>

    <footer className="site-footer"><div><Brand compact/><span>Premium showroom · sourcing · delivery</span></div><p>Moi Avenue, opposite Equity Bank, Mombasa · <a href="tel:+254729321412">+254 729 321 412</a></p><small>© {new Date().getFullYear()} Mercpoint Motors Ltd. Vehicle availability and terms are confirmed by the showroom team.</small></footer>

    <nav className="mobile-bottom-nav">{menuItems.slice(0, 5).map(item => { const I = item.icon; return <button key={item.id} className={screen === item.id ? 'active' : ''} onClick={() => nav(item.id)}><I size={19}/><span>{item.label}</span></button>; })}</nav>
    {showAuth && <AuthModal onClose={() => setShowAuth(false)} onSuccess={(s, p) => { setSession(s); setProfile(p); loadProfile(s.user.id); notify('Welcome to Mercpoint.'); }}/>}
    {selectedVehicle && <EnquiryModal vehicle={selectedVehicle} user={profile} onClose={() => setSelectedVehicle(null)} onNeedAuth={() => setShowAuth(true)} onSubmit={submitEnquiry}/>}
    {showImportForm && <ImportRequestModal onClose={() => setShowImportForm(false)} onSubmit={sendImport}/>}
    {showTradeForm && <TradeInModal onClose={() => setShowTradeForm(false)} onSubmit={sendTradeIn}/>}
    {showSaved && <SavedPanel onClose={() => setShowSaved(false)} vehicles={vehicles.filter(v => savedVehicleIds.includes(v.id))} onEnquire={v => { setShowSaved(false); setSelectedVehicle(v); }}/>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function HomeScreen({ vehicles, posts, savedVehicleIds, onSave, onNav, onEnquire, onSignIn }: { vehicles: Vehicle[]; posts: Post[]; savedVehicleIds: string[]; onSave: (v: Vehicle) => void; onNav: (s: Screen) => void; onEnquire: (v: Vehicle) => void; onSignIn: () => void }) {
  return <div className="page-shell home-screen">
    <section className="hero-showroom">
      <div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> THE MOMBASA SHOWROOM · ONLINE</div><h1>Find the car.<br/><em>Feel the drive.</em></h1><p>Real showroom stock, real inspection reports and a team that helps you get the keys — without the guesswork.</p><div className="hero-buttons"><button className="btn btn-light" onClick={() => onNav('sales')}>Explore showroom <ArrowRight size={16}/></button><button className="btn btn-glass" onClick={() => onNav('live')}><Play size={15}/> Watch the showroom</button></div><div className="trust-row"><span><ShieldCheck size={15}/> 150-point inspected</span><span><FileCheck2 size={15}/> KRA cleared</span><span><KeyRound size={15}/> Logbook ready</span></div></div>
      <div className="hero-visual"><img src={IMAGE.mazda} alt="Premium car in the showroom" /><div className="hero-stamp"><strong>150</strong><span>POINT<br/>INSPECTION</span></div><div className="hero-caption"><small>THE MERCPOINT STANDARD</small><b>Confidence, before the keys.</b></div></div>
    </section>

    <section className="proof-strip"><div><strong>14+</strong><span>Years sourcing in Kenya</span></div><div><strong>400+</strong><span>Vehicles delivered</span></div><div><strong>150-pt</strong><span>Inspection on every unit</span></div><div><strong>Trade-ins</strong><span>Valuation requests available</span></div></section>

    <div className="section-heading"><div><small>THE SHOWROOM</small><h2>Fresh from the yard.</h2><p>Browse the cars currently featured by Mercpoint.</p></div><button className="text-action" onClick={() => onNav('sales')}>View all stock <ArrowRight size={16}/></button></div>
    <div className="vehicle-grid home-vehicle-grid">{vehicles.slice(0, 3).map(v => <VehicleCard key={v.id} vehicle={v} saved={savedVehicleIds.includes(v.id)} onSave={() => onSave(v)} onEnquire={onEnquire}/>) }</div>

    <section className="social-promo"><div><small>THE MERCPOINT FEED</small><h2>See it move.<br/>Know what you’re buying.</h2><p>Walkarounds, new arrivals, feature tours, handovers and real showroom updates — all in one place.</p><button className="btn btn-primary" onClick={() => onNav('live')}>Enter the live feed <ArrowRight size={16}/></button></div><div className="promo-mosaic"><img src={IMAGE.suv} alt="Showroom vehicle"/><img src={IMAGE.interior} alt="Vehicle interior"/><span><Play size={17}/> Walkarounds & handovers</span></div></section>

    <section className="service-grid"><button onClick={() => onNav('imports')}><span className="service-icon"><Globe2/></span><small>SOURCING</small><strong>Find your next import.</strong><p>Tell us the exact model, spec and budget. We’ll come back with a sourcing brief.</p><span className="service-link">Request a vehicle <ArrowRight size={14}/></span></button><button onClick={() => onNav('trade')}><span className="service-icon"><ArrowDownRight/></span><small>TRADE-IN</small><strong>Your current car has value.</strong><p>Share its details and photos for a written valuation review.</p><span className="service-link">Get a valuation <ArrowRight size={14}/></span></button><button onClick={() => onNav('orders')}><span className="service-icon"><Truck/></span><small>AFTER THE SALE</small><strong>From order to handover.</strong><p>Track order steps, payment records and your delivery appointment.</p><span className="service-link">Track my order <ArrowRight size={14}/></span></button></section>

    <section className="home-feed-preview"><div className="section-heading"><div><small>SHOWROOM STORIES</small><h2>What’s happening.</h2></div><button className="text-action" onClick={() => onNav('live')}>Open live feed <ArrowRight size={16}/></button></div><div className="preview-posts">{posts.slice(0, 2).map(p => <button className="preview-post" key={p.id} onClick={() => onNav('live')}><img src={p.media[0]?.url || IMAGE.road} alt="Showroom post"/><div><small>{p.category}</small><strong>{p.vehicle || 'From Mercpoint Motors'}</strong><span>{p.caption.slice(0, 110)}…</span></div></button>)}</div></section>
    <section className="closing-cta"><div><small>COME SEE IT FOR YOURSELF</small><h2>Your next car is closer than you think.</h2><p>Visit Moi Avenue, opposite Equity Bank, Mombasa. Monday–Saturday, 8:00–18:00.</p></div><div><a className="btn btn-light" href="https://wa.me/254729321412?text=Hello%20Mercpoint%2C%20I%27d%20like%20to%20visit%20the%20showroom" target="_blank" rel="noreferrer"><MessageCircle size={16}/> WhatsApp the team</a><a className="btn btn-glass" href="tel:+254729321412"><Phone size={16}/> Call sales</a></div></section>
  </div>;
}

function LiveScreen({ posts, vehicles, user, liked, onPost, onNeedAuth, onLike, onComment, onEnquire }: { posts: Post[]; vehicles: Vehicle[]; user: Profile | null; liked: string[]; onPost: (c: string, cat: string, files: File[]) => Promise<void>; onNeedAuth: () => void; onLike: (p: Post) => void; onComment: (p: Post, c: string) => Promise<void>; onEnquire: (v: Vehicle) => void }) {
  const categories = ['For you', 'New arrivals', 'Walkarounds', 'Sold & delivered', 'Offers'];
  const [active, setActive] = useState('For you');
  const visiblePosts = posts.filter(p => active === 'For you' || feedCategoryMatch(p.category, active));
  return <div className="page-shell live-screen"><div className="live-title-row"><div><small>THE SHOWROOM, IN REAL TIME</small><h1>Live from Mercpoint.</h1><p>Vehicle reveals, buyer questions, walkarounds and delivery moments.</p></div><span className="live-now"><span/> LIVE SHOWROOM</span></div><div className="feed-layout"><div className="feed-main"><PostComposer user={user} onPost={onPost} onNeedAuth={onNeedAuth}/><div className="feed-tabs">{categories.map(c => <button key={c} className={active === c ? 'active' : ''} onClick={() => setActive(c)}>{c}</button>)}</div>{visiblePosts.length ? visiblePosts.map(p => <FeedCard key={p.id} post={p} liked={liked.includes(p.id)} onLike={() => onLike(p)} onComment={c => onComment(p, c)} onEnquire={() => { const linked = p.vehicle_id ? vehicles.find(v => v.id === p.vehicle_id) : null; const match = linked || vehicles.find(v => { const label = (p.vehicle || '').toLowerCase(); return label.includes(v.make.toLowerCase()) && label.includes(v.model.toLowerCase().split(' ')[0]); }); if (match) onEnquire(match); }}/>) : <div className="empty-state"><Camera size={30}/><strong>The next showroom story is coming.</strong><p>New arrivals, videos and customer handovers will appear here.</p></div>}</div><aside className="feed-side"><div className="side-card side-live"><div className="side-live-head"><span className="live-dot"/> SHOWROOM DESK</div><h3>Talk to the team.</h3><p>Questions about a car, viewing or payment terms? Reach a real Mercpoint sales representative.</p><a href="https://wa.me/254729321412" target="_blank" rel="noreferrer" className="btn btn-dark btn-wide"><MessageCircle size={15}/> WhatsApp sales</a><a href="tel:+254729321412" className="side-phone"><Phone size={14}/> +254 729 321 412</a></div><div className="side-card"><small>BUY WITH CLARITY</small><h3>Before you decide.</h3><ul><li><ShieldCheck/> Ask for the inspection dossier.</li><li><FileCheck2/> Confirm logbook and clearance.</li><li><CalendarDays/> Book an in-person viewing.</li></ul><a href="https://mercpoint.com/stock" target="_blank" rel="noreferrer">See current website stock <ArrowRight size={13}/></a></div><div className="side-card side-offer"><small>READY TO UPGRADE?</small><h3>Get a trade-in valuation.</h3><p>Put your current vehicle towards the next one.</p><a href="#trade" onClick={e => { e.preventDefault(); window.dispatchEvent(new CustomEvent('mercpoint:navigate', { detail: 'trade' })); }}>Start here <ArrowRight size={13}/></a></div></aside></div></div>;
}

function feedCategoryMatch(category: string, selected: string) {
  if (selected === 'For you') return true;
  const s = selected.toLowerCase();
  const c = (category || '').toLowerCase();
  if (s === 'new arrivals') return c.includes('new') || c.includes('arrival');
  if (s === 'walkarounds') return c.includes('walkaround') || c.includes('showroom');
  if (s === 'sold & delivered') return c.includes('sold') || c.includes('deliver');
  return c.includes('offer') || c.includes('promo');
}

function SalesScreen({ vehicles, makes, make, setMake, query, setQuery, savedVehicleIds, onSave, onEnquire, onNav }: { vehicles: Vehicle[]; makes: string[]; make: string; setMake: (s: string) => void; query: string; setQuery: (s: string) => void; savedVehicleIds: string[]; onSave: (v: Vehicle) => void; onEnquire: (v: Vehicle) => void; onNav: (s: Screen) => void }) {
  return <div className="page-shell sales-screen"><div className="page-title-row"><div><small>THE PHYSICAL SHOWROOM</small><h1>Find your next drive.</h1><p>Browse featured showroom vehicles. Availability and final terms are confirmed by the team.</p></div><div className="stock-count"><strong>{vehicles.length.toString().padStart(2, '0')}</strong><span>FEATURED UNITS</span></div></div><div className="sales-filters"><label className="search-field"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search make, model or year…"/></label><label className="filter-select"><SlidersHorizontal size={16}/><select value={make} onChange={e => setMake(e.target.value)}>{makes.map(m => <option key={m}>{m}</option>)}</select></label><button className="filter-clear" onClick={() => { setQuery(''); setMake('All makes'); }}>Reset</button></div><div className="vehicle-grid">{vehicles.map(v => <VehicleCard key={v.id} vehicle={v} saved={savedVehicleIds.includes(v.id)} onSave={() => onSave(v)} onEnquire={onEnquire}/>) }</div>{vehicles.length === 0 && <div className="empty-state"><CarFront size={30}/><strong>No matching vehicles.</strong><p>Try another search or ask the team to source the exact specification.</p><button className="btn btn-primary" onClick={() => onNav('imports')}>Request a vehicle <ArrowRight size={15}/></button></div>}<div className="stock-note"><ShieldCheck size={18}/><p><strong>Check before you commit.</strong> The website lists the showroom’s featured stock. Ask sales to confirm the vehicle is still available and request its inspection report before paying a deposit.</p></div></div>;
}

function ImportsScreen({ user, imports, onNeedAuth, onSubmit, onOpenForm }: { user: Profile | null; imports: any[]; onNeedAuth: () => void; onSubmit: (d: any) => Promise<void>; onOpenForm: () => void }) {
  return <div className="page-shell service-screen"><div className="service-hero import-hero"><div><small>SOURCING DESK</small><h1>Have a specific car in mind?</h1><p>Tell us the vehicle, trim, budget and preferred origin. The sourcing team can review your brief and return with availability, landed-cost assumptions and next steps.</p><button className="btn btn-light" onClick={onOpenForm}>Create an import brief <ArrowRight size={16}/></button></div><div className="import-globe"><Globe2 size={110}/><span>JAPAN</span><span>UK</span><span>UAE</span><span>GERMANY</span></div></div><div className="process-grid">{[['01','Your specification','Tell us make, model, year range and options.'],['02','Sourcing review','The team checks suitable vehicles and shares a written quote.'],['03','Documents & costs','Review inspection, shipping, duty and local charges before proceeding.'],['04','Arrival & handover','Track milestones and confirm the handover process.']].map(x => <div key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong><p>{x[2]}</p></div>)}</div>{user && imports.length > 0 && <div className="section-block"><div className="section-heading"><div><small>YOUR REQUESTS</small><h2>Import enquiries.</h2></div></div><div className="request-list">{imports.map((im: any) => <div key={im.id}><span className="request-icon"><Globe2/></span><div><strong>{im.year_from || 'Any year'} {im.make} {im.model}</strong><small>{im.origin_country} · {im.status?.replaceAll('_', ' ')}</small></div><time>{timeAgo(im.created_at)}</time></div>)}</div></div>}<div className="notice-band"><ShieldCheck/><p>Import requests are quotations, not confirmed orders. No money is collected through this form. Review a written quotation and payment instructions from Mercpoint before proceeding.</p></div></div>;
}

function TradeScreen({ user, onOpenForm, onNav }: { user: Profile | null; onOpenForm: () => void; onNav: (s: Screen) => void }) {
  return <div className="page-shell service-screen"><div className="service-hero trade-hero"><div><small>TRADE-IN DESK</small><h1>Make your current car part of the next one.</h1><p>Share a few details and photos. Mercpoint reviews the vehicle and follows up with a written valuation offer. The final offer is confirmed after inspection.</p><button className="btn btn-light" onClick={onOpenForm}>Request my valuation <ArrowRight size={16}/></button></div><div className="trade-visual"><img src={IMAGE.road} alt="Car ready for trade-in valuation"/><div><ArrowDownRight size={22}/><strong>YOUR CAR<br/>→ NEXT CAR</strong></div></div></div><div className="trade-steps"><div><CheckCircle2/><strong>Describe the car</strong><p>Make, model, year, mileage and condition.</p></div><div><Camera/><strong>Add real photos</strong><p>Exterior, interior, dashboard and any visible damage.</p></div><div><FileText/><strong>Receive a review</strong><p>The team follows up with a written indicative offer.</p></div></div><div className="trade-bottom"><div><small>ALREADY FOUND YOUR NEXT VEHICLE?</small><h2>Bring the trade-in into your purchase enquiry.</h2><p>Our sales team can review both vehicles together.</p></div><button className="btn btn-primary" onClick={() => onNav('sales')}>Browse current stock <ArrowRight size={16}/></button></div></div>;
}

function OrdersScreen({ user, orders, onNeedAuth, onNav, onPay }: { user: Profile | null; orders: any[]; onNeedAuth: () => void; onNav: (s: Screen) => void; onPay: (d: any) => Promise<void> }) {
  const [paymentOrder, setPaymentOrder] = useState<any>(null);
  const [method, setMethod] = useState('M-Pesa');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!user) return <div className="page-shell centered-page"><div className="empty-state"><ClipboardList size={34}/><h2>Your order desk.</h2><p>Sign in to follow enquiries, confirmed orders, payments and delivery milestones.</p><button className="btn btn-primary" onClick={onNeedAuth}>Sign in <ArrowRight size={16}/></button></div></div>;
  const submitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentOrder) return;
    setBusy(true); setMessage('');
    try {
      await onPay({ order_id: paymentOrder.id, method, amount_kes: amount, transaction_reference: reference });
      setPaymentOrder(null); setAmount(''); setReference(''); setMessage('Payment details submitted. Staff will verify them against the official receipt.');
    } catch (err: any) { setMessage(err?.message || 'Could not submit payment details.'); }
    finally { setBusy(false); }
  };
  return <div className="page-shell orders-screen"><div className="page-title-row"><div><small>YOUR MERCPOINT JOURNEY</small><h1>Orders & deliveries.</h1><p>Track confirmed purchase steps, submitted payment records and handover updates.</p></div><span className="secure-label"><ShieldCheck size={15}/> Secure account</span></div>
    {message && <div className="form-alert success">{message}</div>}
    {orders.length ? <div className="order-list">{orders.map(o => <article key={o.id} className="order-card"><div className="order-card-top"><span>ORDER {o.order_number || o.id.slice(0, 8).toUpperCase()}</span><em className={'status status-' + o.status}>{String(o.status).replaceAll('_', ' ')}</em></div><h3>{o.vehicle_label || 'Vehicle purchase'}</h3><div className="order-meta"><span><CalendarDays size={14}/>{new Date(o.created_at).toLocaleDateString('en-KE')}</span><strong>{money(o.total_kes)}</strong></div><div className="order-steps"><span className="done"><CheckCircle2/> Enquiry</span><span className={['deposit_pending','deposit_received','balance_pending','paid','documents','ready_for_handover','delivered'].includes(o.status) ? 'done' : ''}><Wallet/> Payment</span><span className={['documents','ready_for_handover','delivered'].includes(o.status) ? 'done' : ''}><FileCheck2/> Documents</span><span className={o.status === 'delivered' ? 'done' : ''}><Truck/> Delivery</span></div>
      {(o.payment_records || []).length > 0 && <div className="order-payments"><strong>Submitted payment records</strong>{o.payment_records.map((p: any) => <div key={p.id}><span>{p.method} · {money(p.amount_kes)}</span><em className={'status status-' + p.status}>{p.status}</em>{p.transaction_reference && <small>Ref: {p.transaction_reference}</small>}</div>)}</div>}
      {(o.deliveries || []).length > 0 && <div className="order-deliveries"><strong>Delivery / handover</strong>{o.deliveries.map((d: any) => <div key={d.id}><span>{d.delivery_address}</span><em className={'status status-' + d.status}>{String(d.status).replaceAll('_',' ')}</em><small>{d.scheduled_at ? new Date(d.scheduled_at).toLocaleString('en-KE') : 'Awaiting scheduling'}{d.tracking_note ? ' · ' + d.tracking_note : ''}</small></div>)}</div>}
      {!['cancelled','delivered'].includes(o.status) && <button className="btn btn-outline btn-wide payment-open" onClick={() => { setPaymentOrder(o); setMessage(''); }}>Submit payment details <Wallet size={15}/></button>}
    </article>)}</div> : <div className="empty-state"><PackageCheck size={34}/><h2>No confirmed orders yet.</h2><p>When an enquiry becomes a confirmed purchase order, its milestones will appear here.</p><button className="btn btn-primary" onClick={() => onNav('sales')}>Explore showroom <ArrowRight size={16}/></button></div>}
    {paymentOrder && <div className="payment-entry"><div className="modal-head"><div><small>PAYMENT RECORD</small><h2>{paymentOrder.order_number || 'Order payment'}</h2></div><button className="icon-btn" onClick={() => setPaymentOrder(null)} aria-label="Close payment form"><X/></button></div><p className="modal-safety">Submit details from your official payment receipt. This does not mark the payment as received; Mercpoint staff must verify it.</p><form className="form-stack" onSubmit={submitPayment}><label>Payment method<select value={method} onChange={e => setMethod(e.target.value)}><option>M-Pesa</option><option>Bank transfer</option><option>Cash</option><option>Hire purchase</option><option>Bank finance</option><option>SACCO finance</option><option>Trade-in</option></select></label><label>Amount paid (KES)<input type="number" min="1" step="1" value={amount} onChange={e => setAmount(e.target.value)} required/></label><label>Receipt / transaction reference<input value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. M-Pesa receipt code" required/></label><button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Submitting…' : 'Submit for verification'} <ArrowRight size={16}/></button></form></div>}
    <div className="payment-panel"><div><small>PAYMENT METHODS</small><h3>Choose a clear route.</h3><p>Cash, M-Pesa, bank transfer, hire purchase and bank/SACCO financing are recorded against a confirmed order.</p></div><div className="payment-methods"><span><Wallet/> M-Pesa</span><span><Settings/> Bank</span><span><FileCheck2/> Hire purchase</span><span><ArrowDownRight/> SACCO</span></div></div></div>;
}

function AccountScreen({ user, orders, imports, savedCount, configured, onSignIn, onSignOut, onNav, onSaved, isStaff }: { user: Profile | null; orders: any[]; imports: any[]; savedCount: number; configured: boolean; onSignIn: () => void; onSignOut: () => void; onNav: (s: Screen) => void; onSaved: () => void; isStaff: boolean }) {
  if (!user) return <div className="page-shell centered-page"><div className="account-welcome"><div className="avatar avatar-large"><CircleUserRound/></div><small>YOUR MERCPOINT ACCOUNT</small><h1>Everything about your next car.</h1><p>Sign in to save vehicles, follow enquiries, track orders and get delivery updates.</p><button className="btn btn-primary" onClick={onSignIn}>Sign in / Create account <ArrowRight size={16}/></button></div></div>;
  return <div className="page-shell account-screen"><div className="account-header"><div className="avatar avatar-large">{(user.full_name || 'M').charAt(0).toUpperCase()}</div><div><small>ACCOUNT OVERVIEW</small><h1>{user.full_name || 'Mercpoint customer'}</h1><p>{user.role || 'customer'} account · {configured ? 'Secure account connected' : 'Preview mode'}</p></div><button className="btn btn-outline" onClick={onSignOut}><LogOut size={15}/> Sign out</button></div><div className="account-stat-grid"><div><strong>{orders.length}</strong><span>Orders</span></div><div><strong>{imports.length}</strong><span>Import requests</span></div><div><strong>{savedCount}</strong><span>Saved vehicles</span></div></div><div className="account-action-grid"><button onClick={() => onNav('orders')}><ClipboardList/><strong>Orders & deliveries</strong><span>Follow each confirmed step.</span></button><button onClick={() => onNav('imports')}><Globe2/><strong>Import requests</strong><span>Review sourcing enquiries.</span></button><button onClick={() => onNav('trade')}><ArrowDownRight/><strong>Trade-in valuation</strong><span>Upgrade with your current car.</span></button><button onClick={onSaved}><Heart/><strong>Saved vehicles</strong><span>Open your personal shortlist.</span></button>{isStaff && <button onClick={() => onNav('admin')}><LayoutGrid/><strong>Staff studio</strong><span>Manage stock and feed.</span></button>}</div></div>;
}

function AdminScreen({ user, vehicles, onRefresh, onToast }: { user: Profile | null; vehicles: Vehicle[]; onRefresh: () => void; onToast: (s: string) => void }) {
  const emptyVehicleForm = { make: '', model: '', year: '2020', mileage_km: '', fuel_type: 'Petrol', transmission: 'Automatic', engine_cc: '', price_kes: '', image_url: '', description: '', inspection_score: '', kra_cleared: false, logbook_ready: false };
  const [form, setForm] = useState(emptyVehicleForm);
  const [busy, setBusy] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [leadPrices, setLeadPrices] = useState<Record<string,string>>({});
  const [payments, setPayments] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [importQueue, setImportQueue] = useState<any[]>([]);
  const [tradeQueue, setTradeQueue] = useState<any[]>([]);
  const [deliveryForms, setDeliveryForms] = useState<Record<string, { address: string; phone: string; date: string }>>({});
  const [savingId, setSavingId] = useState('');

  const loadOperations = useCallback(async () => {
    if (!db || !user || !['admin','staff'].includes(user.role || '')) return;
    const [leadRows, paymentRows, orderRows, importRows, tradeRows] = await Promise.all([
      db.from('enquiries').select('id,user_id,vehicle_id,vehicle_label,customer_name,phone,purchase_method,message,status,created_at').order('created_at', { ascending: false }).limit(50),
      db.from('payment_records').select('id,order_id,user_id,method,amount_kes,transaction_reference,status,submitted_at,orders(order_number,vehicle_label)').eq('status','submitted').order('submitted_at', { ascending: false }).limit(50),
      db.from('orders').select('id,order_number,user_id,vehicle_id,vehicle_label,status,total_kes,created_at,payment_records(id,status,amount_kes),deliveries(id,status,scheduled_at,delivery_address,delivery_phone)').not('status','eq','delivered').order('created_at', { ascending: false }).limit(50),
      db.from('import_requests').select('id,user_id,make,model,year_from,year_to,origin_country,status,created_at').order('created_at', { ascending: false }).limit(50),
      db.from('trade_ins').select('id,user_id,make,model,year,mileage_km,phone,condition,status,created_at').order('created_at', { ascending: false }).limit(50)
    ]);
    if (!leadRows.error && leadRows.data) setLeads(leadRows.data);
    if (!paymentRows.error && paymentRows.data) setPayments(paymentRows.data);
    if (!orderRows.error && orderRows.data) setOrders(orderRows.data);
    if (importRows && !importRows.error && importRows.data) setImportQueue(importRows.data);
    if (tradeRows && !tradeRows.error && tradeRows.data) setTradeQueue(tradeRows.data);
    if (leadRows.error || paymentRows.error || orderRows.error) console.warn('Mercpoint staff queue load issue', leadRows.error || paymentRows.error || orderRows.error);
  }, [user?.id, user?.role]);

  useEffect(() => { loadOperations(); }, [loadOperations]);

  if (!user || !['admin', 'staff'].includes(user.role || '')) return <div className="page-shell centered-page"><div className="empty-state"><ShieldCheck size={32}/><h2>Staff access only.</h2><p>This workspace is restricted to authorised Mercpoint staff accounts.</p></div></div>;
  const createVehicle = async (e: FormEvent) => {
    e.preventDefault(); if (!db) return;
    setBusy(true);
    const { error } = await db.from('vehicles').insert({ ...form, year: Number(form.year), mileage_km: Number(form.mileage_km), engine_cc: Number(form.engine_cc), price_kes: form.price_kes ? Number(form.price_kes) : null, price_on_request: !form.price_kes, status: 'available', inspection_score: form.inspection_score ? Number(form.inspection_score) : null, kra_cleared: form.kra_cleared, logbook_ready: form.logbook_ready, created_by: user.id });
    setBusy(false);
    if (error) onToast(error.message); else { onToast('Vehicle published to showroom stock.'); setForm(emptyVehicleForm); onRefresh(); }
  };
  const markReserved = async (v: Vehicle) => {
    if (!db) return;
    const { error } = await db.from('vehicles').update({ status: 'reserved' }).eq('id', v.id);
    if (error) onToast(error.message); else { onToast('Vehicle marked as reserved.'); onRefresh(); }
  };
  const markAvailable = async (v: Vehicle) => {
    if (!db) return;
    const { error } = await db.from('vehicles').update({ status: 'available' }).eq('id', v.id);
    if (error) onToast(error.message); else { onToast('Vehicle returned to available stock.'); onRefresh(); }
  };
  const convertLead = async (lead: any) => {
    if (!db) return;
    const agreedPrice = Number(leadPrices[lead.id] || 0);
    if (!Number.isFinite(agreedPrice) || agreedPrice <= 0) {
      onToast('Enter the agreed sale price in KES before creating the order.');
      return;
    }
    setSavingId(lead.id);
    const create = await db.from('orders').insert({
      user_id: lead.user_id, enquiry_id: lead.id, vehicle_id: lead.vehicle_id,
      vehicle_label: lead.vehicle_label || 'Vehicle purchase enquiry',
      payment_method: lead.purchase_method,
      total_kes: agreedPrice,
      status: 'pending_agreement'
    });
    if (create.error) onToast(create.error.message);
    else {
      if (lead.vehicle_id) {
        const stock = await db.from('vehicles').update({ status: 'reserved' }).eq('id', lead.vehicle_id).eq('status', 'available');
        if (stock.error) onToast('Order created, but vehicle reservation needs a manual stock check: ' + stock.error.message);
      }
      const update = await db.from('enquiries').update({ status: 'converted' }).eq('id', lead.id);
      if (update.error) onToast('Order created, but lead status was not updated: ' + update.error.message);
      else onToast('Enquiry converted into a tracked order.');
    }
    setSavingId(''); await loadOperations();
  };
  const updateLeadStatus = async (lead: any, status: string) => {
    if (!db) return;
    const { error } = await db.from('enquiries').update({ status }).eq('id', lead.id);
    if (error) onToast(error.message); else { onToast('Enquiry status updated.'); loadOperations(); }
  };
  const verifyPayment = async (payment: any, status: 'verified' | 'rejected') => {
    if (!db) return;
    setSavingId(payment.id);
    const { error } = await db.from('payment_records').update({
      status, verified_by: user.id, verified_at: new Date().toISOString()
    }).eq('id', payment.id);
    if (error) onToast(error.message); else onToast(status === 'verified' ? 'Payment verified by staff.' : 'Payment marked as rejected.');
    setSavingId(''); loadOperations();
  };
  const updateOrderStatus = async (order: any, status: string) => {
    if (!db) return;
    if (['paid','documents','ready_for_handover','delivered'].includes(status)) {
      const verifiedRows = (order.payment_records || []).filter((p: any) => p.status === 'verified');
      const verifiedTotal = verifiedRows.reduce((sum: number, p: any) => sum + Number(p.amount_kes || 0), 0);
      if (!verifiedRows.length || (order.total_kes && verifiedTotal < Number(order.total_kes))) {
        onToast(order.total_kes
          ? 'Verify customer payment records covering the full agreed order value before advancing this order.'
          : 'Verify an official customer payment record before advancing this order.');
        return;
      }
    }
    setSavingId(order.id);
    const { error } = await db.from('orders').update({ status }).eq('id', order.id);
    if (error) onToast(error.message);
    else {
      if (status === 'cancelled' && order.vehicle_id) {
        const stock = await db.from('vehicles').update({ status: 'available' }).eq('id', order.vehicle_id).eq('status', 'reserved');
        if (stock.error) onToast('Order cancelled, but stock needs a manual availability check: ' + stock.error.message);
      }
      if (status === 'delivered' && order.vehicle_id) {
        const stock = await db.from('vehicles').update({ status: 'sold' }).eq('id', order.vehicle_id);
        if (stock.error) onToast('Order marked delivered, but vehicle stock was not updated: ' + stock.error.message);
      }
      onToast('Order status updated.');
      onRefresh();
    }
    setSavingId(''); await loadOperations();
  };
  const updateDeliveryStatus = async (delivery: any, status: string, order: any) => {
    if (!db) return;
    if (status === 'handed_over') {
      const verifiedRows = (order.payment_records || []).filter((p: any) => p.status === 'verified');
      const verifiedTotal = verifiedRows.reduce((sum: number, p: any) => sum + Number(p.amount_kes || 0), 0);
      if (!verifiedRows.length || (order.total_kes && verifiedTotal < Number(order.total_kes))) {
        onToast('Verify the full agreed payment before confirming vehicle handover.');
        return;
      }
    }
    setSavingId(delivery.id);
    const { error } = await db.from('deliveries').update({
      status, handover_confirmed_at: status === 'handed_over' ? new Date().toISOString() : null
    }).eq('id', delivery.id);
    if (error) onToast(error.message);
    else {
      if (status === 'handed_over') {
        await db.from('orders').update({ status: 'delivered' }).eq('id', order.id);
        if (order.vehicle_id) await db.from('vehicles').update({ status: 'sold' }).eq('id', order.vehicle_id);
      }
      onToast('Delivery milestone updated.');
    }
    setSavingId(''); await loadOperations(); onRefresh();
  };
  const updateImportStatus = async (item: any, status: string) => {
    if (!db) return;
    const { error } = await db.from('import_requests').update({ status }).eq('id', item.id);
    if (error) onToast(error.message); else { onToast('Import sourcing status updated.'); loadOperations(); }
  };
  const updateTradeStatus = async (item: any, status: string) => {
    if (!db) return;
    const { error } = await db.from('trade_ins').update({ status }).eq('id', item.id);
    if (error) onToast(error.message); else { onToast('Trade-in valuation status updated.'); loadOperations(); }
  };
  const scheduleDelivery = async (order: any) => {
    if (!db) return;
    const details = deliveryForms[order.id];
    if (!details?.address.trim()) { onToast('Enter a delivery address first.'); return; }
    setSavingId(order.id);
    const { error } = await db.from('deliveries').insert({
      order_id: order.id, user_id: order.user_id, delivery_address: details.address.trim(),
      delivery_phone: details.phone.trim() || null,
      scheduled_at: details.date ? new Date(details.date).toISOString() : null,
      status: details.date ? 'scheduled' : 'awaiting_schedule'
    });
    if (error) onToast(error.message);
    else { onToast('Delivery record created.'); setDeliveryForms(old => ({ ...old, [order.id]: { address: '', phone: '', date: '' } })); }
    setSavingId(''); await loadOperations();
  };
  return <div className="page-shell admin-screen"><div className="page-title-row"><div><small>STAFF WORKSPACE</small><h1>Showroom studio.</h1><p>Publish inventory, manage sales enquiries, verify payment records and arrange handovers.</p></div><span className="staff-tag"><ShieldCheck size={15}/> AUTHORISED STAFF</span></div>
    <div className="ops-summary"><div><strong>{leads.filter(x => x.status !== 'converted' && x.status !== 'closed').length}</strong><span>Open enquiries</span></div><div><strong>{payments.length}</strong><span>Payments to verify</span></div><div><strong>{orders.length}</strong><span>Orders in progress</span></div><button className="btn btn-outline" onClick={() => { loadOperations(); onRefresh(); }}><Clock3 size={14}/> Refresh queues</button></div>
    <div className="admin-grid"><section className="admin-panel"><small>ADD A VEHICLE</small><h2>Publish showroom stock.</h2><form className="form-stack" onSubmit={createVehicle}><div className="form-two"><label>Make<input value={form.make} onChange={e => setForm({...form,make:e.target.value})} required/></label><label>Model / trim<input value={form.model} onChange={e => setForm({...form,model:e.target.value})} required/></label></div><div className="form-three"><label>Year<input type="number" value={form.year} onChange={e => setForm({...form,year:e.target.value})} required/></label><label>Mileage km<input type="number" value={form.mileage_km} onChange={e => setForm({...form,mileage_km:e.target.value})} required/></label><label>Engine cc<input type="number" value={form.engine_cc} onChange={e => setForm({...form,engine_cc:e.target.value})} required/></label></div><div className="form-two"><label>Fuel<select value={form.fuel_type} onChange={e => setForm({...form,fuel_type:e.target.value})}><option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></select></label><label>Transmission<select value={form.transmission} onChange={e => setForm({...form,transmission:e.target.value})}><option>Automatic</option><option>Manual</option><option>CVT</option></select></label></div><label>Price in KES (leave blank for price on enquiry)<input type="number" value={form.price_kes} onChange={e => setForm({...form,price_kes:e.target.value})}/></label><label>Image URL<input value={form.image_url} onChange={e => setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label><label>Inspection score (leave blank until checked)<input type="number" min="0" max="200" value={form.inspection_score} onChange={e => setForm({...form,inspection_score:e.target.value})} placeholder="e.g. 150"/></label><div className="admin-checks"><label><input type="checkbox" checked={form.kra_cleared} onChange={e => setForm({...form,kra_cleared:e.target.checked})}/> KRA clearance verified</label><label><input type="checkbox" checked={form.logbook_ready} onChange={e => setForm({...form,logbook_ready:e.target.checked})}/> Logbook in hand / verified</label></div><label>Vehicle description<textarea rows={3} value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label><button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Publishing…' : 'Publish vehicle'} <Plus size={15}/></button></form></section>
      <section className="admin-panel"><small>LIVE STOCK CONTROL</small><h2>Current units.</h2><div className="admin-stock-list">{vehicles.map(v => <div key={v.id}><img src={v.image_url || IMAGE.suv} alt=""/><div><strong>{v.year} {v.make} {v.model}</strong><small>{v.status || 'available'} · {compact(v.mileage_km)} km</small></div>{v.status === 'reserved' ? <button onClick={() => markAvailable(v)}>Available</button> : <button onClick={() => markReserved(v)}>Reserve</button>}</div>)}</div></section>
    </div>
    <section className="admin-queue"><div className="admin-queue-title"><div><small>SALES PIPELINE</small><h2>Customer enquiries</h2></div><span>{leads.length} records</span></div>{leads.length ? leads.map(lead => <article className="admin-queue-row" key={lead.id}><div className="queue-main"><strong>{lead.vehicle_label || 'Vehicle enquiry'}</strong><span>{lead.customer_name} · {lead.phone}</span><small>{lead.purchase_method} · {timeAgo(lead.created_at)} · {lead.message || 'No message'}</small></div><span className={'status status-' + lead.status}>{String(lead.status).replaceAll('_',' ')}</span><div className="queue-actions">{lead.status === 'new' && <button onClick={() => updateLeadStatus(lead,'contacted')}>Mark contacted</button>}{lead.status !== 'converted' && lead.status !== 'closed' && <><input className="lead-price-input" aria-label="Agreed order price in Kenyan shillings" type="number" min="1" placeholder="Agreed price KES" value={leadPrices[lead.id] || ''} onChange={e => setLeadPrices(old => ({...old,[lead.id]:e.target.value}))}/><button className="primary-mini" disabled={savingId === lead.id} onClick={() => convertLead(lead)}>{savingId === lead.id ? 'Creating…' : 'Create order'}</button></>}</div></article>) : <p className="queue-empty">No customer enquiries yet.</p>}</section>
    <section className="admin-queue"><div className="admin-queue-title"><div><small>PAYMENT CONTROL</small><h2>Receipts awaiting verification</h2></div><span>{payments.length} records</span></div>{payments.length ? payments.map(payment => <article className="admin-queue-row" key={payment.id}><div className="queue-main"><strong>{payment.orders?.vehicle_label || payment.orders?.order_number || 'Order payment'}</strong><span>{payment.method} · {money(payment.amount_kes)}</span><small>Receipt: {payment.transaction_reference || 'Reference not supplied'} · {timeAgo(payment.submitted_at)}</small></div><div className="queue-actions"><button disabled={savingId === payment.id} onClick={() => verifyPayment(payment,'rejected')}>Reject</button><button className="primary-mini" disabled={savingId === payment.id} onClick={() => verifyPayment(payment,'verified')}>Verify receipt</button></div></article>) : <p className="queue-empty">No payment records awaiting verification.</p>}</section>
    <section className="admin-queue"><div className="admin-queue-title"><div><small>ORDER CONTROL</small><h2>Orders in progress</h2></div><span>{orders.length} active orders</span></div>{orders.map(order => <article className="admin-queue-row delivery-queue-row" key={order.id}><div className="queue-main"><strong>{order.order_number} · {order.vehicle_label}</strong><span>{String(order.status).replaceAll('_',' ')}</span></div><label className="order-status-control">Order stage<select value={order.status} disabled={savingId === order.id} onChange={e => updateOrderStatus(order,e.target.value)}><option value="pending_agreement">Pending agreement</option><option value="deposit_pending">Deposit pending</option><option value="deposit_received">Deposit received</option><option value="balance_pending">Balance pending</option><option value="paid">Paid</option><option value="documents">Documents</option><option value="ready_for_handover">Ready for handover</option><option value="delivered">Delivered / sold</option><option value="cancelled">Cancelled</option></select></label>{(order.deliveries || []).map((delivery: any) => <div className="delivery-state-row" key={delivery.id}><span><Truck size={14}/> {delivery.delivery_address} · {delivery.scheduled_at ? new Date(delivery.scheduled_at).toLocaleString('en-KE') : 'Awaiting schedule'}</span><select aria-label="Delivery stage" value={delivery.status} disabled={savingId === delivery.id} onChange={e => updateDeliveryStatus(delivery,e.target.value,order)}><option value="awaiting_schedule">Awaiting schedule</option><option value="scheduled">Scheduled</option><option value="preparing">Preparing</option><option value="dispatched">Dispatched</option><option value="arrived">Arrived</option><option value="handed_over">Handed over</option><option value="rescheduled">Rescheduled</option></select></div>)}<div className="delivery-inputs"><input placeholder="Delivery address" value={deliveryForms[order.id]?.address || ''} onChange={e => setDeliveryForms(old => ({...old,[order.id]:{...old[order.id],address:e.target.value,phone:old[order.id]?.phone || '',date:old[order.id]?.date || ''}}))}/><input placeholder="Contact phone" value={deliveryForms[order.id]?.phone || ''} onChange={e => setDeliveryForms(old => ({...old,[order.id]:{...old[order.id],address:old[order.id]?.address || '',phone:e.target.value,date:old[order.id]?.date || ''}}))}/><input type="datetime-local" aria-label="Delivery time" value={deliveryForms[order.id]?.date || ''} onChange={e => setDeliveryForms(old => ({...old,[order.id]:{...old[order.id],address:old[order.id]?.address || '',phone:old[order.id]?.phone || '',date:e.target.value}}))}/><button className="primary-mini" disabled={savingId === order.id} onClick={() => scheduleDelivery(order)}>Create delivery</button></div></article>)}{!orders.length && <p className="queue-empty">No active customer orders to arrange.</p>}</section>
    <section className="admin-queue"><div className="admin-queue-title"><div><small>IMPORT SOURCING</small><h2>Customer import briefs</h2></div><span>{importQueue.length} requests</span></div>{importQueue.map(item => <article className="admin-queue-row" key={item.id}><div className="queue-main"><strong>{item.year_from || ''} {item.make} {item.model}</strong><span>{item.origin_country} · {timeAgo(item.created_at)}</span></div><select aria-label="Import request status" value={item.status} onChange={e => updateImportStatus(item,e.target.value)}><option value="quote_requested">Quote requested</option><option value="reviewing">Reviewing</option><option value="quoted">Quoted</option><option value="approved">Approved</option><option value="sourcing">Sourcing</option><option value="shipping">Shipping</option><option value="cleared">Cleared</option><option value="delivered">Delivered</option><option value="closed">Closed</option></select></article>)}{!importQueue.length && <p className="queue-empty">No sourcing briefs yet.</p>}</section>
    <section className="admin-queue"><div className="admin-queue-title"><div><small>TRADE-IN VALUATIONS</small><h2>Vehicles offered in trade</h2></div><span>{tradeQueue.length} requests</span></div>{tradeQueue.map(item => <article className="admin-queue-row" key={item.id}><div className="queue-main"><strong>{item.year} {item.make} {item.model}</strong><span>{compact(item.mileage_km)} km · {item.condition} · {item.phone}</span><small>{timeAgo(item.created_at)}</small></div><select aria-label="Trade-in request status" value={item.status} onChange={e => updateTradeStatus(item,e.target.value)}><option value="valuation_requested">Valuation requested</option><option value="reviewing">Reviewing</option><option value="inspection_booked">Inspection booked</option><option value="offer_sent">Offer sent</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="closed">Closed</option></select></article>)}{!tradeQueue.length && <p className="queue-empty">No trade-in requests yet.</p>}</section>
    <div className="admin-reminder"><ShieldCheck/><p><strong>Payment and sale controls:</strong> a submitted receipt is not a verified payment. Staff must match it against the official merchant or bank records. A car is only marked sold after the purchase agreement, payment verification and paperwork checks.</p></div></div>;
}

function ImportRequestModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (d: any) => Promise<void> }) {
  const [data, setData] = useState({ make: '', model: '', year_from: '2020', year_to: '2023', origin_country: 'Japan', max_budget_kes: '', fuel_type: 'Any', transmission: 'Any', notes: '' });
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setMessage(''); try { await onSubmit({ ...data, year_from: Number(data.year_from), year_to: Number(data.year_to), max_budget_kes: data.max_budget_kes ? Number(data.max_budget_kes) : null }); } catch (err: any) { setMessage(err?.message || 'Could not submit request.'); } finally { setBusy(false); } };
  return <div className="modal-backdrop"><section className="standard-modal"><div className="modal-head"><div><small>IMPORT SOURCING BRIEF</small><h2>Tell us what to find.</h2></div><IconButton label="Close" onClick={onClose}><X/></IconButton></div><form className="form-stack" onSubmit={submit}><div className="form-two"><label>Make<input required value={data.make} onChange={e => setData({...data,make:e.target.value})} placeholder="Toyota"/></label><label>Model<input required value={data.model} onChange={e => setData({...data,model:e.target.value})} placeholder="Harrier"/></label></div><div className="form-three"><label>From year<input type="number" value={data.year_from} onChange={e => setData({...data,year_from:e.target.value})}/></label><label>To year<input type="number" value={data.year_to} onChange={e => setData({...data,year_to:e.target.value})}/></label><label>Origin<select value={data.origin_country} onChange={e => setData({...data,origin_country:e.target.value})}><option>Japan</option><option>United Kingdom</option><option>Germany</option><option>United Arab Emirates</option><option>South Africa</option><option>Other</option></select></label></div><div className="form-two"><label>Maximum budget (KES)<input type="number" value={data.max_budget_kes} onChange={e => setData({...data,max_budget_kes:e.target.value})} placeholder="Optional"/></label><label>Fuel preference<select value={data.fuel_type} onChange={e => setData({...data,fuel_type:e.target.value})}><option>Any</option><option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></select></label></div><label>Other requirements<textarea rows={3} value={data.notes} onChange={e => setData({...data,notes:e.target.value})} placeholder="Trim, colour, mileage, options…"/></label>{message && <div className="form-alert error">{message}</div>}<button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Submitting…' : 'Submit sourcing brief'} <ArrowRight size={16}/></button></form><p className="modal-safety">The brief starts a quotation process only. Import price, shipping, duty, taxes and timelines are confirmed in a written offer before you commit.</p></section></div>;
}

function TradeInModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (d: any) => Promise<void> }) {
  const [data, setData] = useState({ make: '', model: '', year: '2017', mileage_km: '', registration: '', phone: '', condition: 'Good', notes: '' });
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setMessage(''); try { await onSubmit({ ...data, year: Number(data.year), mileage_km: Number(data.mileage_km) }); } catch (err: any) { setMessage(err?.message || 'Could not submit valuation.'); } finally { setBusy(false); } };
  return <div className="modal-backdrop"><section className="standard-modal"><div className="modal-head"><div><small>TRADE-IN VALUATION</small><h2>Tell us about your car.</h2></div><IconButton label="Close" onClick={onClose}><X/></IconButton></div><form className="form-stack" onSubmit={submit}><div className="form-two"><label>Make<input required value={data.make} onChange={e => setData({...data,make:e.target.value})}/></label><label>Model<input required value={data.model} onChange={e => setData({...data,model:e.target.value})}/></label></div><div className="form-three"><label>Year<input type="number" value={data.year} onChange={e => setData({...data,year:e.target.value})}/></label><label>Mileage km<input type="number" required value={data.mileage_km} onChange={e => setData({...data,mileage_km:e.target.value})}/></label><label>Condition<select value={data.condition} onChange={e => setData({...data,condition:e.target.value})}><option>Excellent</option><option>Good</option><option>Fair</option><option>Needs attention</option></select></label></div><div className="form-two"><label>Registration (optional)<input value={data.registration} onChange={e => setData({...data,registration:e.target.value})}/></label><label>Phone / WhatsApp<input required value={data.phone} onChange={e => setData({...data,phone:e.target.value})} placeholder="+254…"/></label></div><label>Notes / visible issues<textarea rows={3} value={data.notes} onChange={e => setData({...data,notes:e.target.value})}/></label>{message && <div className="form-alert error">{message}</div>}<button className="btn btn-primary btn-wide" disabled={busy}>{busy ? 'Submitting…' : 'Request written valuation'} <ArrowRight size={16}/></button></form><p className="modal-safety">This is an initial review, not a binding offer. The vehicle is physically inspected before a final valuation is confirmed.</p></section></div>;
}

function SavedPanel({ onClose, vehicles, onEnquire }: { onClose: () => void; vehicles: Vehicle[]; onEnquire: (v: Vehicle) => void }) {
  return <div className="drawer-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><aside className="saved-drawer"><div className="modal-head"><div><small>YOUR SHORTLIST</small><h2>Saved cars.</h2></div><IconButton label="Close" onClick={onClose}><X/></IconButton></div>{vehicles.length ? <>{vehicles.map(v => <button className="saved-row" key={v.id} onClick={() => onEnquire(v)}><img src={v.image_url || IMAGE.suv} alt=""/><span><strong>{v.year} {v.make} {v.model}</strong><small>{money(v.price_kes)}</small></span><ArrowRight size={16}/></button>)}</> : <div className="empty-state"><Heart size={28}/><strong>No saved vehicles yet.</strong><p>Use the heart on a vehicle card to add it to your shortlist.</p><button className="btn btn-outline" onClick={onClose}>Back to showroom</button></div>}</aside></div>;
}

export default App;