$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$Src = Join-Path $Root "bridge\ApexilityTray.cs"
$Out = Join-Path $Root "Apexility.exe"

# Embed all web UI assets directly into Apexility.exe for a true single-file standalone executable!
$Assets = @(
    @("index.html",                        "web.index.html"),
    @("styles\main.css",                   "web.styles.main.css"),
    @("src\app.js",                        "web.src.app.js"),
    @("src\hid\steelseriesHid.js",         "web.src.hid.steelseriesHid.js"),
    @("src\hid\apexProMiniTemplate.js",    "web.src.hid.apexProMiniTemplate.js"),
    @("src\models\keyboards.js",           "web.src.models.keyboards.js"),
    @("src\state\store.js",                "web.src.state.store.js"),
    @("src\ui\keyboardView.js",            "web.src.ui.keyboardView.js"),
    @("src\ui\switchVisualizer.js",        "web.src.ui.switchVisualizer.js")
)

$ResArgs = @()
foreach ($a in $Assets) {
    $filePath = Join-Path $Root $a[0]
    if (-not (Test-Path $filePath)) { throw "Missing asset: $filePath" }
    $ResArgs += "/resource:$filePath,$($a[1])"
}

$IconPath = Join-Path $Root "bridge\app.ico"
$IconArg = @()
if (Test-Path $IconPath) {
    $IconArg = @("/win32icon:$IconPath")
}

& $Csc /nologo /optimize+ /target:winexe /platform:x64 `
    /r:System.Windows.Forms.dll `
    /r:System.Drawing.dll `
    /r:System.Web.Extensions.dll `
    @IconArg `
    @ResArgs `
    /out:$Out $Src

if ($LASTEXITCODE -ne 0) {
    throw "Compilation failed with exit code $LASTEXITCODE"
}

$SizeKB = [Math]::Round((Get-Item $Out).Length / 1KB, 1)
Write-Host "Compiled standalone single-file $Out ($SizeKB KB)" -ForegroundColor Green
