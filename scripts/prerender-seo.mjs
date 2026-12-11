import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
const root = new URL('../dist/', import.meta.url);
const base = await readFile(new URL('index.html', root), 'utf8');
const pages = [
 {path:'live/boxing/fury-vs-joshua',title:'Fury vs Joshua Live Fan Chat | Pleziah',description:'Join the Pleziah Fury vs Joshua live boxing discussion. Share reactions, post authorised sports clips and find official viewing links.',canonical:'https://pleziah.top/live/boxing/fury-vs-joshua',heading:'Fury vs Joshua live fan chat'},
 {path:'live/football/man-city-vs-chelsea',title:'Man City vs Chelsea Live Fan Chat | Pleziah',description:'Join Manchester City vs Chelsea matchday chat, fan reactions, sports Shorts and official viewing information on Pleziah.',canonical:'https://pleziah.top/live/football/man-city-vs-chelsea',heading:'Manchester City vs Chelsea live fan chat'},
 {path:'live/football/liverpool-vs-leeds',title:'Liverpool vs Leeds Live Fan Chat | Pleziah',description:'Join Liverpool vs Leeds matchday discussion, fan reactions and official viewing links on Pleziah.',canonical:'https://pleziah.top/live/football/liverpool-vs-leeds',heading:'Liverpool vs Leeds live fan chat'},
 {path:'live/football/fulham-vs-brentford',title:'Fulham vs Brentford Live Fan Chat | Pleziah',description:'Join Fulham vs Brentford matchday discussion, fan reactions and official viewing links on Pleziah.',canonical:'https://pleziah.top/live/football/fulham-vs-brentford',heading:'Fulham vs Brentford live fan chat'},
 {path:'live/football/ipswich-vs-newcastle',title:'Ipswich vs Newcastle Live Fan Chat | Pleziah',description:'Join Ipswich vs Newcastle matchday discussion, fan reactions and official viewing links on Pleziah.',canonical:'https://pleziah.top/live/football/ipswich-vs-newcastle',heading:'Ipswich vs Newcastle live fan chat'},
 {path:'shorts',title:'Pleziah Sports Shorts | Highlights, Clips & Fan Reactions',description:'Watch and share sports Shorts, authorised highlights and fan reaction videos. Comment and connect with sports fans on Pleziah.',canonical:'https://pleziah.top/shorts',heading:'Sports Shorts and fan reactions'}
];
for (const page of pages) {
 let html = base.replace(/<title>.*?<\/title>/s, '<title>'+page.title+'</title>');
 html = html.replace(/<meta name="description" content=".*?"\s*\/>/s, '<meta name="description" content="'+page.description+'" />');
 html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/s, '<link rel="canonical" href="'+page.canonical+'" />');
 html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/s, '<meta property="og:title" content="'+page.title+'" />');
 html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/s, '<meta property="og:description" content="'+page.description+'" />');
 html = html.replace('<div id="root"></div>', '<main id="seo-fallback" style="max-width:760px;margin:8vh auto;padding:24px;font-family:Arial,sans-serif;color:#281820"><h1>'+page.heading+'</h1><p>'+page.description+'</p><p>Join the live conversation, share fan reactions and use official broadcaster links. <a href="/">Explore Pleziah</a>.</p></main><div id="root"></div>');
 const output = new URL(page.path+'/index.html', root);
 await mkdir(dirname(output.pathname), {recursive:true});
 await writeFile(output, html, 'utf8');
}
console.log('Pleziah SEO event pages generated.');
