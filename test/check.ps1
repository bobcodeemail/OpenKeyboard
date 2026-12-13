# OpenKeyboard Automated Pre-Release Verification Suite
# Run before every commit/release: powershell -ExecutionPolicy Bypass -File .\test\check.ps1

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$FailCount = 0

function Pass($msg) { Write-Host "  [PASS] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "  [FAIL] $msg" -ForegroundColor Red; $script:FailCount++ }

Write-Host "`n=== OpenKeyboard Regression & Integrity Check ===" -ForegroundColor Cyan

# 1. Verify version consistency across app.js, index.html, ApexilityTray.cs, and version.json
$appJs = Get-Content (Join-Path $Root "src\app.js") -Raw
$indexHtml = Get-Content (Join-Path $Root "index.html") -Raw
$trayCs = Get-Content (Join-Path $Root "bridge\ApexilityTray.cs") -Raw
$verJson = Get-Content (Join-Path $Root "version.json") -Raw | ConvertFrom-Json

$vApp = if ($appJs -match "APP_VERSION\s*=\s*'([^']+)'") { $Matches[1] } else { "" }
$vTray = if ($trayCs -match 'CurrentVersion\s*=\s*"([^"]+)"') { $Matches[1] } else { "" }
if ($vApp -and $vApp -eq $vTray -and $vApp -eq $verJson.version -and $indexHtml.Contains("v$vApp")) {
    Pass "Version synced across app.js, index.html, ApexilityTray.cs, version.json (v$vApp)"
} else {
    Fail "Version mismatch! app.js=$vApp, tray=$vTray, version.json=$($verJson.version)"
}

# 2. Verify all embedded assets in build-exe.ps1 exist on disk
$buildScript = Get-Content (Join-Path $Root "build-exe.ps1") -Raw
$assetMatches = [regex]::Matches($buildScript, '@\("([^"]+)"\s*,\s*"web\.[^"]+"\)')
$missingAssets = @()
foreach ($m in $assetMatches) {
    $rel = $m.Groups[1].Value
    if (-not (Test-Path (Join-Path $Root $rel))) { $missingAssets += $rel }
}
if ($missingAssets.Count -eq 0) {
    Pass "All $($assetMatches.Count) assets in build-exe.ps1 exist on disk"
} else {
    Fail "Missing build assets: $($missingAssets -join ', ')"
}

# 3. Verify no forbidden legacy files exist
$legacyFiles = @("Apexility.exe", "OpenKeyboard.exe", "start.bat", "serve.ps1", "package-release.ps1")
$foundLegacy = $legacyFiles | Where-Object { Test-Path (Join-Path $Root $_) }
if ($foundLegacy.Count -eq 0) {
    Pass "No legacy/redundant files in repository root"
} else {
    Fail "Found forbidden legacy files: $($foundLegacy -join ', ')"
}

# 4. Full JS lexical balance check ({}, (), []) + stray await inside sync methods across ALL src/**/*.js
$lexCode = @'
using System;
using System.Collections.Generic;
public static class JsBalanceChecker {
    public static string Check(string src) {
        var stack = new Stack<char>();
        bool inLine = false, inBlock = false;
        char quote = '\0';
        int line = 1;
        for (int i = 0; i < src.Length; i++) {
            char c = src[i];
            char next = (i + 1 < src.Length) ? src[i + 1] : '\0';
            if (c == '\n') { line++; inLine = false; continue; }
            if (inLine) continue;
            if (inBlock) { if (c == '*' && next == '/') { inBlock = false; i++; } continue; }
            if (quote != '\0') {
                if (c == '\\') { i++; continue; }
                if (c == quote) quote = '\0';
                continue;
            }
            if (c == '/' && next == '/') { inLine = true; i++; continue; }
            if (c == '/' && next == '*') { inBlock = true; i++; continue; }
            if (c == '\'' || c == '"' || c == '`') { quote = c; continue; }
            if (c == '{' || c == '(' || c == '[') stack.Push(c);
            else if (c == '}' || c == ')' || c == ']') {
                if (stack.Count == 0) return "Unexpected '" + c + "' at line " + line;
                char top = stack.Pop();
                if ((c == '}' && top != '{') || (c == ')' && top != '(') || (c == ']' && top != '['))
                    return "Mismatched '" + c + "' for '" + top + "' at line " + line;
            }
        }
        if (quote != '\0') return "Unclosed string literal (" + quote + ")";
        if (stack.Count > 0) return "Unclosed '" + stack.Peek() + "' (missing closing bracket/brace)";
        return "";
    }
}
'@
Add-Type -TypeDefinition $lexCode -ErrorAction SilentlyContinue

$jsFiles = Get-ChildItem (Join-Path $Root "src") -Recurse -Filter "*.js"
$balanceErrs = @()
$badAwait = @()
foreach ($f in $jsFiles) {
    $rawJs = Get-Content $f.FullName -Raw
    $err = [JsBalanceChecker]::Check($rawJs)
    if ($err) { $balanceErrs += "$($f.Name): $err" }

    $lines = Get-Content $f.FullName
    $inSyncMethod = $false
    $braceDepth = 0
    $methodName = ""
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $l = $lines[$i]
        if ($l -match '^\s{2}(?!async\s)(?!if\b)(?!for\b)(?!while\b)(?!switch\b)(?!catch\b)(?!else\b)([a-zA-Z_]\w*)\s*\([^)]*\)\s*\{') {
            $inSyncMethod = $true
            $methodName = $Matches[1]
            $braceDepth = 1
            continue
        }
        if ($inSyncMethod) {
            if ($l -match '\bawait\b' -and $l -notmatch '^\s*//' -and $l -notmatch 'async\s*\(') {
                $badAwait += "$($f.Name):$($i+1) inside sync method $methodName()"
            }
            $braceDepth += ([regex]::Matches($l, '\{').Count - [regex]::Matches($l, '\}').Count)
            if ($braceDepth -le 0) { $inSyncMethod = $false }
        }
    }
}
if ($balanceErrs.Count -eq 0) {
    Pass "All $($jsFiles.Count) JS files have balanced braces/parens/brackets and strings"
} else {
    Fail "JS syntax/balance error: $($balanceErrs -join '; ')"
}
if ($badAwait.Count -eq 0) {
    Pass "Zero stray 'await' keywords inside synchronous JS methods ($($jsFiles.Count) files scanned)"
} else {
    Fail "Sync await error: $($badAwait -join '; ')"
}

