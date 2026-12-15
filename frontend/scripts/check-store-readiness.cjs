const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const base=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).expo;
const app=require('../app.config.js')({config:base});
const eas=JSON.parse(fs.readFileSync(path.join(root,'eas.json'),'utf8'));
const profile=eas.build.production;
let blocked=0;
function check(ok,label,action){console.log(`${ok?'PASS':'BLOCKED'} ${label}${ok?'':': '+action}`);if(!ok)blocked++;}
const preflight=spawnSync(process.execPath,[path.join(__dirname,'check-mobile-release-config.cjs')],{encoding:'utf8',cwd:root,env:{...process.env,EAS_BUILD_PROFILE:'production',EXPO_PUBLIC_API_URL:profile.env?.EXPO_PUBLIC_API_URL||process.env.EXPO_PUBLIC_API_URL||''}});
check(preflight.status===0,'Release API syntax, icon and license notices',preflight.stderr.trim()||'Run the mobile release preflight.');
check(profile.distribution==='store'&&profile.android?.buildType==='app-bundle','Store distribution and Android AAB','Use the production store profile.');
check(profile.autoIncrement===true,'Build numbers increment on each production build','Enable production.autoIncrement.');
check(profile.env?.EXPO_PUBLIC_USER_TEST_FEEDBACK==='false','User testing overlay hidden in production','Set EXPO_PUBLIC_USER_TEST_FEEDBACK=false.');
check(Boolean(app.ios?.bundleIdentifier&&app.android?.package),'Store application identifiers','Set both application identifiers.');
const projectId=app.extra?.eas?.projectId||process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
check(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId||''),'EAS project linked','Run npx eas-cli@latest init using the intended Expo owner.');
let firebaseMatches=false;
try{const data=JSON.parse(fs.readFileSync(path.resolve(root,app.android.googleServicesFile),'utf8'));firebaseMatches=!data.private_key&&data.client?.some(c=>c.client_info?.android_client_info?.package_name===app.android.package);}catch{}
check(firebaseMatches,'Android Firebase client configuration for push','Provide the matching google-services.json locally or through the GOOGLE_SERVICES_JSON EAS file variable. FCM v1 server credentials are separate.');
console.log(`\n${blocked} local blocker(s). Manual checks remain: Apple/Google signing, APNs/FCM credentials, final native manifests, real-device QA, email/push delivery, store forms and review accounts.`);
console.log('This command does not access store consoles, send notifications, build, or publish an app. See ../docs/STORE-RELEASE.md.');
process.exitCode=blocked?1:0;
