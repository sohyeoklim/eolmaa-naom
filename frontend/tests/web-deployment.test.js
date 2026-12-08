const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const script=path.resolve(__dirname,'../../deploy/deploy-web.sh');
const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash';
const revision='b'.repeat(40),shellPath=value=>value.replaceAll('\\','/');

function fixture(mode='',existing=true){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'jc-web-deploy-')),release=path.join(directory,'.deploy-incoming/web-current'),bin=path.join(directory,'bin'),log=path.join(directory,'commands.log');
  const write=(file,body)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,body,{mode:0o755});};
  write(path.join(directory,'.env.production'),'private-environment');
  write(path.join(directory,'deploy/Caddyfile'),'existing API Caddyfile');
  write(path.join(directory,'deploy/compose.yml'),'base compose');
  write(path.join(directory,'deploy/compose.small.yml'),'existing limits');
  write(path.join(directory,'backend/build/libs/app.jar'),'existing API');
  write(path.join(directory,'web/shared/_expo/old-hash.js'),'old asset');
  if(existing){
    write(path.join(directory,'deploy/Caddyfile.web'),'old web config');
    write(path.join(directory,'deploy/compose.web.yml'),'old web mounts');
    write(path.join(directory,'web/releases/old/index.html'),'old web');
    fs.symlinkSync(path.join(directory,'web/releases/old'),path.join(directory,'web/current'),process.platform==='win32'?'junction':'dir');
  }
  for(const file of ['Caddyfile.web','compose.web.yml','deploy-web.sh'])write(path.join(release,file),fs.readFileSync(path.join(script,'..',file),'utf8'));
  write(path.join(release,'web/index.html'),'new web');
  write(path.join(release,'web/deployment.json'),JSON.stringify({commit:revision}));
  write(path.join(release,'web/_expo/new-hash.js'),'new asset');
  const files=['Caddyfile.web','compose.web.yml','deploy-web.sh','web/index.html','web/deployment.json','web/_expo/new-hash.js'];
  write(path.join(release,'SHA256SUMS'),files.map(file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(release,file))).digest('hex')+'  '+file).join('\n')+'\n');
  write(path.join(bin,'docker'),`#!/usr/bin/env bash
set -eu
printf 'docker %s\n' "$*" >> "$FIXTURE_LOG"
case "$1" in
  ps) printf 'proxy-old\n';;
  inspect)
    case "$3" in
      *Config.Labels*)
        printf '%s/deploy/compose.yml,%s/deploy/compose.small.yml' "$FIXTURE_APP" "$FIXTURE_APP"
        if [[ -f "$FIXTURE_APP/deploy/compose.web.yml" ]];then printf ',%s/deploy/compose.web.yml' "$FIXTURE_APP";fi
        printf '\n';;
      *Config.Env*) printf 'PUBLIC_DOMAIN=api.jeongchongmu.app\n';;
    esac;;
  run) [[ "$FIXTURE_MODE" != invalid-caddy ]];;
esac
`);
  write(path.join(bin,'curl'),`#!/usr/bin/env bash
printf 'curl %s\n' "$*" >> "$FIXTURE_LOG"
if [[ "$*" == *deployment.json* ]];then
  if [[ "$FIXTURE_MODE" == wrong-release ]];then printf 'old release';else printf '{"commit":"${revision}"}';fi
fi
[[ "$FIXTURE_MODE" != public-failure ]] || exit 22
if [[ "$FIXTURE_MODE" == new-api-failure && "$*" == *https://api.eolmaa.com/health/ready* ]];then exit 22;fi
`);
  write(path.join(bin,'flock'),'#!/bin/sh\nexit 0\n');
  if(process.platform==='win32'){
    // Junction adapters let Windows exercise the Bash flow; Ubuntu uses native atomic ln/mv.
    write(path.join(directory,'link-adapter.cjs'),`
const fs=require('node:fs'),path=require('node:path');
const [operation,...args]=process.argv.slice(2),[source,destination]=args.slice(-2);
if(operation==='ln')fs.symlinkSync(path.resolve(path.dirname(destination),source),destination,'junction');
else {try{if(fs.lstatSync(destination).isSymbolicLink())fs.unlinkSync(destination);}catch(e){if(e.code!=='ENOENT')throw e;}fs.renameSync(source,destination);}
`);
    for(const op of ['ln','mv'])write(path.join(bin,op),`#!/bin/sh\nnode "$FIXTURE_LINK_ADAPTER" ${op} "$@"\n`);
  }
  return {directory,release,
    corrupt(){fs.appendFileSync(path.join(release,'web/index.html'),'broken');},
    run(){return spawnSync(bash,['--noprofile','--norc','-c','fixture_bin=$(cd -- "$FIXTURE_BIN" && pwd); export PATH="$fixture_bin:$PATH"; fixture_script=$1; shift; source "$fixture_script"','web-fixture',shellPath(script),shellPath(release),revision,shellPath(directory)],{encoding:'utf8',timeout:15000,env:{...process.env,FIXTURE_BIN:shellPath(bin),FIXTURE_MODE:mode,FIXTURE_APP:shellPath(directory),FIXTURE_LOG:shellPath(log),FIXTURE_LINK_ADAPTER:shellPath(path.join(directory,'link-adapter.cjs'))}});},
    commands(){return fs.existsSync(log)?fs.readFileSync(log,'utf8'):'';},
    cleanup(){fs.rmSync(directory,{recursive:true,force:true});},
  };
}

