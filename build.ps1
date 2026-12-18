$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    $manifest=Get-Content manifest.json -Raw -Encoding UTF8 | ConvertFrom-Json
    $name="Zotero-Colorful-Tags-$($manifest.version)"
    tar -acf "$name.zip" manifest.json bootstrap.js _locales
    if ($LASTEXITCODE -ne 0) { throw 'Packaging failed' }
    Move-Item -LiteralPath "$name.zip" -Destination "$name.xpi" -Force
    tar -tf "$name.xpi"
} finally {
    Pop-Location
}
