param(
 [Parameter(Mandatory=$true)][string]$EnvFile,
 [string]$Output='frontend/dist/small-server-validation/results.json'
)
$ErrorActionPreference='Stop'
$project='jc-small-validation'
$compose=@('compose','--project-name',$project,'--env-file',$EnvFile,'-f','deploy/compose.yml','-f','deploy/compose.small.yml','-f','deploy/tests/compose.small-smoke.yml','--profile','public')
function Compose-Output([string[]]$Arguments){$value=& docker @compose @Arguments;if($LASTEXITCODE -ne 0){throw 'Disposable Compose operation failed'};return $value}
$apiAddress=Compose-Output @('port','proxy','80')
if($apiAddress -notmatch '^127\.0\.0\.1:(\d+)$'){throw 'Local fixture address required'}
$baseUrl='http://'+$apiAddress
$emailLine=(Get-Content -LiteralPath $EnvFile|Where-Object {$_ -like 'BOOTSTRAP_ADMIN_EMAIL=*'})
$passwordLine=(Get-Content -LiteralPath $EnvFile|Where-Object {$_ -like 'BOOTSTRAP_ADMIN_PASSWORD=*'})
$email=$emailLine.Substring('BOOTSTRAP_ADMIN_EMAIL='.Length)
$password=$passwordLine.Substring('BOOTSTRAP_ADMIN_PASSWORD='.Length)
if(!$email.EndsWith('@example.test') -or $password -notmatch '^[A-F0-9]{48}$'){throw 'Generated disposable bootstrap fixture required'}
$token=$null
$metrics=[Collections.Generic.List[object]]::new()
try{
 $health=Invoke-RestMethod -Uri ($baseUrl+'/health/ready') -TimeoutSec 15
 if($health.status -ne 'UP'){throw 'Health check failed'}
 $session=Invoke-RestMethod -Uri ($baseUrl+'/api/auth/login') -Method Post -ContentType 'application/json' -Body (@{email=$email;password=$password}|ConvertTo-Json -Compress) -TimeoutSec 15
 $token=$session.accessToken
 if(!$token){throw 'No fixture session'}
 $client=[Net.Http.HttpClient]::new()
 $client.Timeout=[TimeSpan]::FromSeconds(15)
 $client.DefaultRequestHeaders.Authorization=[Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer',$token)
 $watch=[Diagnostics.Stopwatch]::StartNew()
 for($batch=0;$batch -lt 25;$batch++){
  $tasks=0..3|ForEach-Object {$client.GetAsync($baseUrl+'/api/service/profile')}
  [Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]$tasks)
  foreach($task in $tasks){$response=$task.Result;try{if([int]$response.StatusCode -ne 200){throw 'Authenticated read failed'}}finally{$response.Dispose()}}
 }
 $watch.Stop();$client.Dispose()
 $env:SMOKE_ADMIN_EMAIL=$email;$env:SMOKE_ADMIN_PASSWORD=$password
 & "$PSScriptRoot/../smoke-test.ps1" -ApiUrl $baseUrl -Output 'frontend/dist/small-server-validation/smoke.json'
 if(!$?){throw 'Smoke checks failed'}
 foreach($service in @('api','db','redis','proxy')){
  $id=Compose-Output @('ps','-q',$service)
  $state=(& docker inspect --format '{{json .State}}' $id)|ConvertFrom-Json
  $restarts=[int](& docker inspect --format '{{.RestartCount}}' $id)
  $limit=[long](& docker inspect --format '{{.HostConfig.Memory}}' $id)
  $current=[long](& docker exec $id cat /sys/fs/cgroup/memory.current)
  $peak=[long](& docker exec $id cat /sys/fs/cgroup/memory.peak)
  $events=& docker exec $id cat /sys/fs/cgroup/memory.events
  if($LASTEXITCODE -ne 0 -or $state.OOMKilled -or $restarts -ne 0 -or $events -notcontains 'oom_kill 0'){throw 'Container OOM/restart or metric check failed'}
  $metrics.Add([pscustomobject]@{service=$service;limitMiB=$limit/1MB;currentMiB=[Math]::Round($current/1MB,1);peakMiB=[Math]::Round($peak/1MB,1);oomKilled=$state.OOMKilled;restarts=$restarts})
 }
 $runtimeLine='SELECT @@max_connections,@@innodb_buffer_pool_size,@@performance_schema,@@temptable_max_ram;' | & docker @compose exec -T db sh -eu -c 'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql --user=root --batch --skip-column-names'
 if($LASTEXITCODE -ne 0 -or $runtimeLine -ne "30`t134217728`t0`t33554432"){throw 'Small-server MySQL settings were not applied'}
 [pscustomobject]@{scope='Local memory-limited containers; not a Lightsail VM or capacity guarantee';proxyReadiness='UP';authenticatedReads=100;concurrency=4;readBatchSeconds=[Math]::Round($watch.Elapsed.TotalSeconds,2);smokeChecks=13;mysqlRuntimeSettingsVerified=$true;containers=$metrics;currentTotalMiB=($metrics|Measure-Object currentMiB -Sum).Sum;limitTotalMiB=($metrics|Measure-Object limitMiB -Sum).Sum;passed=$true}|ConvertTo-Json -Depth 5|Set-Content -LiteralPath $Output -Encoding utf8
 Write-Output 'Passed: four memory-limited services, Caddy readiness, 100 authenticated reads, 13 smoke checks, no OOM/restarts.'
}finally{
 $token=$null;$password=$null;$session=$null;$env:SMOKE_ADMIN_PASSWORD=$null;$env:SMOKE_ADMIN_EMAIL=$null
}
