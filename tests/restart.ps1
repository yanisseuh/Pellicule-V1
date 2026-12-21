$ErrorActionPreference = 'Stop'
function Get-PelliculeSnapshot {
    $result = Get-Content -Raw tests/snapshot.php | docker compose exec -T pellicule php
    if ($LASTEXITCODE -ne 0 -or $result.Count -ne 5) { throw 'Lecture MySQL impossible' }
    return $result -join ''
}
$before = Get-PelliculeSnapshot
docker compose restart db pellicule
if ($LASTEXITCODE -ne 0) { throw 'Redemarrage impossible' }
docker compose up -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Demarrage impossible' }
if ($before -ne (Get-PelliculeSnapshot)) { throw 'Contenu MySQL different' }
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8082/connexion).StatusCode
Write-Output 'Redemarrage OK, contenu des cinq tables identique'
