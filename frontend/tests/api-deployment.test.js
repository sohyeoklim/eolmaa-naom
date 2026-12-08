const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const script=path.resolve(__dirname,'../../deploy/deploy-api.sh');
const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash';
const revision='a'.repeat(40),jar='backend/build/libs/jeongchongmu-api-0.1.0.jar';
const shellPath=value=>value.replaceAll('\\','/');

function fixture(mode='') {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'jc-api-deploy-')),release=path.join(directory,'.deploy-incoming/current'),bin=path.join(directory,'bin'),log=path.join(directory,'commands.log');
  const write=(file,body)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,body,{mode:0o755});};
  write(path.join(directory,'.env.production'),'private-fixture-environment');
  write(path.join(directory,jar),'old-api');write(path.join(directory,'backend/Dockerfile'),'old-dockerfile');
  write(path.join(directory,'backend/.dockerignore'),'old-dockerignore');
  write(path.join(directory,'deploy/compose.yml'),'existing compose');write(path.join(directory,'deploy/compose.small.yml'),'existing limits');
  write(path.join(directory,'.deploy-incoming/old/compose.release.yml'),'old release');
  write(path.join(directory,'deploy/backup-db.sh'),'#!/bin/sh\nprintf "backup\\n" >> "$FIXTURE_LOG"\n[ "$FIXTURE_MODE" != backup-failure ]\n');
  write(path.join(release,jar),'new-api');write(path.join(release,'backend/Dockerfile'),'new-dockerfile');
  write(path.join(release,'backend/.dockerignore'),'new-dockerignore');write(path.join(release,'deploy-api.sh'),fs.readFileSync(script,'utf8'));
  const files=[jar,'backend/Dockerfile','backend/.dockerignore','deploy-api.sh'];
  write(path.join(release,'SHA256SUMS'),files.map(file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(release,file))).digest('hex')+'  '+file).join('\n')+'\n');
  write(path.join(bin,'docker'),`#!/usr/bin/env bash
set -eu
printf 'docker %s\n' "$*" >> "$FIXTURE_LOG"
case "$1" in
  ps) printf 'api-old\n';;
  inspect)
    case "$3" in
      *Config.Labels*) printf '%s/deploy/compose.yml,%s/deploy/compose.small.yml,%s/.deploy-incoming/old/compose.release.yml\n' "$FIXTURE_APP" "$FIXTURE_APP" "$FIXTURE_APP";;
      *State.Health*) if [[ "$FIXTURE_MODE" == unhealthy ]];then printf 'unhealthy\n';else printf 'healthy\n';fi;;
      *) printf 'sha256:old-image\n';;
    esac;;
  build) [[ "$FIXTURE_MODE" != build-failure ]];;
  compose)
    case " $* " in
      *' ps -q api '*) printf 'api-new\n';;
      *' logs '*) printf 'fixture startup failed\n';;
    esac;;
esac
`);
  write(path.join(bin,'curl'),'#!/usr/bin/env bash\nprintf "public-health\\n" >> "$FIXTURE_LOG"\n[[ "$FIXTURE_MODE" != public-failure ]] || exit 22\nprintf \'{"status":"UP"}\\n\'\n');
  // The Windows adapter supplies flock/chown; production uses the real Ubuntu tools.
  write(path.join(bin,'flock'),'#!/bin/sh\nexit 0\n');write(path.join(bin,'chown'),'#!/bin/sh\nexit 0\n');
  return {directory,release,log,
    corrupt(){fs.appendFileSync(path.join(release,jar),'corrupt');},
    run(){return spawnSync(bash,['--noprofile','--norc','-c','fixture_bin=$(cd -- "$FIXTURE_BIN" && pwd); export PATH="$fixture_bin:$PATH"; fixture_script=$1; shift; source "$fixture_script"','deployment-fixture',shellPath(script),shellPath(release),revision,shellPath(directory)],{encoding:'utf8',timeout:15000,env:{...process.env,FIXTURE_BIN:shellPath(bin),FIXTURE_MODE:mode,FIXTURE_APP:shellPath(directory),FIXTURE_LOG:shellPath(log)}});},
    commands(){return fs.existsSync(log)?fs.readFileSync(log,'utf8'):'';},
    cleanup(){fs.rmSync(directory,{recursive:true,force:true});},
  };
}

test('API deployment preserves live Compose overrides and environment, backs up first and promotes only a healthy release',()=>{
  const f=fixture();try{
    const result=f.run();assert.equal(result.status,0,result.stdout+result.stderr);
    const commands=f.commands(),up=commands.split('\n').find(line=>line.includes(' up -d '));
    assert.match(up,/compose\.small\.yml/);assert.doesNotMatch(up,/\.deploy-incoming\/old\//);
    assert.ok(commands.indexOf('backup\n')<commands.indexOf(' up -d '));
    assert.match(up,/--no-deps --no-build api/);assert.match(commands,/public-health/);
    assert.equal(fs.readFileSync(path.join(f.directory,jar),'utf8'),'new-api');
    assert.equal(fs.readFileSync(path.join(f.directory,'.env.production'),'utf8'),'private-fixture-environment');
    assert.match(fs.readFileSync(path.join(f.directory,'.last-deployment'),'utf8'),new RegExp(revision));
  }finally{f.cleanup();}
});

test('a damaged upload is rejected before any Docker work or modification of the old API',()=>{
  const f=fixture();try{f.corrupt();const result=f.run();assert.notEqual(result.status,0);assert.equal(f.commands(),'');assert.equal(fs.readFileSync(path.join(f.directory,jar),'utf8'),'old-api');}finally{f.cleanup();}
});

for(const mode of ['build-failure','backup-failure'])test(`${mode} leaves the running API and original JAR untouched`,()=>{
  const f=fixture(mode);try{const result=f.run();assert.notEqual(result.status,0);assert.doesNotMatch(f.commands(),/ up -d /);assert.equal(fs.readFileSync(path.join(f.directory,jar),'utf8'),'old-api');}finally{f.cleanup();}
});

for(const mode of ['unhealthy','public-failure'])test(`${mode} fails deployment without promoting files or automatically restoring the database`,()=>{
  const f=fixture(mode);try{const result=f.run();assert.notEqual(result.status,0);assert.equal(fs.readFileSync(path.join(f.directory,jar),'utf8'),'old-api');assert.equal(fs.existsSync(path.join(f.directory,'.last-deployment')),false);assert.doesNotMatch(f.commands(),/restore|down|--volumes/);}finally{f.cleanup();}
});
