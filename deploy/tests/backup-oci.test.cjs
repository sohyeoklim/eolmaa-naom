// Control-flow tests with isolated transport adapters. Actual MySQL recovery is
// covered by the Docker fixture and by restore-drill.sh on the deployment host.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'/bin/bash';
const posix=p=>p.replace(/\\/g,'/').replace(/^([A-Za-z]):/,(_,drive)=>'/'+drive.toLowerCase());
function fixture(){
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'jc-backup-oci-'));
 const bin=path.join(work,'bin'),backups=path.join(work,'backups'),remote=path.join(work,'remote'),log=path.join(work,'calls');
 fs.mkdirSync(bin);fs.mkdirSync(backups);fs.mkdirSync(remote);fs.writeFileSync(path.join(work,'fixture.env'),'');
 function script(name,body){fs.writeFileSync(path.join(bin,name),'#!/bin/sh\nset -eu\n'+body+'\n',{mode:0o755});}
 script('flock',': # Lock transport is exercised with real flock by the Linux Docker fixture.');
 script('docker',`printf 'docker %s\\n' "$*" >> "$FIXTURE_LOG"
if [ "$1" = container ] || [ "$1" = volume ]; then
  [ "\${FIXTURE_COLLISION:-}" = 1 ] || exit 1
  if [ "\${3:-}" = --format ]; then printf 'preexisting\\n'; fi
  exit 0
fi
[ "$1" = compose ] || exit 90
printf 'CREATE TABLE fixture(id INT); INSERT INTO fixture VALUES (7);\\n'`);
 script('oci',`printf 'oci %s\\n' "$*" >> "$FIXTURE_LOG"
file= name= verified=0 immutable=0
while [ "$#" -gt 0 ]; do
 case "$1" in
  --file) file=$2; shift 2;;
  --name) name=$2; shift 2;;
  --verify-checksum) verified=1; shift;;
  --no-overwrite) immutable=1; shift;;
  *) shift;;
 esac
done
[ "$verified$immutable" = 11 ] && [ -f "$file" ] || exit 91
[ "\${FIXTURE_UPLOAD_FAIL:-}" != archive ] || exit 1
if [ "\${FIXTURE_UPLOAD_FAIL:-}" = checksum ]; then case "$name" in *.sha256) exit 1;; esac; fi
cp "$file" "$FIXTURE_REMOTE/$(basename "$file")"`);
 script('aws',`printf 'aws %s\\n' "$*" >> "$FIXTURE_LOG"
cp "$3" "$FIXTURE_REMOTE/$(basename "$3")"`);
 const common={...process.env,FIXTURE_BIN:posix(bin),FIXTURE_LOG:posix(log),FIXTURE_REMOTE:posix(remote),
  BACKUP_S3_URI:'',BACKUP_OCI_BUCKET:'fixtures',BACKUP_OCI_NAMESPACE:'test-namespace',BACKUP_OCI_REGION:'ap-tokyo-1',BACKUP_OCI_PREFIX:'jeongchongmu',BACKUP_OCI_CLI:'oci',BACKUP_RETENTION_DAYS:'7'};
 function run(script,args=[],extra={}){
  return spawnSync(bash,['--noprofile','--norc','-c','export PATH="$FIXTURE_BIN:$PATH"; exec /bin/sh "$@"','fixture',posix(path.join(root,script)),...args.map(posix)],{env:{...common,...extra},encoding:'utf8',timeout:15000});
 }
 function backup(extra={}){return run('deploy/backup-db.sh',[path.join(work,'fixture.env'),backups],extra);}
 function old(){const p=path.join(backups,'jeongchongmu-old.sql.gz');fs.writeFileSync(p,'old');fs.utimesSync(p,new Date('2000-01-01'),new Date('2000-01-01'));return p;}
 function archive(content=Buffer.from('trusted fixture'),validHash=true){const p=path.join(work,'fixture.sql.gz');fs.writeFileSync(p,content);fs.writeFileSync(p+'.sha256',(validHash?crypto.createHash('sha256').update(content).digest('hex'):'0'.repeat(64))+'  fixture.sql.gz\n');return p;}
 return {work,backups,remote,backup,run,old,archive,calls:()=>fs.existsSync(log)?fs.readFileSync(log,'utf8'):'',close:()=>fs.rmSync(work,{recursive:true,force:true})};
}
function check(name,fn){test(name,()=>{const f=fixture();try{fn(f);}finally{f.close();}});}
check('OCI sends the archive and checksum using instance identity and preserves checksum integrity',f=>{
 const result=f.backup();assert.equal(result.status,0,result.stderr);
 const files=fs.readdirSync(f.remote);assert.equal(files.length,2);
 const archive=files.find(name=>name.endsWith('.gz'));const data=fs.readFileSync(path.join(f.remote,archive));
 assert.match(zlib.gunzipSync(data).toString(),/INSERT INTO fixture VALUES \(7\)/);
 assert.equal(fs.readFileSync(path.join(f.remote,archive+'.sha256'),'utf8').split(' ')[0],crypto.createHash('sha256').update(data).digest('hex'));
 assert.match(f.calls(),/--auth instance_principal --region ap-tokyo-1/);
 assert.match(f.calls(),/--no-overwrite --verify-checksum/);
});
for(const stage of ['archive','checksum'])check('OCI '+stage+' upload failure retains older local backups',f=>{
 const old=f.old();const result=f.backup({FIXTURE_UPLOAD_FAIL:stage});assert.notEqual(result.status,0);
 assert.ok(fs.existsSync(old));assert.equal(fs.readdirSync(f.remote).length,stage==='archive'?0:1);
 assert.ok(!result.stdout.includes('Backup complete:'));
});
check('partial OCI settings fail before the dump begins',f=>{const result=f.backup({BACKUP_OCI_NAMESPACE:''});assert.notEqual(result.status,0);assert.equal(f.calls(),'');});
check('conflicting S3 and OCI destinations fail before the dump begins',f=>{const result=f.backup({BACKUP_S3_URI:'s3://fixture/backups'});assert.notEqual(result.status,0);assert.equal(f.calls(),'');});
check('missing OCI CLI fails before the dump begins',f=>{const result=f.backup({BACKUP_OCI_CLI:'/not-installed/oci'});assert.notEqual(result.status,0);assert.equal(f.calls(),'');});
check('existing S3 backup mode still transfers both files',f=>{const result=f.backup({BACKUP_S3_URI:'s3://fixture/backups',BACKUP_OCI_BUCKET:'',BACKUP_OCI_NAMESPACE:'',BACKUP_OCI_REGION:''});assert.equal(result.status,0,result.stderr);assert.equal(fs.readdirSync(f.remote).length,2);});
check('local-only mode still succeeds without an external CLI',f=>{const result=f.backup({BACKUP_OCI_BUCKET:'',BACKUP_OCI_NAMESPACE:'',BACKUP_OCI_REGION:'',BACKUP_OCI_CLI:'/not-installed/oci'});assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Local backup only/);});
check('restore drill rejects a changed archive before any Docker action',f=>{const archive=f.archive(zlib.gzipSync('fixture'),false);const result=f.run('deploy/restore-drill.sh',[archive]);assert.notEqual(result.status,0);assert.match(result.stderr,/Checksum mismatch/);assert.equal(f.calls(),'');});
check('restore drill rejects corrupt gzip before any Docker action',f=>{const archive=f.archive();const result=f.run('deploy/restore-drill.sh',[archive]);assert.notEqual(result.status,0);assert.equal(f.calls(),'');});
check('restore drill refuses existing resource names and does not remove them',f=>{const archive=f.archive(zlib.gzipSync('fixture'));const result=f.run('deploy/restore-drill.sh',[archive],{FIXTURE_COLLISION:'1'});assert.notEqual(result.status,0);assert.match(result.stderr,/already exists/);assert.ok(!f.calls().includes(' rm '));});
