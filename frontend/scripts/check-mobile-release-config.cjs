const fs=require('node:fs'),crypto=require('node:crypto');
if(!['production','preview'].includes(process.env.EAS_BUILD_PROFILE)){console.log('Local/development build: public deployment URL check skipped.');process.exit(0);}
let url;try{url=new URL(process.env.EXPO_PUBLIC_API_URL||'');}catch{console.error('Set EXPO_PUBLIC_API_URL to your deployed HTTPS API before building.');process.exit(1);}
const host=url.hostname;
if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||!host.includes('.')||/^\d+(\.\d+){3}$/.test(host)||/\.(example|test|invalid|local|localhost)$/.test(host)||/(^|\.)example\.(com|org|net)$/.test(host)){console.error('The release API must use a real HTTPS domain without embedded credentials or placeholders.');process.exit(1);}
try{const notices=JSON.parse(fs.readFileSync('assets/open-source-licenses.json','utf8'));const hash=crypto.createHash('sha256').update(fs.readFileSync('package-lock.json')).digest('hex');if(notices.lockHash!==hash||notices.reviewRequired.length||notices.scope!=='native-distributed')throw Error();}catch{console.error('Regenerate and verify native dependency license notices before building.');process.exit(1);}
console.log('Release API URL syntax and native license snapshot checked. Credentials, device QA and store readiness remain separate.');
