# Dot-source from PowerShell. Creates credentials once for a NEW volume.
param([int]$MysqlPort = 3306, [int]$ApiPort = 8080)
$demoPath = Join-Path $PSScriptRoot '.env.demo'
if (!(Test-Path -LiteralPath $demoPath)) {
    function New-CampusRandom {
        $bytes = New-Object byte[] 36
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        [Convert]::ToBase64String($bytes)
    }
    @(
        'DB_USERNAME=campus_runtime'
        'DB_MIGRATION_USERNAME=campus_migration'
        "DB_PASSWORD=$(New-CampusRandom)"
        "DB_MIGRATION_PASSWORD=$(New-CampusRandom)"
        "MYSQL_ROOT_PASSWORD=$(New-CampusRandom)"
        "JWT_SECRET=$(New-CampusRandom)"
    ) | Set-Content -LiteralPath $demoPath -Encoding ascii -ErrorAction Stop
}
Get-Content -LiteralPath $demoPath | ForEach-Object {
    if ($_ -match '^(DB_USERNAME|DB_MIGRATION_USERNAME|DB_PASSWORD|DB_MIGRATION_PASSWORD|JWT_SECRET)=(.+)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
$env:MYSQL_PORT = "$MysqlPort"
$env:PORT = "$ApiPort"
$env:SPRING_PROFILES_ACTIVE = 'demo'
