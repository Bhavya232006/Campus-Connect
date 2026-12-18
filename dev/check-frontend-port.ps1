# Check whether a process is listening on port 5173 (frontend dev server)
$port = 5173
try {
    $conns = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    if ($conns -and $conns.Count -gt 0) {
        $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
        Write-Host "Port $port is listening by process id(s):" ($pids -join ', ')
        foreach ($pid in $pids) {
            try {
                $proc = Get-Process -Id $pid -ErrorAction Stop
                Write-Host "Process $pid:" $proc.ProcessName
            } catch {
                Write-Host "Process $pid not found"
            }
        }
        exit 0
    } else {
        Write-Host "No process is listening on port $port"
        exit 1
    }
} catch {
    Write-Host "Port check failed:" $_.Exception.Message
    exit 2
}