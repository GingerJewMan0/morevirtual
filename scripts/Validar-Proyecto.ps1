[CmdletBinding()]
param([switch]$AuditarDependencias)
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ((git branch --show-current) -ne 'auditoria-estabilizacion') { throw 'Rama de desarrollo requerida' }
    if (@(Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue).Count -gt 0) { throw 'Detener servidor de pruebas antes de compilar' }
    Write-Host "`n===== TYPESCRIPT =====" -ForegroundColor Cyan
    npm run lint
    if ($LASTEXITCODE -ne 0) { throw 'Error TypeScript' }
    Write-Host "`n===== COMPILACION =====" -ForegroundColor Cyan
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Error compilacion' }
    Write-Host "`n===== PRUEBAS AUTOMATIZADAS =====" -ForegroundColor Cyan
    $tests = @(Get-ChildItem 'tests' -Recurse -File -Filter '*.test.cjs' | Sort-Object FullName | ForEach-Object { $_.FullName })
    if ($tests.Count -lt 14) { throw 'Faltan archivos de pruebas' }
    Write-Host "Archivos de pruebas: $($tests.Count)"
    node --experimental-strip-types --test @tests
    if ($LASTEXITCODE -ne 0) { throw 'Pruebas fallidas' }
    git diff --check
    if ($LASTEXITCODE -ne 0) { throw 'Error en diff' }
    git diff --cached --check
    if ($LASTEXITCODE -ne 0) { throw 'Error en diff preparado' }
    if ($AuditarDependencias) {
        Write-Host "`n===== AUDITORIA NPM (requiere internet) =====" -ForegroundColor Cyan
        npm audit --audit-level=low
        if ($LASTEXITCODE -ne 0) { throw 'Auditoria requiere revision; no se aplicaron correcciones automaticas' }
    }
    git status --short --branch
    Write-Host '[OK] Validacion completa; sin commit ni despliegue' -ForegroundColor Green
} finally { Pop-Location }
