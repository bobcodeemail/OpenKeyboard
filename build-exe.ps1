$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$Src = Join-Path $Root "bridge\ApexilityTray.cs"
$Out = Join-Path $Root "OpenKeyboard-Bridge.exe"

# Embed all web UI & driver assets directly into OpenKeyboard-Bridge.exe for a true single-file standalone executable!
$Assets = @(
    @("index.html",                        "web.index.html"),
    @("favicon.svg",                       "web.favicon.svg"),
    @("styles\main.css",                   "web.styles.main.css"),
    @("src\app.js",                        "web.src.app.js"),
    @("src\drivers\registry.js",           "web.src.drivers.registry.js"),
    @("src\drivers\viaDriver.js",          "web.src.drivers.viaDriver.js"),
    @("src\drivers\attackSharkDriver.js",  "web.src.drivers.attackSharkDriver.js"),
    @("src\drivers\razerDriver.js",        "web.src.drivers.razerDriver.js"),
    @("src\drivers\corsairDriver.js",      "web.src.drivers.corsairDriver.js"),
    @("src\hid\steelseriesHid.js",         "web.src.hid.steelseriesHid.js"),
    @("src\hid\apexProMiniTemplate.js",    "web.src.hid.apexProMiniTemplate.js"),
    @("src\models\keyboards.js",           "web.src.models.keyboards.js"),
    @("src\state\store.js",                "web.src.state.store.js"),
    @("src\ui\keyboardView.js",            "web.src.ui.keyboardView.js"),
    @("src\ui\switchVisualizer.js",        "web.src.ui.switchVisualizer.js"),
    @("assets\keyboards\apex-pro-mini.png","web.assets.keyboards.apex-pro-mini.png"),
    @("assets\keyboards\apex-pro-tkl.png", "web.assets.keyboards.apex-pro-tkl.png"),
    @("assets\keyboards\wooting-60he.png", "web.assets.keyboards.wooting-60he.png"),
    @("assets\keyboards\keychron-q1-he.png","web.assets.keyboards.keychron-q1-he.png"),
    @("assets\keyboards\custom-qmk.png",   "web.assets.keyboards.custom-qmk.png"),
    @("version.json",                      "web.version.json")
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
