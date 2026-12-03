const fs=require('node:fs'),{parseEnv}=require('node:util');
const filename=process.argv[2],local=process.argv.includes('--local');
if(!filename){console.error('Usage: node deploy/check-config.cjs <private-env-file> [--local]');process.exit(1);}
let config;try{config=parseEnv(fs.readFileSync(filename,'utf8'));}catch{console.error('Cannot read the environment file.');process.exit(1);}
const errors=[];const placeholder=v=>!v||/CHANGE_ME|your-domain|<[^>]+>/.test(v);
for(const key of ['DB_PASSWORD','DB_ROOT_PASSWORD','REDIS_PASSWORD'])if(placeholder(config[key])||config[key].length<16)errors.push(key+': set a unique password of at least 16 characters');
if(new Set(['DB_PASSWORD','DB_ROOT_PASSWORD','REDIS_PASSWORD'].map(k=>config[k])).size!==3)errors.push('Use different DB, root, and Redis passwords');
let url;try{url=new URL(config.PUBLIC_BASE_URL);}catch{errors.push('PUBLIC_BASE_URL: a valid HTTPS root URL is required');}
if(url&&(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||url.hostname!==config.PUBLIC_DOMAIN))errors.push('PUBLIC_BASE_URL must be the HTTPS root of PUBLIC_DOMAIN');
if(placeholder(config.PUBLIC_DOMAIN)||!local&&(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(config.PUBLIC_DOMAIN)||/localhost|\.example$|\.test$|^example\.(com|org|net)$/i.test(config.PUBLIC_DOMAIN)))errors.push('PUBLIC_DOMAIN: use an actual public domain you control');
if(config.BOOTSTRAP_ADMIN_EMAIL){for(const key of ['BOOTSTRAP_ADMIN_EMAIL','BOOTSTRAP_ADMIN_PASSWORD','BOOTSTRAP_ADMIN_NAME','BOOTSTRAP_ADMIN_NICKNAME'])if(placeholder(config[key]))errors.push(key+': required when bootstrap email is set');}
if(config.MAIL_HOST){for(const key of ['MAIL_USERNAME','MAIL_PASSWORD','MAIL_FROM'])if(placeholder(config[key]))errors.push(key+': complete the SMTP configuration');if(config.MAIL_SSL==='true'&&config.MAIL_STARTTLS!=='false')errors.push('For implicit SMTP SSL, set MAIL_STARTTLS=false');if(config.MAIL_SSL!=='true'&&config.MAIL_STARTTLS!=='true')errors.push('Enable SMTP SSL or required STARTTLS before production deployment');}
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('Deployment configuration syntax checked. Values were not printed. This does not certify legal, deletion, delivery, device QA, or store readiness.');
