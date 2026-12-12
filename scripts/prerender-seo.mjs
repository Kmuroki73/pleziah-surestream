import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
const root = new URL('../dist/', import.meta.url);
const base = await readFile(new URL('index.html', root), 'utf8');
const pages = [
 {path:'world/cricket',title:'Cricket World | Pleziah',description:'Follow cricket stories, fan reactions and official match coverage on Pleziah.',canonical:'https://pleziah.top/world/cricket',heading:'Enter the Pleziah Cricket World'},
 {path:'world/rugby',title:'Rugby World | Pleziah',description:'Follow rugby stories, fan reactions and official match coverage on Pleziah.',canonical:'https://pleziah.top/world/rugby',heading:'Enter the Pleziah Rugby World'},
 {path:'world/boxing',title:'Boxing World | Pleziah',description:'Boxing Shorts, fight-night fan reactions, comments and community predictions on Pleziah.',canonical:'https://pleziah.top/world/boxing',heading:'Enter the Pleziah Boxing World'},
 {path:'world/football',title:'Football World | Pleziah',description:'Live football fixtures, fan Shorts, matchday rooms and community predictions on Pleziah.',canonical:'https://pleziah.top/world/football',heading:'Enter the Pleziah Football World'},
 {path:'world/basketball',title:'Basketball World | Pleziah',description:'Basketball Shorts, fan reactions and courtside conversations on Pleziah.',canonical:'https://pleziah.top/world/basketball',heading:'Enter the Pleziah Basketball World'},
 {path:'world/tennis',title:'Tennis World | Pleziah',description:'Follow tennis stories, matchday conversations and fan reactions across the global game on Pleziah.',canonical:'https://pleziah.top/world/tennis',heading:'Enter the Pleziah Tennis World'},
 {path:'world/motorsport',title:'Motorsport World | Pleziah',description:'Follow motorsport stories, race-weekend conversations and fan reactions on Pleziah.',canonical:'https://pleziah.top/world/motorsport',heading:'Enter the Pleziah Motorsport World'},
 {path:'world/mma',title:'MMA World | Pleziah',description:'MMA fight-week Shorts, fan reactions and live conversations on Pleziah.',canonical:'https://pleziah.top/world/mma',heading:'Enter the Pleziah MMA World'},
 {path:'shorts',title:'Pleziah Sports Shorts | Fan Reactions',description:'Watch and share sports Shorts, authorised highlights and fan reaction videos on Pleziah.',canonical:'https://pleziah.top/shorts',heading:'Sports Shorts and fan reactions'},
 {path:'vip',title:'Pleziah Community | Free Sports & Creator Videos',description:'Explore Pleziah sports worlds, creator videos, fan Shorts and community conversations. Free to join.',canonical:'https://pleziah.top/vip',heading:'Pleziah VIP'}
];
for (const page of pages) {
 let html = base.replace(/<title>.*?<\/title>/s, '<title>'+page.title+'</title>');
 html = html.replace(/<meta name="description" content=".*?"\s*\/>/s, '<meta name="description" content="'+page.description+'" />');
 html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/s, '<link rel="canonical" href="'+page.canonical+'" />');
 html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/s, '<meta property="og:title" content="'+page.title+'" />');
 html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/s, '<meta property="og:description" content="'+page.description+'" />');
 html = html.replace('<div id="root"></div>', '<div id="root"><main style="max-width:760px;margin:8vh auto;padding:24px;font-family:Arial,sans-serif;color:#281820"><h1>'+page.heading+'</h1><p>'+page.description+'</p><p>Join the live conversation, share fan reactions and use official broadcaster links. <a href="/">Explore Pleziah</a>.</p></main></div>');
 const output = new URL(page.path+'/index.html', root);
 await mkdir(dirname(output.pathname), {recursive:true});
 await writeFile(output, html, 'utf8');
}
console.log('Pleziah V7 sport worlds and SEO pages generated.');
