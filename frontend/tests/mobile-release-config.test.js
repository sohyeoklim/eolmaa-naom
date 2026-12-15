const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {storeIconError}=require('../scripts/check-mobile-release-config.cjs');
function run(url,profile='production'){return spawnSync(process.execPath,['scripts/check-mobile-release-config.cjs'],{encoding:'utf8',env:{...process.env,EAS_BUILD_PROFILE:profile,EXPO_PUBLIC_API_URL:url}});}
test('production build rejects missing, loopback and credential-bearing API URLs without echoing secrets',()=>{for(const url of ['','http://127.0.0.1:8080','https://172.16.0.1','https://foo.example.com','https://api.release-fixture.net/wrong-prefix','https://user:private-password@api.release-fixture.net']){const result=run(url);assert.equal(result.status,1);assert.equal(result.stderr.includes('private-password'),false);}});
test('release syntax permits a public HTTPS API with verified notices and does not block local development',()=>{assert.equal(run('https://api.release-fixture.net').status,0);assert.equal(run('','development').status,0);});

test('store preflight accepts the opaque store icon and rejects the original rectangular mascot',()=>{
 assert.equal(storeIconError(fs.readFileSync(path.join(__dirname,'../assets/store-icon.png'))),null);
 assert.match(storeIconError(fs.readFileSync(path.join(__dirname,'../assets/eolmaa-mascot.png'))),/1024/);
});
test('store preflight rejects alpha channels, truncated PNGs and transparency chunks',()=>{
 const icon=fs.readFileSync(path.join(__dirname,'../assets/store-icon.png'));
 const alpha=Buffer.from(icon);alpha[25]=6;assert.match(storeIconError(alpha),/alpha/);
 assert.match(storeIconError(icon.subarray(0,icon.length-12)),/Invalid/);
 const transparency=Buffer.alloc(18);transparency.writeUInt32BE(6,0);transparency.write('tRNS',4,'ascii');
 assert.match(storeIconError(Buffer.concat([icon.subarray(0,33),transparency,icon.subarray(33)])),/transparency/);
});
