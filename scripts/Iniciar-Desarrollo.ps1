$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$previous = @{}
try {
    if ((git branch --show-current) -ne 'auditoria-estabilizacion') { throw 'Rama de desarrollo requerida' }
    if (-not (Test-Path 'dist/index.html')) { throw 'Ejecutar Validar-Proyecto.ps1 primero' }
    if (@(Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue).Count -gt 0) { throw 'Puerto 4173 ocupado' }
    $config = @{
        NODE_ENV='production'; PORT='4173'; RENDER='false';
        RABVIRTUAL_ENABLE_LIVE_AI='false'; RABVIRTUAL_LOCAL_MOCKS='true';
        RABVIRTUAL_ENABLE_AUTH='false'; RABVIRTUAL_DB_PASSWORD=$null;
        GEMINI_API_KEY='LOCAL_TEST_ONLY'; ELEVENLABS_API_KEY='LOCAL_TEST_ONLY';
        GOOGLE_API_KEY='LOCAL_TEST_ONLY'; API_KEY='LOCAL_TEST_ONLY'; NODE_OPTIONS=$null
    }
    foreach ($key in $config.Keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key,'Process') }
    foreach ($key in $config.Keys) { [Environment]::SetEnvironmentVariable($key,$config[$key],'Process') }
    Write-Host 'Servidor local: http://127.0.0.1:4173' -ForegroundColor Cyan
    Write-Host 'Verificar /api/health: status=ok, ai=disabled, mode=mock antes de usar' -ForegroundColor Yellow
    Write-Host 'Ctrl+C para detener. No usar datos personales en pruebas.'
    node --import tsx server.ts
    if ($LASTEXITCODE -ne 0) { throw "Servidor termino con codigo $LASTEXITCODE" }
} finally {
    foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key,$previous[$key],'Process') }
    Pop-Location
}
