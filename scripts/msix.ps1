# Makes the Microsoft Store package from out\package: resource index, x64 package, bundle (the Store signs it itself).
$ErrorActionPreference = "Stop"
$kit = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object FullName | Select-Object -Last 1
$bin = $kit.DirectoryName
$out = Resolve-Path "out"
$pack = "$out\package"
& "$bin\makepri.exe" createconfig /cf "$out\pri.xml" /dq en-US /pv 10.0.0 /o | Out-Null
# One resource index in the package itself, not split by scale: the bundle holds one package.
$config = [xml](Get-Content "$out\pri.xml")
$packaging = $config.resources.packaging
if ($packaging) { [void]$config.resources.RemoveChild($packaging) }
$config.Save("$out\pri.xml")
Push-Location $pack
& "$bin\makepri.exe" new /pr $pack /cf "$out\pri.xml" /mn "$pack\AppxManifest.xml" /of "$pack\resources.pri" /o | Select-Object -Last 3
if ($LASTEXITCODE) { throw "makepri" }
Pop-Location
$version = ([xml](Get-Content "$pack\AppxManifest.xml")).Package.Identity.Version
New-Item -ItemType Directory -Force "$out\bundle" | Out-Null
& "$bin\makeappx.exe" pack /o /d $pack /p "$out\bundle\YapCam-$version-x64.msix" | Select-Object -Last 2
if ($LASTEXITCODE) { throw "makeappx pack" }
& "$bin\makeappx.exe" bundle /o /bv $version /d "$out\bundle" /p "$out\YapCam-Teleprompter-$version.msixbundle" | Select-Object -Last 2
if ($LASTEXITCODE) { throw "makeappx bundle" }
Get-Item "$out\*.msixbundle" | Select-Object Name, Length
