# Run from a Windows x64 checkout after npm ci --prefix desktop.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node.exe).Source
$version = & $node -p "process.version"
if ((& $node -p "process.arch") -ne 'x64') { throw 'Use Node x64.' }
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$deps = Join-Path $PSScriptRoot 'node_modules\@napi-rs'
if (!(Test-Path -LiteralPath "$deps\canvas-win32-x64-msvc")) { throw 'Run npm ci --prefix desktop first.' }
$stage = Join-Path $root 'out\Windows x64'
$exe = Join-Path $stage 'Zoo City 2000.exe'
foreach ($dir in @('runtime','desktop\node_modules\@napi-rs','js','icons')) {
    New-Item -ItemType Directory -Path (Join-Path $stage $dir) -Force | Out-Null
}
$license = Join-Path $root "out\Node-LICENSE-$version.txt"
if (!(Test-Path -LiteralPath $license)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/nodejs/node/$version/LICENSE" -OutFile $license
}
if ((Get-Item $license).Length -lt 10000 -or !(Select-String -LiteralPath $license -Pattern 'Node.js' -Quiet)) {
    throw 'Missing Node distribution notices.'
}
Copy-Item -LiteralPath $license -Destination "$stage\runtime\LICENSE.txt" -Force
Copy-Item -LiteralPath $node -Destination "$stage\runtime\node.exe" -Force
Copy-Item -LiteralPath "$root\LICENSE","$root\package.json" -Destination $stage -Force
Copy-Item -LiteralPath "$PSScriptRoot\README.md" -Destination "$stage\Read me.txt" -Force
Copy-Item -Path "$root\js\*" -Destination "$stage\js" -Recurse -Force
foreach ($name in @('canvas','canvas-win32-x64-msvc')) {
    Copy-Item -LiteralPath "$deps\$name" -Destination "$stage\desktop\node_modules\@napi-rs" -Recurse -Force
}
foreach ($file in @('engine.mjs','game.mjs','city.mjs','graphics.mjs','package.json','package-lock.json')) {
    Copy-Item -LiteralPath "$PSScriptRoot\$file" -Destination "$stage\desktop" -Force
}
& $node "$PSScriptRoot\icons.mjs" "$stage\icons"
if ($LASTEXITCODE) { throw 'Icon generation failed' }
$sources = (Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.cs').FullName
& $compiler /nologo /platform:x64 /target:winexe /optimize+ /codepage:65001 "/out:$exe" "/win32icon:$stage\icons\crest.ico" `
    /r:System.dll /r:System.Core.dll /r:System.Web.Extensions.dll "/r:$framework\System.Xaml.dll" `
    "/r:$framework\WPF\PresentationFramework.dll" "/r:$framework\WPF\PresentationCore.dll" "/r:$framework\WPF\WindowsBase.dll" `
    "/resource:$PSScriptRoot\Window.xaml,Window.xaml" $sources
if ($LASTEXITCODE) { throw 'Windows compilation failed' }
Write-Output $exe