for(const existing of [false,true])test(`web deployment ${existing?'updates':'installs'} only the proxy, keeps API settings and old assets`,()=>{
  const f=fixture('',existing);try{
    const result=f.run();assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(fs.readFileSync(path.join(f.directory,'web/current/index.html'),'utf8'),'new web');
    assert.equal(fs.readFileSync(path.join(f.directory,'web/shared/_expo/old-hash.js'),'utf8'),'old asset');
    assert.equal(fs.readFileSync(path.join(f.directory,'web/shared/_expo/new-hash.js'),'utf8'),'new asset');
    assert.equal(fs.readFileSync(path.join(f.directory,'deploy/Caddyfile'),'utf8'),'existing API Caddyfile');
    assert.equal(fs.readFileSync(path.join(f.directory,'.env.production'),'utf8'),'private-environment');
    const commands=f.commands();assert.match(commands,/compose\.small\.yml.*--no-deps --force-recreate proxy/);
    assert.doesNotMatch(commands,/ up .* api| down |backup|gradle/);
    assert.match(commands,/\/account\/admin/);assert.match(commands,/api\.jeongchongmu\.app\/health\/ready/);
    assert.match(commands,/https:\/\/eolmaa\.com\/deployment\.json/);
    assert.match(commands,/https:\/\/api\.eolmaa\.com\/health\/ready/);
    assert.match(fs.readFileSync(path.join(f.directory,'.last-web-deployment'),'utf8'),new RegExp(revision));
  }finally{f.cleanup();}
});

test('damaged web uploads are rejected before changing the running proxy',()=>{
  const f=fixture();try{f.corrupt();const result=f.run();assert.notEqual(result.status,0);assert.equal(f.commands(),'');assert.equal(fs.readFileSync(path.join(f.directory,'web/current/index.html'),'utf8'),'old web');}finally{f.cleanup();}
});

test('invalid Caddy configuration leaves the current release untouched',()=>{
  const f=fixture('invalid-caddy');try{const result=f.run();assert.notEqual(result.status,0);assert.doesNotMatch(f.commands(),/ up /);assert.equal(fs.readFileSync(path.join(f.directory,'web/current/index.html'),'utf8'),'old web');}finally{f.cleanup();}
});

for(const mode of ['public-failure','wrong-release','new-api-failure'])for(const existing of [true,false])test(`${mode} restores ${existing?'the old web version':'the original API-only proxy'}`,()=>{
  const f=fixture(mode,existing);try{
    const result=f.run();assert.notEqual(result.status,0);
    if(existing){assert.equal(fs.readFileSync(path.join(f.directory,'web/current/index.html'),'utf8'),'old web');assert.equal(fs.readFileSync(path.join(f.directory,'deploy/Caddyfile.web'),'utf8'),'old web config');}
    else{assert.equal(fs.existsSync(path.join(f.directory,'web/current')),false);assert.equal(fs.existsSync(path.join(f.directory,'deploy/compose.web.yml')),false);}
    assert.equal(fs.existsSync(path.join(f.directory,'.last-web-deployment')),false);
    assert.equal(f.commands().split('\n').filter(line=>line.includes(' up -d ')).length,2);
  }finally{f.cleanup();}
});
