$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$Src = Join-Path $Root "bridge\ApexilityTray.cs"
$Out = Join-Path $Root "Apexility.exe"

& $Csc /nologo /optimize+ /target:winexe /platform:x64 `
    /r:System.Windows.Forms.dll `
    /r:System.Drawing.dll `
    /r:System.Web.Extensions.dll `
    /out:$Out $Src

if ($LASTEXITCODE -ne 0) {
    throw "Compilation failed with exit code $LASTEXITCODE"
}

$SizeKB = [Math]::Round((Get-Item $Out).Length / 1KB, 1)
Write-Host "Compiled $Out ($SizeKB KB)" -ForegroundColor Green
