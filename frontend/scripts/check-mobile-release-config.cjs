const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function storeIconError(buffer){
 if(buffer.length<33||!buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||buffer.toString('ascii',12,16)!=='IHDR')return 'Use a PNG store icon.';
 if(buffer.readUInt32BE(16)!==1024||buffer.readUInt32BE(20)!==1024)return 'Use a 1024 x 1024 store icon.';
 if(buffer[25]!==2)return 'Use an RGB store icon without an alpha channel.';
 for(let offset=8;offset+12<=buffer.length;){const length=buffer.readUInt32BE(offset);if(offset+length+12>buffer.length)return 'Invalid PNG store icon.';const type=buffer.toString('ascii',offset+4,offset+8);if(type==='tRNS')return 'Remove PNG transparency from the store icon.';if(type==='IEND')return null;offset+=length+12;}
 return 'Invalid PNG store icon.';
}
module.exports={storeIconError};
if(require.main===module){
if(!['production','preview'].includes(process.env.EAS_BUILD_PROFILE)){console.log('Local/development build: public deployment URL check skipped.');process.exit(0);}
let url;try{url=new URL(process.env.EXPO_PUBLIC_API_URL||'');}catch{console.error('Set EXPO_PUBLIC_API_URL to your deployed HTTPS API before building.');process.exit(1);}
const host=url.hostname;
if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||!host.includes('.')||/^\d+(\.\d+){3}$/.test(host)||/\.(example|test|invalid|local|localhost)$/.test(host)||/(^|\.)example\.(com|org|net)$/.test(host)){console.error('The release API must use a real HTTPS domain without embedded credentials or placeholders.');process.exit(1);}
try{const app=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).expo;const error=storeIconError(fs.readFileSync(path.resolve(root,app.ios?.icon||app.icon)));if(error){console.error(error);process.exit(1);}}catch{console.error('Configure a readable PNG store icon in app.json.');process.exit(1);}
try{const notices=JSON.parse(fs.readFileSync(path.join(root,'assets/open-source-licenses.json'),'utf8'));const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'package-lock.json'))).digest('hex');if(notices.lockHash!==hash||notices.reviewRequired.length||notices.scope!=='native-distributed')throw Error();}catch{console.error('Regenerate and verify native dependency license notices before building.');process.exit(1);}
console.log('Release API URL syntax, opaque store icon and native license snapshot checked. Credentials, device QA and store readiness remain separate.');
}
