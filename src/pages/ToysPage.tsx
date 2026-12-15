import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, ExternalLink, Heart, Repeat2, Search, ShoppingBag, Star } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './PleziahSections.css';

type Product={id:string;title:string;description:string;price:number|null;currency:string;image_url:string|null;video_url:string|null;affiliate_url:string;merchant:string;rating:number|null;review_count:number|null;category?:string};
function read(key:string):string[]{try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[]}catch{return[]}}
export default function ToysPage(){
 const [items,setItems]=useState<Product[]>([]);
 const [country,setCountry]=useState('KE');
 const [message,setMessage]=useState('');
 const [query,setQuery]=useState('');
 const [category,setCategory]=useState('All');
 const [saved,setSaved]=useState<string[]>(()=>read('pleziah-toys-saved'));
 const [liked,setLiked]=useState<string[]>(()=>read('pleziah-toys-liked'));
 const [reposted,setReposted]=useState<string[]>(()=>read('pleziah-toys-reposted'));
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  let alive=true;
  const load=async()=>{
   setLoading(true);setMessage('');
   if(!supabase){setMessage('Connect Supabase in Cloudflare Pages to load the product catalogue.');setLoading(false);return;}
   const {data,error}=await supabase.from('pleziah_affiliate_products').select('*').eq('is_active',true).contains('countries',[country]).order('created_at',{ascending:false});
   if(alive){if(error)setMessage('Product catalogue is temporarily unavailable. Check the Supabase table and Row Level Security.');else setItems((data||[]) as Product[]);setLoading(false);}
  };
  void load();return()=>{alive=false};
 },[country]);
 const categories=useMemo(()=>['All',...Array.from(new Set(items.map(p=>p.category).filter((x):x is string=>!!x)))],[items]);
 const filtered=items.filter(p=>(category==='All'||p.category===category)&&(p.title+' '+p.description+' '+p.merchant+' '+(p.category||'')).toLowerCase().includes(query.toLowerCase()));
 const toggle=(id:string,current:string[],setter:(x:string[])=>void,key:string)=>{const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];setter(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{}};
 const share=async(p:Product)=>{const url=p.affiliate_url||window.location.href;try{if(navigator.share)await navigator.share({title:p.title,text:'Discover this on Pleziah',url});else{await navigator.clipboard.writeText(url);setMessage('Product link copied.')}}catch{}};
 return <main className="pz-section-page pz-toys-v25">
  <header className="pz-section-hero pz-toys-hero"><span className="pz-kicker">PLEZIAH SHOP · ADULT WELLNESS</span><h1>Curated for <em>curiosity.</em></h1><p>Discover adult wellness products through creator-led clips, product stories and trusted partner checkout. Every product link is clearly labelled as a partner link.</p><div className="pz-toys-toolbar"><label className="pz-toys-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search toys, wellness or brands"/></label><label className="pz-country-select">Market <select value={country} onChange={e=>setCountry(e.target.value)}><option value="KE">Kenya</option><option value="ZA">South Africa</option><option value="GH">Ghana</option><option value="INT">International</option></select></label></div></header>
  <div className="pz-toys-cats">{categories.map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
  {message&&<p className="pz-inline-error">{message}</p>}
  {loading?<div className="pz-empty-state">Loading the wellness collection…</div>:filtered.length?<div className="pz-product-grid pz-product-grid-v25">{filtered.map(p=><article className="pz-product-card pz-product-card-v25" key={p.id}>
    <div className="pz-product-media">{p.video_url?<video src={p.video_url} muted autoPlay loop playsInline preload="metadata"/>:p.image_url?<img src={p.image_url} alt={p.title} loading="lazy"/>:<div className="pz-product-placeholder"><ShoppingBag size={30}/></div>}
      <span className="pz-product-merchant">{p.merchant||'Partner product'}</span>
      <div className="pz-product-social">
        <button className={liked.includes(p.id)?'active':''} onClick={()=>toggle(p.id,liked,setLiked,'pleziah-toys-liked')} aria-label="Like product"><Heart size={16} fill={liked.includes(p.id)?'currentColor':'none'}/></button>
        <button className={saved.includes(p.id)?'active':''} onClick={()=>toggle(p.id,saved,setSaved,'pleziah-toys-saved')} aria-label="Save product"><Bookmark size={16} fill={saved.includes(p.id)?'currentColor':'none'}/></button>
        <button className={reposted.includes(p.id)?'active':''} onClick={()=>{toggle(p.id,reposted,setReposted,'pleziah-toys-reposted');void share(p)}} aria-label="Share product"><Repeat2 size={16}/></button>
      </div>
    </div>
    <div className="pz-product-copy"><small>{p.category||'ADULT WELLNESS'}</small><h3>{p.title}</h3><p>{p.description}</p>{p.rating!=null&&<span className="pz-rating"><Star size={14} fill="currentColor"/> {p.rating.toFixed(1)} · {p.review_count||0} reviews</span>}{p.price!=null&&<b>{p.currency||'USD'} {Number(p.price).toFixed(2)}</b>}<a className="pz-action-primary" href={p.affiliate_url} target="_blank" rel="sponsored nofollow noopener">View at partner <ExternalLink size={15}/></a><small className="pz-partner-disclosure">Partner link · Pleziah may earn a commission.</small></div>
  </article>)}</div>:<section className="pz-product-card pz-partner-feature"><div className="pz-product-copy"><span className="pz-kicker">TRADETRACKER PARTNER</span><h2>Check.Toys</h2><p>Explore the partner's adult wellness catalogue. Product cards will appear here when the merchant feed is connected for your market.</p><a className="pz-action-primary" href="https://check.toys/erotik/?tt=23432_1764053_512363_&r=" target="_blank" rel="sponsored nofollow noopener">Explore Check.Toys <ExternalLink size={15}/></a><img src="https://ti.tradetracker.net/?c=23432&m=1764053&a=512363&r=&t=html" alt="" width="1" height="1"/></div></section>}
  <footer className="pz-toys-footer">Explore responsibly. Product availability and checkout are handled by each named merchant. <Link to="/chat">Join the Pleziah lounge <ArrowUpRight size={13}/></Link></footer>
 </main>;
}
