import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
const pages:Record<string,{title:string;description:string;index:boolean}>={
 '/':{title:'Pleziah | 18+ Creator Community, Adult Shorts & Wellness',description:'Discover a curated adults-only creator community with full-screen short videos, creator profiles, private chat and adult wellness discovery.',index:true},
 '/models':{title:'Verified Adult Creators & Model Profiles | Pleziah',description:'Discover verified adult creators on Pleziah, explore their approved video profiles and connect through member chat.',index:true},
 '/toys':{title:'Adult Wellness & Intimate Lifestyle Picks | Pleziah',description:'Explore adult wellness products, creator favourites and partner-store picks from Check.Toys.',index:true},
 '/adult/shorts':{title:'XXXShorts | Pleziah Adults-Only Video Feed',description:'Full-screen adults-only short-form creator videos with personalised discovery and community engagement.',index:false},
 '/profile':{title:'Your Private Member Profile | Pleziah',description:'Manage your Pleziah member account and preferences.',index:false},
 '/wallet':{title:'Pleziah Member Wallet',description:'Review your Pleziah chat rewards and withdrawal requests.',index:false},
 '/conversations':{title:'Private Conversations | Pleziah',description:'Your private Pleziah model conversations.',index:false},
 '/go-live':{title:'Pleziah Live Studio',description:'Prepare a creator live room on Pleziah.',index:false}
};
export default function RouteSeo(){
 const {pathname}=useLocation();
 useEffect(()=>{
  const page=pages[pathname]||{title:'Pleziah | After Dark, On Your Terms',description:'An adults-only creator community for verified adult creators, short videos and lifestyle discovery.',index:false};
  document.title=page.title;
  const setMeta=(selector:string,attr:string,value:string)=>{let el=document.head.querySelector(selector) as HTMLMetaElement|null;if(!el){el=document.createElement('meta');if(selector.includes('name='))el.name=selector.match(/name="([^"]+)"/)?.[1]||'';else el.setAttribute('property',selector.match(/property="([^"]+)"/)?.[1]||'');document.head.appendChild(el)}el.setAttribute(attr,value)};
  setMeta('meta[name="description"]','content',page.description);
  setMeta('meta[name="robots"]','content',page.index?'index,follow,max-image-preview:large':'noindex,nofollow,noarchive');
  setMeta('meta[property="og:title"]','content',page.title);
  setMeta('meta[property="og:description"]','content',page.description);
  setMeta('meta[property="og:url"]','content','https://pleziah.top'+pathname);
  let canonical=document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement|null;if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical)}canonical.href='https://pleziah.top'+pathname;
  setMeta('meta[name="twitter:title"]','content',page.title);setMeta('meta[name="twitter:description"]','content',page.description);
  let schema=document.getElementById('pleziah-route-jsonld');if(schema)schema.remove();
  if(pathname==='/'||pathname==='/models'||pathname==='/toys'){const script=document.createElement('script');script.type='application/ld+json';script.id='pleziah-route-jsonld';script.text=JSON.stringify({'@context':'https://schema.org','@type':'Organization',name:'Pleziah',url:'https://pleziah.top/',description:'An adults-only creator community and adult wellness discovery platform.'});document.head.appendChild(script)}
 },[pathname]);
 return null;
}