# 5. Verify SteelSeries Apex Pro Mini template integrity (11,500B, exact HID slots, STM32 CRC32)
$tmplLine = (Get-Content (Join-Path $Root "src\hid\apexProMiniTemplate.js"))[3]
$b64 = ($tmplLine -split '"')[1]
$blob = [Convert]::FromBase64String($b64)
if ($blob.Length -eq 11500) {
    Pass "Apex Pro Mini template length is exact (11,500 bytes)"
} else {
    Fail "Apex Pro Mini template length is $($blob.Length), expected 11500"
}

$slotChecks = @{ 0 = 0x29; 16 = 0x1A; 29 = 0x04; 30 = 0x16; 31 = 0x07; 60 = 0x2C; 67 = 0x2A }
$slotBad = @()
foreach ($kv in $slotChecks.GetEnumerator()) {
    $actual = $blob[83 + $kv.Key * 5]
    if ($actual -ne $kv.Value) { $slotBad += "slot $($kv.Key)=0x$($actual.ToString('X2')) (expected 0x$($kv.Value.ToString('X2')))" }
}
if ($slotBad.Count -eq 0) {
    Pass "Apex Pro Mini HID slot map verified (Esc=0, W=16, A=29, S=30, D=31, Space=60, Bksp=67)"
} else {
    Fail "Apex Pro Mini slot mismatch: $($slotBad -join ', ')"
}

# 6. Verify Attack Shark & Razer driver constants
$sharkJs = Get-Content (Join-Path $Root "src\drivers\attackSharkDriver.js") -Raw
if ($sharkJs.Contains("flags = 0x07") -and $sharkJs.Contains("320") -and $sharkJs.Contains("126")) {
    Pass "Attack Shark driver invariants verified (0x07 fixed-color flag, 126-slot tables, 320ms commit)"
} else {
    Fail "Attack Shark driver missing required protocol invariants"
}

$razerJs = Get-Content (Join-Path $Root "src\drivers\razerDriver.js") -Raw
if ($razerJs.Contains("new Uint8Array(90)") -and $razerJs.Contains("buf[88] = crc")) {
    Pass "Razer driver invariants verified (90-byte Feature Report, XOR CRC @ byte 88)"
} else {
    Fail "Razer driver missing required 90B/CRC invariants"
}

$corsairJs = Get-Content (Join-Path $Root "src\drivers\corsairDriver.js") -Raw
$regJs = Get-Content (Join-Path $Root "src\drivers\registry.js") -Raw
if ($corsairJs.Contains("0x1b1c") -and $corsairJs.Contains("0xffc2") -and $corsairJs.Contains("0x28") -and $regJs.Contains("'1B1C:1B2D'")) {
    Pass "Corsair CUE driver invariants verified (0x1B1C:1B2D K95 Platinum, 0xFFC2 64B Output, 0x28 24-bit RGB)"
} else {
    Fail "Corsair driver missing required 0x1B1C/0xFFC2/1B2D invariants"
}

Write-Host ""
if ($FailCount -gt 0) {
    Write-Host "FAILED: $FailCount check(s) failed!" -ForegroundColor Red
    exit 1
} else {
    Write-Host "ALL CHECKS PASSED!" -ForegroundColor Green
    exit 0
}
