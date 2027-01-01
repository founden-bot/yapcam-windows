# Installs the package the way the Store does (signed here with a certificate made for this one machine), starts it from
# the Start menu's entry, and lets Windows' own certification kit judge it.
param([switch]$CheckOffer)
$ErrorActionPreference = "Stop"
$bin = (Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\signtool.exe" | Sort-Object FullName | Select-Object -Last 1).DirectoryName
$bundle = Get-Item "out\*.msixbundle" | Select-Object -First 1
$signed = "out\signed.msixbundle"
Copy-Item $bundle.FullName $signed
$cert = New-SelfSignedCertificate -Type Custom -Subject "CN=9D8F8F30-5209-4132-BD31-37C9520ADBEB" -KeyUsage DigitalSignature -CertStoreLocation "Cert:\CurrentUser\My" -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
Export-Certificate -Cert $cert -FilePath out\test.cer | Out-Null
Import-Certificate -FilePath out\test.cer -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
Import-Certificate -FilePath out\test.cer -CertStoreLocation Cert:\LocalMachine\Root | Out-Null
& "$bin\signtool.exe" sign /fd SHA256 /sha1 $cert.Thumbprint $signed
if ($LASTEXITCODE) { throw "signtool" }
Add-AppxPackage -Path $signed
$package = Get-AppxPackage -Name "O-megaEnterprise.YapCamTeleprompter"
"installed: $($package.PackageFullName) family $($package.PackageFamilyName) status $($package.Status)"
Start-Process "shell:AppsFolder\$($package.PackageFamilyName)!YapCam"
# The app makes two sequential calls to Windows (licences, then products). Allow both to finish before the screenshot.
Start-Sleep -Seconds 20
$running = Get-Process | Where-Object { $_.Path -like "$($package.InstallLocation)*" }
"processes: $($running.Count)"
$window = $running | Where-Object MainWindowTitle | Select-Object -First 1
"window: $($window.MainWindowTitle)"
& powershell -File test\win.ps1 shot results\installed.png
Get-ChildItem "$env:LOCALAPPDATA\Packages\$($package.PackageFamilyName)\LocalCache\Roaming" -ErrorAction SilentlyContinue | ForEach-Object { "kept in: $($_.FullName)" }
if (-not $window) { throw "the installed app shows no window" }
# Installed as a package, the app does ask the Store; a copy not bought there gets Windows' own code for an answer.
$kept = Get-ChildItem "$env:LOCALAPPDATA\Packages\$($package.PackageFamilyName)\LocalCache\Roaming" -Recurse -Filter yapcam.json -ErrorAction SilentlyContinue | Select-Object -First 1
$said = if ($kept) { (Get-Content $kept.FullName -Raw | ConvertFrom-Json).store.said }
"the Store said: $said"
$running | Stop-Process -Force
if (-not $said -or $said -eq "no Store") { throw "the installed app did not reach the Store's module" }
if ($CheckOffer) {
  # A release check on a clean machine, after publication of the add-on. Never enter checkout.
  if ($said -ne "for sale") { throw "No live voice offer in the installed app ($said)" }
  return
}
Start-Sleep 2
"INSTALLED OK"
$appcert = "C:\Program Files (x86)\Windows Kits\10\App Certification Kit\appcert.exe"
if (Test-Path $appcert) {
  & $appcert reset | Out-Null
  & $appcert test -appxpackagepath (Resolve-Path $signed).Path -reportoutputpath "$pwd\results\certification.xml" | Select-Object -Last 5
  $report = [xml](Get-Content results\certification.xml)
  "certification: $($report.REPORT.OVERALL_RESULT)"
  foreach ($test in $report.SelectNodes("//TEST")) {
    $result = $test.RESULT.InnerText
    if ($result -ne "PASS") { "  $result  $($test.NAME) optional=$($test.OPTIONAL)"; $test.MESSAGES.MESSAGE | Select-Object -First 4 | ForEach-Object { "      $($_.TEXT)" } }
  }
}
