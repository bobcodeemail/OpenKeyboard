$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DistDir = Join-Path $Root 'dist'
$StageDir = Join-Path $env:TEMP ("Apexility_" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
$PackDir = Join-Path $StageDir 'Apexility'
$ZipPath = Join-Path $DistDir 'Apexility-Windows-Portable.zip'

if (-not (Test-Path $DistDir)) { New-Item -ItemType Directory -Path $DistDir -Force | Out-Null }
if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }

New-Item -ItemType Directory -Path $PackDir -Force | Out-Null

# Copy only clean runtime files (no dist/, no .git/, no temp files)
$Items = @('index.html', 'serve.ps1', 'start.bat', 'README.md', 'styles', 'src')
foreach ($item in $Items) {
    $srcPath = Join-Path $Root $item
    if (Test-Path $srcPath) {
        Copy-Item -Path $srcPath -Destination $PackDir -Recurse -Force
    }
}

Compress-Archive -Path $PackDir -DestinationPath $ZipPath -CompressionLevel Optimal
Remove-Item -Recurse -Force $StageDir -ErrorAction SilentlyContinue

$SizeKB = [Math]::Round((Get-Item $ZipPath).Length / 1KB, 1)
Write-Host "Built portable release: $ZipPath ($SizeKB KB)" -ForegroundColor Green
