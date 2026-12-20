param([ValidateSet('zh-CN','en-US')][string]$Locale='en-US',[switch]$Lifecycle)
$ErrorActionPreference='Stop'
$root = Join-Path $PWD ("zct-" + [guid]::NewGuid())
$addon = "$root\stage"
New-Item -ItemType Directory -Path $addon,"$root\data" | Out-Null
Copy-Item manifest.json,bootstrap.js $addon
Copy-Item -Recurse _locales $addon
New-Item -ItemType Directory "$root\extensions" | Out-Null
$testID='colorful-tags@zct.local'
if ($Lifecycle) {
    $manifest=Get-Content manifest.json -Raw | ConvertFrom-Json
    Copy-Item "Zotero-Colorful-Tags-$($manifest.version).xpi" "$root\extensions\$testID.xpi"
    $testID='isolation-test@zct.local'
    $manifest.applications.zotero.id=$testID
    $manifest.name='ZCT isolated lifecycle test'
    $manifest | ConvertTo-Json -Depth 8 | Set-Content "$addon\manifest.json" -Encoding utf8NoBOM
    Copy-Item lifecycle.js "$addon\bootstrap.js" -Force
    Set-Content "$root\zct-test-only" $testID
} else {
    Get-Content smoke.js -Raw | Add-Content "$addon\bootstrap.js" -Encoding utf8NoBOM
}
tar -acf "$root\extensions\$testID.zip" -C $addon manifest.json bootstrap.js _locales
Rename-Item "$root\extensions\$testID.zip" "$testID.xpi"
@"
user_pref("intl.locale.requested", "$Locale");
user_pref("extensions.zoteroOpenOfficeIntegration.skipInstallation", true);
user_pref("extensions.zoteroWinWordIntegration.skipInstallation", true);
user_pref("extensions.zotero.useDataDir", true);
user_pref("extensions.zotero.dataDir", "$($root.Replace('\','\\'))\\data");
user_pref("extensions.zotero.firstRun2", false);
user_pref("extensions.zotero.skipLoading", false);
user_pref("extensions.logging.enabled", true);
user_pref("extensions.startupScanScopes", 15);
user_pref("extensions.autoDisableScopes", 0);
user_pref("extensions.enabledScopes", 15);
user_pref("extensions.zotero.sync.autoSync", false);
user_pref("extensions.zotero.automaticScraperUpdates", false);
"@ | Set-Content "$root\user.js" -Encoding utf8NoBOM
$p = Start-Process 'C:\Program Files\Zotero\zotero.exe' -ArgumentList "-no-remote -profile `"$root`" -ZoteroDebugText" -WindowStyle Hidden -PassThru -RedirectStandardOutput "$root\out.txt" -RedirectStandardError "$root\err.txt"
"$root $($p.Id)"





for ($i=0; $i -lt 80; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Path "$root\result.txt") {
        $result=Get-Content "$root\result.txt" -Raw -Encoding UTF8
        if ($result.StartsWith('{') -or $result.Contains('Error')) { break }
    }
}
if (!$p.HasExited) { $null=$p.CloseMainWindow() }
$result
if (!$result -or !$result.StartsWith('{')) { throw 'No test results' }
$r=$result | ConvertFrom-Json
if ($r.locale -ne $Locale) { throw 'Unexpected UI language' }
if ($Lifecycle) {
    if (!$r.disabled -or !$r.uninstalled -or !$r.preserved) {throw 'Isolation failure'}
    return
}
if (!$r.emptyIsolation -or !$r.existingIsolation -or !$r.keyToggle) {throw 'Failed data separation'}
if ($r.rules -ne 12 -or !$r.rgb -or $r.groups -ne 2 -or $r.keys -ne 9 -or $r.key9 -ne 'Tag6' -or $r.dots -ne 12 -or !$r.unchanged -or !$r.cleaned -or !$r.nativeCircles -or !$r.migration -or $r.labels -ne 12) { throw 'Test failed' }
