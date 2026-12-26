import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const root=new URL('../dist/',import.meta.url);
const base=await readFile(new URL('index.html',root),'utf8');
const pages=[
 {path:'models',title:'Verified Adult Creators & Model Profiles | Pleziah',description:'Discover verified adult creators, approved profile videos and private member chat on Pleziah.',robots:'index,follow',canonical:'https://pleziah.top/models',heading:'Discover adult creators on Pleziah'},
 {path:'toys',title:'Adult Wellness & Intimate Lifestyle Picks | Pleziah',description:'Explore adult wellness products, creator favourites and tracked Check.Toys partner picks.',robots:'index,follow',canonical:'https://pleziah.top/toys',heading:'The Pleziah intimate edit'},
 {path:'adult/shorts',title:'XXXShorts | Pleziah Adults-Only Video Feed',description:'Full-screen adults-only short videos and personalised creator discovery on Pleziah.',robots:'noindex,nofollow,noarchive',canonical:'https://pleziah.top/adult/shorts',heading:'Pleziah XXXShorts'},
 {path:'profile',title:'Private Member Profile | Pleziah',description:'Manage your private Pleziah membership.',robots:'noindex,nofollow,noarchive',canonical:'https://pleziah.top/profile',heading:'Your Pleziah account'},
 {path:'wallet',title:'Pleziah Wallet',description:'View member rewards and payout requests.',robots:'noindex,nofollow,noarchive',canonical:'https://pleziah.top/wallet',heading:'Pleziah wallet'},
 {path:'conversations',title:'Private Conversations | Pleziah',description:'Your private conversations on Pleziah.',robots:'noindex,nofollow,noarchive',canonical:'https://pleziah.top/conversations',heading:'Private conversations'}
];
for(const page of pages){
 let html=base.replace(/<title>.*?<\/title>/s,'<title>'+page.title+'</title>');
 html=html.replace(/<meta name="description" content=".*?"\s*\/>/s,'<meta name="description" content="'+page.description+'" />');
 html=html.replace(/<meta name="robots" content=".*?"\s*\/>/s,'<meta name="robots" content="'+page.robots+'" />');
 html=html.replace(/<link rel="canonical" href=".*?"\s*\/>/s,'<link rel="canonical" href="'+page.canonical+'" />');
 html=html.replace(/<meta property="og:title" content=".*?"\s*\/>/s,'<meta property="og:title" content="'+page.title+'" />');
 html=html.replace(/<meta property="og:description" content=".*?"\s*\/>/s,'<meta property="og:description" content="'+page.description+'" />');
 html=html.replace(/<meta property="og:url" content=".*?"\s*\/>/s,'<meta property="og:url" content="'+page.canonical+'" />');
 html=html.replace(/<div id="root">[\s\S]*?<\/div>/,'<div id="root"><main style="max-width:760px;margin:8vh auto;padding:24px;font-family:system-ui,sans-serif;color:#f8eff4;background:#100a12"><h1>'+page.heading+'</h1><p>'+page.description+'</p><a href="/">Explore Pleziah</a></main></div>');
 const output=new URL(page.path+'/index.html',root);await mkdir(dirname(output.pathname),{recursive:true});await writeFile(output,html,'utf8');
}
console.log('Pleziah route-specific SEO pages generated.');
