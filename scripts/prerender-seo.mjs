import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const root = new URL('../dist/', import.meta.url);
const base = await readFile(new URL('index.html', root), 'utf8');
const pages = [
  {path:'adult',title:'Pleziah Live Creators | Adults-Only Live Rooms',description:'Discover approved adult creators and published live rooms on Pleziah. Creator streams appear after review and publication.',canonical:'https://pleziah.top/adult',heading:'Pleziah Live Creators'},
  {path:'adult/shorts',title:'Pleziah Shorts | 18+ Creator Video Discovery',description:'Explore a multi-card discovery feed of adult creator Shorts, published community videos and trusted catalogue embeds on Pleziah.',canonical:'https://pleziah.top/adult/shorts',heading:'Pleziah 18+ Shorts'},
  {path:'chat',title:'Pleziah After Dark Lounge | Adult Community Chat',description:'Join the public Pleziah After Dark community lounge. Respectful conversation for adults; protect your privacy.',canonical:'https://pleziah.top/chat',heading:'Pleziah After Dark Lounge'},
  {path:'toys',title:'Pleziah Adult Wellness Shop | Curated Product Discovery',description:'Discover adult wellness products, creator-led product previews and clearly labelled partner merchants on Pleziah.',canonical:'https://pleziah.top/toys',heading:'Pleziah Adult Wellness'},
  {path:'challenges',title:'Pleziah Creator Challenges | Community Moments',description:'Discover creator challenges and community moments in the Pleziah adults-only creator platform.',canonical:'https://pleziah.top/challenges',heading:'Pleziah Challenges'},
  {path:'creator/shorts',title:'Pleziah Creator Studio | Make and Submit Shorts',description:'Prepare vertical creator clips and submit rights-cleared, consent-based videos for Pleziah review.',canonical:'https://pleziah.top/creator/shorts',heading:'Pleziah Creator Studio'},
  {path:'library',title:'Pleziah Library | Digital Reading Collection',description:'Explore digital reading and creator resources in the Pleziah library.',canonical:'https://pleziah.top/library',heading:'Pleziah Library'}
];

for (const page of pages) {
  let html = base.replace(/<title>.*?<\/title>/s, '<title>'+page.title+'</title>');
  html = html.replace(/<meta name="description" content=".*?"\s*\/>/s, '<meta name="description" content="'+page.description+'" />');
  html = html.replace(/<link rel="canonical" href=".*?"\s*\/>/s, '<link rel="canonical" href="'+page.canonical+'" />');
  html = html.replace(/<meta property="og:title" content=".*?"\s*\/>/s, '<meta property="og:title" content="'+page.title+'" />');
  html = html.replace(/<meta property="og:description" content=".*?"\s*\/>/s, '<meta property="og:description" content="'+page.description+'" />');
  html = html.replace(/<meta name="twitter:title" content=".*?"\s*\/>/s, '<meta name="twitter:title" content="'+page.title+'" />');
  html = html.replace(/<meta name="twitter:description" content=".*?"\s*\/>/s, '<meta name="twitter:description" content="'+page.description+'" />');

  const rootStart = html.indexOf('<div id="root">');
  const rootEnd = html.lastIndexOf('</div>');
  if (rootStart < 0 || rootEnd < rootStart) throw new Error('Could not locate the root element in built index.html');
  const staticContent = '<div id="root"><main style="max-width:860px;margin:8vh auto;padding:24px;font-family:Inter,Arial,sans-serif;color:#f8f7fb;background:#080910"><h1>'+page.heading+'</h1><p>'+page.description+'</p><p><a href="/">Explore Pleziah</a> · <a href="/adult/shorts">Shorts</a> · <a href="/adult">Live creators</a> · <a href="/toys">Adult wellness</a></p></main></div>';
  html = html.slice(0, rootStart) + staticContent + html.slice(rootEnd + '</div>'.length);

  const output = new URL(page.path+'/index.html', root);
  await mkdir(dirname(output.pathname), {recursive:true});
  await writeFile(output, html, 'utf8');
}
console.log('Pleziah V25 adult-first SEO pages generated.');
