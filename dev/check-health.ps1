# Simple health check for local dev
$uri = "http://localhost:8082/api/health"
try {
    $r = Invoke-RestMethod -Uri $uri -Method Get -TimeoutSec 10
    Write-Host "Service status:" $r.status
    if ($r.db) { Write-Host "DB status:" $r.db }
} catch {
    Write-Host "Health check failed:" $_.Exception.Message
    exit 1
}
