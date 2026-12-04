/* Rebuild after npm ci/install. Read actual installed license/notice files, never synthesize a license. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),lock=require(path.join(root,'package-lock.json')),items=[],missing=[];
const upstreamFile=path.join(root,'assets/licenses/upstream-notices.json'),upstream=fs.existsSync(upstreamFile)?JSON.parse(fs.readFileSync(upstreamFile,'utf8')):{};
const inventoryFile=path.join(root,'../docs/release/native-license-inventory.json'),inventory=fs.existsSync(inventoryFile)?JSON.parse(fs.readFileSync(inventoryFile,'utf8')):null;
const shipped=inventory?new Set(inventory.locations):null,buildOnly=[],buildOnlyReview=[];
for(const [location,entry] of Object.entries(lock.packages)){
 if(!location||entry.dev||!location.includes('node_modules/'))continue;
 const folder=path.join(root,location),packageFile=path.join(folder,'package.json');if(!fs.existsSync(packageFile)){if(!entry.optional)missing.push(location);continue;}
 const pkg=JSON.parse(fs.readFileSync(packageFile,'utf8')),notices=[];
 for(const file of fs.readdirSync(folder))if(/^(licen[sc]e|notice|copyright|copying)([.\-_].*)?$/i.test(file)&&fs.statSync(path.join(folder,file)).isFile())notices.push(file+'\n'+fs.readFileSync(path.join(folder,file),'utf8'));
 if(pkg.name==='@expo/vector-icons'){const vendor=path.join(folder,'build/vendor/react-native-vector-icons/LICENSE');if(fs.existsSync(vendor))notices.push('react-native-vector-icons vendor LICENSE\n'+fs.readFileSync(vendor,'utf8'));}
 if(!notices.length)for(const file of fs.readdirSync(folder).filter(f=>/^readme([.]|$)/i.test(f))){const content=fs.readFileSync(path.join(folder,file),'utf8');const start=content.search(/^#+\s+Licen[sc]e\s*$/im);if(start>=0&&content.slice(start).includes('Permission is hereby granted'))notices.push(`${file}\n${content.slice(start)}`);}
 const license=typeof pkg.license==='string'?pkg.license:entry.license||'확인 필요';
 const external=upstream[`${pkg.name}@${pkg.version}`];if(!notices.length&&external)notices.push(`Source: ${external.source}\n\n${external.text}`);
 if(shipped&&!shipped.has(location)){buildOnly.push({name:pkg.name,version:pkg.version,location,license});if(!notices.length)buildOnlyReview.push(`${pkg.name}@${pkg.version}: not distributed in native JS/native linking inventory; package notice omitted`);continue;}
 if(!notices.length)missing.push(`${pkg.name}@${pkg.version}: notice text missing`);
 items.push({id:location,name:pkg.name||location,version:pkg.version||entry.version,license,repository:typeof pkg.repository==='string'?pkg.repository:pkg.repository?.url||'',text:notices.join('\n\n')});
}
const fontLicense=path.join(root,'assets/fonts/OFL.txt');if(fs.existsSync(fontLicense))items.push({id:'font:pretendard',name:'Pretendard',version:'bundled OTF files',license:'SIL Open Font License 1.1',repository:'https://github.com/orioncactus/pretendard',text:fs.readFileSync(fontLicense,'utf8')});else missing.push('Pretendard OFL.txt missing');
if(shipped)for(const location of shipped)if(!items.some(item=>item.id===location))throw Error('Shipped dependency omitted from notices: '+location);
items.sort((a,b)=>a.name.localeCompare(b.name)||a.version.localeCompare(b.version));
const output={lockHash:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'package-lock.json'))).digest('hex'),scope:shipped?'native-distributed':'installed-production-dependencies',items,reviewRequired:missing};
fs.writeFileSync(path.join(root,'assets/open-source-licenses.json'),JSON.stringify(output));
fs.mkdirSync(path.join(root,'../docs/release'),{recursive:true});fs.writeFileSync(path.join(root,'../docs/release/license-review.json'),JSON.stringify({count:items.length,scope:output.scope,lockHash:output.lockHash,reviewRequired:missing,buildOnlyReviewRequired:buildOnlyReview},null,2));fs.writeFileSync(path.join(root,'../docs/release/build-only-dependencies.json'),JSON.stringify(buildOnly,null,2));
console.log(`Generated ${items.length} dependency notices; ${missing.length} require source review.`);
