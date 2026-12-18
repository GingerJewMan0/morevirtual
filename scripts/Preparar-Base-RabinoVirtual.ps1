$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ((git branch --show-current) -ne 'auditoria-estabilizacion') { throw 'Rama incorrecta' }
    $pg = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
    if (-not (Test-Path -LiteralPath $pg)) { throw 'psql no localizado' }
    Write-Host 'Se creara SOLO db_rabino_virtual_dev y rabino_virtual_dev.' -ForegroundColor Cyan
    Write-Host 'Primero escribe la clave del administrador postgres. Luego elige una clave distinta de al menos 15 caracteres para rabino_virtual_dev.'
    & $pg -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -f 'sql/preparar_desarrollo.sql'
    if ($LASTEXITCODE -ne 0) { throw 'Provision interrumpida. No repetir ni eliminar roles/bases hasta revisar la salida.' }
    Write-Host '[OK] Base y esquema de desarrollo preparados.' -ForegroundColor Green
} finally { Pop-Location }
