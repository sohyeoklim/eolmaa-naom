const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

// Expo exports /favicon.ico on every build. Give its contents a new URL when the icon changes.
const projectRoot=path.resolve(__dirname,'..');
const distRoot=path.join(projectRoot,'dist');
const output=path.resolve(projectRoot,process.argv[2]||'dist/web-release');
if(!output.startsWith(distRoot+path.sep))throw Error('The favicon output must be inside frontend/dist/.');
const icon=fs.readFileSync(path.join(output,'favicon.ico'));
const name=`favicon-${crypto.createHash('sha256').update(icon).digest('hex').slice(0,16)}.ico`;
const assetDirectory=path.join(output,'assets','brand');
const iconUrl=`/assets/brand/${name}`;
const index=path.join(output,'index.html');
let html=fs.readFileSync(index,'utf8');
if(!html.includes('</head>'))throw Error('Exported HTML is missing its head.');
html=html.replace(/<link\b[^>]*>/gi,tag=>{
  const rel=tag.match(/\brel\s*=\s*(["'])(.*?)\1/i)?.[2]||'';
  return rel.split(/\s+/).includes('icon')?'':tag;
});
html=html.replace('</head>',`<link rel="icon" type="image/x-icon" href="${iconUrl}" />\n</head>`);
// Existing deploys retain assets/, so old tabs keep their icon after future releases as well.
fs.mkdirSync(assetDirectory,{recursive:true});
fs.writeFileSync(path.join(assetDirectory,name),icon);
fs.writeFileSync(index,html);
console.log(`Versioned web favicon: ${iconUrl}`);
