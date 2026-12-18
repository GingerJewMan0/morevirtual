[CmdletBinding()]
param([switch]$IniciarServidor)
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$previous = @{}
try {
    if ((git branch --show-current) -ne 'auditoria-estabilizacion') { throw 'Rama incorrecta' }
    if (-not (Test-Path 'dist/index.html')) { throw 'Compilar primero con Validar-Proyecto.ps1' }
    if (@(Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue).Count -gt 0) { throw 'Puerto 4173 ocupado' }
    $secure = Read-Host 'Clave del rol rabino_virtual_dev (NO postgres)' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
    if ($password.Length -lt 15) { throw 'La clave de desarrollo debe tener al menos 15 caracteres' }
    $config = @{
        NODE_ENV='production'; PORT='4173'; RENDER='false';
        RABVIRTUAL_ENABLE_LIVE_AI='false'; RABVIRTUAL_LOCAL_MOCKS='true';
        RABVIRTUAL_ENABLE_AUTH='true'; RABVIRTUAL_DB_PASSWORD=$password;
        GEMINI_API_KEY='LOCAL_TEST_ONLY'; ELEVENLABS_API_KEY='LOCAL_TEST_ONLY';
        GOOGLE_API_KEY='LOCAL_TEST_ONLY'; API_KEY='LOCAL_TEST_ONLY'; NODE_OPTIONS=$null
    }
    foreach ($key in $config.Keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key,'Process') }
    foreach ($key in $config.Keys) { [Environment]::SetEnvironmentVariable($key,$config[$key],'Process') }
    $password = $null
    $config['RABVIRTUAL_DB_PASSWORD'] = $null
    Write-Host '===== PRUEBAS REALES DE AUTENTICACION LOCAL =====' -ForegroundColor Cyan
    node --import tsx --test tests/account-postgres.integration.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Pruebas PostgreSQL fallidas' }
    Write-Host '[OK] Autenticacion validada contra la base local. Sin publicar.' -ForegroundColor Green
    if ($IniciarServidor) {
        Write-Host 'Abrir http://127.0.0.1:4173 y entrar en Ajustes > Mi cuenta. Solo datos ficticios. Ctrl+C para detener.' -ForegroundColor Cyan
        node --import tsx server.ts
        if ($LASTEXITCODE -ne 0) { throw 'Servidor termino con error' }
    }
} finally {
    foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key,$previous[$key],'Process') }
    Pop-Location
}
