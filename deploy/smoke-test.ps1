param([Parameter(Mandatory=$true)][string]$ApiUrl,[string]$Output='dist/deployment-smoke-results.json')
$ErrorActionPreference='Stop'
$address=[Uri]$ApiUrl
if($address.Host -notin @('localhost','127.0.0.1')){throw 'This mutation test is for a disposable local server only.'}
if(!$env:SMOKE_ADMIN_EMAIL.EndsWith('@example.test') -or !$env:SMOKE_ADMIN_PASSWORD){throw 'Use the isolated example.test bootstrap fixture only.'}
$results=[Collections.Generic.List[object]]::new()
$sessionToken=$null
function Call-Api([string]$Path,[object]$Body=$null,[bool]$Authenticated=$false){
 $params=@{Uri=($ApiUrl.TrimEnd('/')+$Path);SkipHttpErrorCheck=$true;TimeoutSec=15;Method='GET';Headers=@{}}
 if($null -ne $Body){$params.Method='POST';$params.ContentType='application/json';$params.Body=ConvertTo-Json -InputObject $Body -Compress -Depth 10}
 if($Authenticated){$params.Headers.Authorization='Bearer '+$script:sessionToken}
 return Invoke-WebRequest @params
}
function Check([string]$Name,[bool]$Passed){$results.Add([pscustomobject]@{test=$Name;passed=$Passed});if(!$Passed){throw ('Smoke test failed: '+$Name)}}
try{
 $r=Call-Api '/health/ready';Check 'MySQL and password-protected Redis readiness' ($r.StatusCode -eq 200)
 $r=Call-Api '/api/service/profile';Check 'Unauthenticated profile rejected' ($r.StatusCode -eq 401)
 $r=Call-Api '/api/auth/login' @{email=$env:SMOKE_ADMIN_EMAIL;password=$env:SMOKE_ADMIN_PASSWORD};Check 'Explicit bootstrap operator login' ($r.StatusCode -eq 200)
 $script:sessionToken=($r.Content|ConvertFrom-Json).accessToken
 $r=Call-Api '/api/service/admin/readiness' $null $true;$readiness=$r.Content|ConvertFrom-Json
 Check '14+ and account deletion implemented; release still requires operational checks' ($r.StatusCode -eq 200 -and !$readiness.ready -and $readiness.checks.agePolicyFourteen -and $readiness.checks.actualAccountDeletionImplemented)
 $r=Call-Api '/api/service/admin/queue?section=tickets&limit=30' $null $true;Check 'Authenticated administrative cursor queue' ($r.StatusCode -eq 200 -and ($r.Content|ConvertFrom-Json).limit -eq 30)
 $image='iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAE0lEQVR4AWNk+M/wnwEImBigAAAeGAIC+2aUPwAAAABJRU5ErkJggg=='
 $r=Call-Api '/api/service/profile/image' @{image=$image} $true;Check 'Rootless container decodes and stores a PNG' ($r.StatusCode -eq 200)
 $r=Call-Api '/api/service/profile' $null $true;Check 'Stored image can be read by owner' (($r.Content|ConvertFrom-Json).image.StartsWith('data:image/png;base64,'))
 $r=Call-Api '/api/service/profile/image' @{image=$null} $true;Check 'Profile image removal' ($r.StatusCode -eq 200)
 $r=Call-Api '/public/privacy';Check 'Public privacy draft includes final 14+ decision' ($r.StatusCode -eq 200 -and $r.Content.Contains('만 14세 이상'))
 $r=Call-Api '/api/service/guardian/request' @{};Check 'Removed guardian endpoint unavailable' ($r.StatusCode -eq 404)
 $r=Call-Api '/api/auth/register' @{email='unused-child@example.test';password='fixture1234';fullName='Fixture';nickname='Fixture';ageConfirmed=$true;consents=@()};Check 'Unpublished legal policies keep public registration unavailable' ($r.StatusCode -eq 503)
 $r=Call-Api '/api/service/deletion' @{password=$env:SMOKE_ADMIN_PASSWORD;confirmed=$true;successors=@{}} $true;Check 'Account deletion completes for an operator with no shared members' ($r.StatusCode -eq 200 -and ($r.Content|ConvertFrom-Json).status -eq 'completed')
 $r=Call-Api '/api/auth/logout' @{} $true;Check 'Deleted session logout is harmless' ($r.StatusCode -in @(204,401))
 $r=Call-Api '/api/service/profile' $null $true;Check 'Revoked token cannot read profile' ($r.StatusCode -eq 401)
}finally{
 if($script:sessionToken){try{[void](Call-Api '/api/auth/logout' @{} $true)}catch{}}
 $script:sessionToken=$null
 [pscustomobject]@{scope='Disposable local production-image smoke test, not public deployment';tests=$results;passed=($results|Where-Object passed).Count;failed=($results|Where-Object {!$_.passed}).Count}|ConvertTo-Json -Depth 6|Set-Content -LiteralPath $Output -Encoding utf8
}
Write-Output ('Passed '+$results.Count+' local production-image smoke checks.')
