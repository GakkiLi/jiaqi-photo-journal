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
writeFileSync(resolve(dist,'index.html'),rewrite(readFileSync(resolve(root,'index.html'),'utf8')));
console.log(`Fingerprinted ${files.size} application assets.`);
