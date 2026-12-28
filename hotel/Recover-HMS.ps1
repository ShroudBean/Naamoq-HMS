param([Parameter(Mandatory=$true)][string]$File,[Parameter(Mandatory=$true)][string]$NewFolder)
$ErrorActionPreference = 'Stop'
function Read-HotelPassword([string]$Prompt) {
  $secret = Read-Host -AsSecureString -Prompt $Prompt
  try { return [System.Net.NetworkCredential]::new('', $secret).Password } finally { $secret.Dispose() }
}
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
try {
  $backupPassword = Read-HotelPassword 'Backup password'
  $localPassword = Read-HotelPassword 'New local owner password (different, 12+ characters)'
  if ($localPassword -cne (Read-HotelPassword 'Repeat new local owner password')) { throw 'Passwords do not match' }
  ConvertTo-Json -Compress -InputObject @($backupPassword,$localPassword) | node (Join-Path $PSScriptRoot 'recover.mjs') $File $NewFolder
  if ($LASTEXITCODE -ne 0) { throw 'No verified copy' }
} finally {
  Remove-Variable backupPassword,localPassword -ErrorAction SilentlyContinue
}
