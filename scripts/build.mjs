// Author: Jiaqi LI
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const dist = resolve(root,'dist');
for (const entry of ['assets','Leica_Photo','vendor','tests','netlify/edge-functions/theme-timezone.js','database','docs','README.md','README.zh-CN.md',
  '_headers','manifest.webmanifest','robots.txt','sitemap.xml','sw.js']) {
  cpSync(resolve(root,entry),resolve(dist,entry),{recursive:true});
}
execFileSync(process.execPath,[resolve(root,'scripts/generate-changelog.mjs'),'--dist'],{cwd:root,stdio:'inherit'});

// Keep the same directory depth for relative font and vendor URLs. Hash children first.
const output = resolve(dist,'assets/static');
mkdirSync(output,{recursive:true});
const files = new Map();
function fingerprint(source) {
  if (files.has(source)) return files.get(source);
  const content = rewrite(readFileSync(resolve(dist,source),'utf8'));
  const hash = createHash('sha256').update(content).digest('hex').slice(0,20);
  const name = `${hash}-${source.split('/').pop()}`;
  writeFileSync(resolve(output,name),content);
  files.set(source,name);
  return name;
}
function rewrite(content) {
  return content.replace(/(['"])(assets\/(?:js|css)\/|\.\/)([\w-]+\.(?:js|css))(?:\?v=[\w.-]+)?\1/g,
    (_,quote,prefix,file)=>{
      const relative = prefix==='./';
      const name = fingerprint((relative?'assets/js/':prefix)+file);
      return `${quote}${relative?'./':'assets/static/'}${name}${quote}`;
    });
}
let html = readFileSync(resolve(root,'index.html'),'utf8');
const hashes = [];
// HTML parsers normalize line endings before CSP checks, including on Windows.
html = html.replace(/<script id="(home-start|theme-start)" src="(assets\/js\/[\w-]+\.js)(?:\?[^"]*)?"><\/script>/g,
  (_,id,file)=>{
    const script = rewrite(readFileSync(resolve(root,file),'utf8')).replace(/\r\n?/g,'\n');
    hashes.push(`'sha256-${createHash('sha256').update(script).digest('base64')}'`);
    return `<script id="${id}">${script}</script>`;
  });
html = html.replace(/<link id="(site-style|theme-style)" rel="stylesheet" href="(assets\/css\/[\w-]+\.css)(?:\?[^"]*)?">/g,
  (_,id,file)=>{
    const css = readFileSync(resolve(root,file),'utf8').replaceAll('../fonts/','assets/fonts/');
    return `<style id="${id}">${css}</style>`;
  });
const headers = readFileSync(resolve(root,'_headers'),'utf8');
if (hashes.length!==2 || !headers.includes("script-src 'self';") || !html.includes('<style id="site-style">') || !html.includes('<style id="theme-style">')) {
  throw new Error('Expected startup scripts, styles or CSP missing');
}
writeFileSync(resolve(dist,'_headers'),headers.replace("script-src 'self';",`script-src 'self' ${hashes.join(' ')};`));
writeFileSync(resolve(dist,'index.html'),rewrite(html));
console.log(`Fingerprinted ${files.size} application assets.`);
