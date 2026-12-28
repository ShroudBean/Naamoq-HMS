$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$bin = Join-Path $sdk 'build-tools\35.0.0'
$api = Join-Path $sdk 'platforms\android-36\android.jar'
$work = Join-Path $env:TEMP ("naamoq-rnd-"+[guid]::NewGuid().ToString('N'))
$sign = Join-Path $env:LOCALAPPDATA 'NaamoqHotels\AndroidSigning'
$keystore = Join-Path $sign 'rnd.p12'
$cred = Join-Path $sign 'rnd.credential'
$apk = Join-Path (Get-Location) 'Naamoq-RnD.apk'
New-Item -Type Directory -Path $work,"$work\classes","$work\dex" | Out-Null
New-Item -Type Directory -Force -Path $sign | Out-Null
function Assert-HotelBuild([string]$Step){
  if ($LASTEXITCODE -ne 0) { throw "$Step failed ($LASTEXITCODE)" }
}
node android/assets.mjs $work
Assert-HotelBuild 'Assets'
& "$bin\aapt2.exe" compile --dir "$work\res" -o "$work\res.zip"
Assert-HotelBuild 'Resources'
$version=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
& "$bin\aapt2.exe" link --manifest android/AndroidManifest.xml -I $api --version-code $version --version-name "0.5.0-rnd" -o "$work\raw.apk" "$work\res.zip"
Assert-HotelBuild 'Package'
javac.exe --release 8 -encoding UTF-8 -classpath $api -d "$work\classes" android/DeskActivity.java
Assert-HotelBuild 'Java'
jar.exe cf "$work\java.jar" -C "$work\classes" .
Assert-HotelBuild 'Java archive'
& "$bin\d8.bat" --release --min-api 26 --lib $api --output "$work\dex" "$work\java.jar"
Assert-HotelBuild 'Dex'
jar.exe uf "$work\raw.apk" -C "$work\dex" classes.dex -C "$work" assets
Assert-HotelBuild 'APK assembly'
& "$bin\zipalign.exe" -p 4 "$work\raw.apk" "$work\aligned.apk"
Assert-HotelBuild 'Alignment'
if (!(Test-Path $cred) -and !(Test-Path $keystore)){
  $secret = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  ConvertTo-SecureString -String $secret -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $cred
}
$env:NAAMOQ_RND_SIGN = [System.Net.NetworkCredential]::new('',(Get-Content -LiteralPath $cred | ConvertTo-SecureString)).Password
try{
  if (!(Test-Path $keystore)){
    keytool.exe -genkeypair -alias rnd -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Naamoq HMS RnD" -storetype PKCS12 -keystore $keystore -storepass:env NAAMOQ_RND_SIGN
    Assert-HotelBuild 'Signing key'
  }
  & "$bin\apksigner.bat" sign --ks $keystore --ks-pass env:NAAMOQ_RND_SIGN --ks-key-alias rnd --out $apk "$work\aligned.apk"
  Assert-HotelBuild 'Signing'
  & "$bin\apksigner.bat" verify --verbose $apk
  Assert-HotelBuild 'Verification'
}finally{Remove-Item Env:NAAMOQ_RND_SIGN}
& "$bin\aapt2.exe" dump permissions $apk
Assert-HotelBuild 'Permission list'
