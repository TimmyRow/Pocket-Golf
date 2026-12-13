param([switch]$Rewarded)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$build = if ($Rewarded) { 'crazygames-rewarded-dist' } else { 'crazygames-dist' }
$folder = if ($Rewarded) { 'release/crazygames-rewarded' } else { 'release/crazygames' }
$filename = if ($Rewarded) { 'Pocket-Putt-Rewarded-Preview.zip' } else { 'Pocket-Putt-CrazyGames.zip' }
$output = Join-Path (Get-Location) $folder
New-Item -ItemType Directory -Force -Path $output | Out-Null
$html = Get-Content -LiteralPath (Join-Path $build 'index.html') -Raw
if ($html.Contains('https://sdk.crazygames.com/crazygames-sdk-v3.js') -ne $Rewarded.IsPresent) {
    throw 'Wrong SDK configuration for this archive.'
}
$reports = @('results.json', 'device-results.json', 'poki-results.json', 'crazygames-results.json', 'crazygames-media-results.json', 'phone-layout-results.json', 'hazard-results.json')
foreach ($report in $reports) {
    $checks = @(Get-Content -LiteralPath (Join-Path 'qa' $report) -Raw | ConvertFrom-Json | ForEach-Object { $_ })
    if ($checks.Count -eq 0 -or @($checks | Where-Object result -ne 'PASS').Count -gt 0) {
        throw "Unsuccessful verification report: $report"
    }
}
$zip = Join-Path $output $filename
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path -LiteralPath $build).Path
$stream = [System.IO.File]::Create($zip)
try {
    $writer = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in Get-ChildItem -LiteralPath $root -Recurse -File) {
            $entry = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($writer, $file.FullName, $entry) | Out-Null
        }
    } finally { $writer.Dispose() }
} finally { $stream.Dispose() }
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
try {
    $names = @($archive.Entries | ForEach-Object { $_.FullName.Replace('\', '/') })
    if ($names -notcontains 'index.html' -or $names -notcontains 'THIRD-PARTY-NOTICES.txt') {
        throw 'The runtime ZIP must contain index.html and license notices at its root.'
    }
    foreach ($name in $names) {
        if ($name -notmatch '^(index\.html|THIRD-PARTY-NOTICES\.txt|assets/[^/]+\.(js|css))$') {
            throw "Unexpected runtime ZIP entry: $name"
        }
    }
} finally { $archive.Dispose() }
if ($Rewarded) {
    Write-Output "SDK preview only (not Basic Launch): $zip"
    return
}
Copy-Item -LiteralPath 'CRAZYGAMES-SUBMISSION.md' -Destination (Join-Path $output 'START-HERE.md') -Force
Copy-Item -LiteralPath 'CRAZYGAMES-QA.md' -Destination (Join-Path $output 'QA-SUMMARY.md') -Force
foreach ($report in $reports) {
    Copy-Item -LiteralPath (Join-Path 'qa' $report) -Destination (Join-Path $output $report) -Force
}
$files = @(Get-ChildItem -LiteralPath $output -File | Where-Object Name -ne 'checksums.json' | Sort-Object Name | ForEach-Object {
    [ordered]@{ file = $_.Name; bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLower() }
})
[ordered]@{ prepared = (Get-Date -Format 'yyyy-MM-dd'); game = 'Pocket Putt'; target = 'CrazyGames Basic Launch'; files = $files } |
    ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $output 'checksums.json') -Encoding utf8
Write-Output "Submission packet ready: $output"
Write-Output "Upload build: $zip"
