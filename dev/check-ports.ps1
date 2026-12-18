# Check whether processes are listening on 5173 and 5174 (frontend dev server)
$ports = @(5173, 5174)
foreach ($port in $ports) {
    try {
        $conns = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
        if ($conns -and $conns.Count -gt 0) {
            $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
            Write-Host "Port $port is listening by process id(s):" ($pids -join ', ')
            foreach ($p in $pids) {
                try {
                    $proc = Get-Process -Id $p -ErrorAction Stop
                    Write-Host "  Process ${p}:`tName=$($proc.ProcessName)`tPath=$($proc.Path)"
                } catch {
                    Write-Host "  Process ${p} not found"
                }
            }
        } else {
            Write-Host "Port $port is NOT listening"
        }
    } catch {
        Write-Host "Port check for $port failed:" $_.Exception.Message
    }
}
