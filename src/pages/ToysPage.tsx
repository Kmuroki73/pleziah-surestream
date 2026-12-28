import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ExternalLink, Heart, Play, ShoppingBag, Star, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { buildVideoMetadata } from '../data/videoMetadata';
import './PleziahSections.css';
import './ToysPage.css';

type Product = {
 id:string;title:string;description:string;price:number|null;currency:string;image_url:string|null;
 video_url:string|null;affiliate_url:string;merchant:string;rating:number|null;review_count:number|null;
};
type ToyVideo={id:string;title:string;description:string;url:string;tags:string[];uploaded?:string};
const partners=[
 {name:'Check.Toys',domain:'check.toys',description:'Discover adult wellness products, accessories and intimate lifestyle essentials.',initials:'CT'},
 {name:'LoveSexShop.de',domain:'lovesexshop.de',description:'Explore a curated range of pleasure, wellness and couples’ products.',initials:'LS'}
];
const PAGE_SIZE=20;
export default function ToysPage(){
 const [items,setItems]=useState<Product[]>([]);
 const [videos,setVideos]=useState<ToyVideo[]>([]);
 const [country,setCountry]=useState('ZA');
 const [message,setMessage]=useState('');
 const [videoCount,setVideoCount]=useState(PAGE_SIZE);
 const [productCount,setProductCount]=useState(PAGE_SIZE);
 const [loadingVideos,setLoadingVideos]=useState(true);
 const [activeTag,setActiveTag]=useState('');
 useEffect(()=>{
  let alive=true;
  (async()=>{
   setLoadingVideos(true);
   try{
    const response=await fetch('/api/r2-shorts?category=toys&limit=100',{cache:'no-store'});
    if(response.ok){
     const payload=await response.json();
     const r2Videos:ToyVideo[]=(Array.isArray(payload.items)?payload.items:[])
      .filter((item:any)=>typeof item.url==='string'&&item.url.startsWith('/api/r2-short?'))
      .map((item:any)=>{const meta=buildVideoMetadata(String(item.id),String(item.title||''),String(item.description||''),Array.isArray(item.tags)?item.tags:['toys'],'toys');return{id:String(item.id),title:meta.title,description:meta.description,url:item.url,tags:meta.tags,uploaded:item.uploaded};});
     if(alive)setVideos(r2Videos);
    }
   }catch{}
   if(alive)setLoadingVideos(false);
  })();
  return()=>{alive=false};
 },[]);
 useEffect(()=>{
  if(!supabase){setItems([]);return}
  let alive=true;
  supabase.from('pleziah_affiliate_products').select('*').eq('is_active',true)
   .contains('countries',[country]).order('created_at',{ascending:false}).limit(100)
   .then(({data,error})=>{
    if(!alive)return;
    if(error)setMessage('Product catalogue is being prepared.');
    else{setItems((data||[]) as Product[]);setMessage('')}
   });
  return()=>{alive=false};
 },[country]);
 const tags=useMemo(()=>Array.from(new Set(videos.flatMap(v=>v.tags||[]))).sort(),[videos]);
 const visibleVideos=useMemo(()=>videos.filter(video=>!activeTag||(video.tags||[]).includes(activeTag)),[videos,activeTag]);
 const shownVideos=visibleVideos.slice(0,videoCount);
 const shownProducts=items.slice(0,productCount);

 return <main className="pz-section-page pz-toys-page">
  <header className="pz-toys-hero">
   <div className="pz-toys-hero-copy"><span className="pz-kicker">PLEZIAH PRIVATE SHOP · ADULT WELLNESS</span><h1>Desire, curated.</h1><p>Explore intimate lifestyle essentials, discover product stories in motion, and find new ways to connect.</p><div className="pz-toys-hero-actions"><a href="#toy-videos"><Play size={16}/> Watch product stories</a><Link to="/discover"><Heart size={16}/> Find your Freaky Half</Link></div></div>
   <div className="pz-toys-market"><label>SHOPPING MARKET<select value={country} onChange={event=>{setCountry(event.target.value);setProductCount(PAGE_SIZE)}}><option value="ZA">South Africa</option><option value="GH">Ghana</option><option value="KE">Kenya</option><option value="INT">International</option></select></label><small>18+ · Private browsing · Partner checkout</small></div>
  </header>

  <section className="pz-toys-video-section" id="toy-videos">
   <div className="pz-toys-heading"><div><span className="pz-kicker">IN MOTION</span><h2>Explore the details.</h2><p>Product clips from the Pleziah media room. Twenty videos per batch.</p></div><span>{visibleVideos.length} videos</span></div>
   {tags.length>0&&<div className="pz-toys-tags"><button className={!activeTag?'active':''} onClick={()=>{setActiveTag('');setVideoCount(PAGE_SIZE)}}>All</button>{tags.map(tag=><button key={tag} className={activeTag===tag?'active':''} onClick={()=>{setActiveTag(tag);setVideoCount(PAGE_SIZE)}}>#{tag.replace(/-/g,' ')}</button>)}</div>}
   {loadingVideos?<div className="pz-toys-empty">Loading product stories…</div>:shownVideos.length?<div className="pz-toys-video-grid">{shownVideos.map((video,index)=><article className="pz-toys-video-card" key={video.id}><div className="pz-toys-video-frame"><video src={video.url} controls playsInline preload={index===0?'auto':'metadata'}/><span>PLEZIAH · PRODUCT STORY</span></div><div className="pz-toys-video-copy"><h3>{video.title}</h3><p>{video.description}</p><div>{video.tags.map(tag=><small key={tag}>#{tag}</small>)}</div></div></article>)}</div>:<div className="pz-toys-empty"><Play size={24}/><h3>Product videos are being arranged.</h3><p>When product clips are placed in the R2 <code>toys/</code> folder, they will appear here automatically.</p></div>}
   {videoCount<visibleVideos.length&&<button className="pz-toys-more" onClick={()=>setVideoCount(count=>Math.min(visibleVideos.length,count+PAGE_SIZE))}>Load 20 more videos <ArrowDown size={15}/></button>}
  </section>

  <section className="pz-toys-partners">
   <div className="pz-toys-heading"><div><span className="pz-kicker">CURATED PARTNERS</span><h2>Shop with confidence.</h2><p>Partner shops are listed while tracked campaign links are being connected.</p></div></div>
   <div className="pz-toys-partner-grid">{partners.map(partner=><article className="pz-toys-partner" key={partner.domain}><div className="pz-toys-partner-mark"><Store size={25}/><b>{partner.initials}</b></div><div><small>TRADETRACKER PARTNER</small><h3>{partner.name}</h3><span>{partner.domain}</span><p>{partner.description}</p><em>Campaign link setup pending</em></div></article>)}</div>
  </section>

  <section className="pz-toys-products">
   <div className="pz-toys-heading"><div><span className="pz-kicker">THE COLLECTION</span><h2>Featured discoveries.</h2><p>Approved product picks for your selected market.</p></div><span>{items.length} products</span></div>
   {message&&<p className="pz-toys-message">{message}</p>}
   {shownProducts.length?<div className="pz-toys-product-grid">{shownProducts.map(product=><article className="pz-toys-product-card" key={product.id}>
    {product.video_url?<video src={product.video_url} controls playsInline preload="metadata"/>:product.image_url?<img src={product.image_url} alt={product.title} loading="lazy"/>:<div className="pz-toys-product-placeholder"><ShoppingBag size={28}/></div>}
    <div className="pz-toys-product-copy"><small>{product.merchant}</small><h3>{product.title}</h3><p>{product.description}</p>
     {product.rating!==null&&<span className="pz-toys-rating"><Star size={13} fill="currentColor"/> {product.rating.toFixed(1)} · {product.review_count||0} reviews</span>}
     {product.price!==null&&<b>{product.currency} {product.price.toFixed(2)}</b>}
     <a href={product.affiliate_url} target="_blank" rel="sponsored nofollow noopener">View at partner <ExternalLink size={14}/></a>
    </div>
   </article>)}</div>:!message&&<div className="pz-toys-empty"><ShoppingBag size={25}/><h3>The collection is being stocked.</h3><p>Approved partner products will appear here as they are added for this market.</p></div>}
   {productCount<items.length&&<button className="pz-toys-more" onClick={()=>setProductCount(count=>Math.min(items.length,count+PAGE_SIZE))}>Load 20 more products <ArrowDown size={15}/></button>}
  </section>
  <p className="pz-toys-disclosure">Pleziah may earn a commission from qualifying purchases made through approved partner links.</p>
 </main>;
}
