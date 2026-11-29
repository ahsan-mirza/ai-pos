Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class Dpapi {
  [StructLayout(LayoutKind.Sequential)]
  public struct Blob {
    public int cbData;
    public IntPtr pbData;
  }
  [DllImport("crypt32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
  public static extern bool CryptUnprotectData(
    ref Blob pDataIn,
    IntPtr ppszDataDescr,
    ref Blob pOptionalEntropy,
    IntPtr pvReserved,
    IntPtr pPromptStruct,
    int dwFlags,
    ref Blob pDataOut);
}
"@

$sealed = [IO.File]::ReadAllBytes("$env:APPDATA\com.aipos.desktop\terminal.bin")
$entropyBytes = [Text.Encoding]::ASCII.GetBytes("ai-pos-terminal-config-v1")
$in = New-Object Dpapi+Blob
$in.cbData = $sealed.Length
$in.pbData = [Runtime.InteropServices.Marshal]::AllocHGlobal($sealed.Length)
[Runtime.InteropServices.Marshal]::Copy($sealed, 0, $in.pbData, $sealed.Length)
$ent = New-Object Dpapi+Blob
$ent.cbData = $entropyBytes.Length
$ent.pbData = [Runtime.InteropServices.Marshal]::AllocHGlobal($entropyBytes.Length)
[Runtime.InteropServices.Marshal]::Copy($entropyBytes, 0, $ent.pbData, $entropyBytes.Length)
$out = New-Object Dpapi+Blob
$ok = [Dpapi]::CryptUnprotectData([ref]$in, [IntPtr]::Zero, [ref]$ent, [IntPtr]::Zero, [IntPtr]::Zero, 1, [ref]$out)
if (-not $ok) { throw "unprotect failed $($LASTEXITCODE)" }
$plain = New-Object byte[] $out.cbData
[Runtime.InteropServices.Marshal]::Copy($out.pbData, $plain, 0, $out.cbData)
$json = [Text.Encoding]::UTF8.GetString($plain) | ConvertFrom-Json
$cfg = $json.config
$base = $cfg.api_base_url.TrimEnd("/")
$token = $cfg.device_token
$headers = @{
  "X-Terminal-Token" = $token
  "X-Tenant-Domain" = $cfg.tenant_domain
}
$report = [ordered]@{
  api = $base
  tenant = $cfg.tenant_domain
  store = $cfg.store_id
  register = $cfg.register_code
}
function Try-Get($path) {
  try {
    $resp = Invoke-WebRequest -Uri "$base$path" -Headers $headers -TimeoutSec 20 -UseBasicParsing
    return @{ status = [int]$resp.StatusCode; body = $resp.Content }
  } catch {
    $r = $_.Exception.Response
    if ($r) {
      $reader = New-Object IO.StreamReader($r.GetResponseStream())
      $text = $reader.ReadToEnd()
      return @{ status = [int]$r.StatusCode; body = $text.Substring(0, [Math]::Min(300, $text.Length)) }
    }
    return @{ status = 0; body = $_.Exception.Message }
  }
}
$hdr = Join-Path $env:TEMP "pos-sync-headers.txt"
@(
  "X-Terminal-Token: $token",
  "X-Tenant-Domain: $($cfg.tenant_domain)"
) | Set-Content -Path $hdr -Encoding ascii
function Curl-Status($path) {
  $out = Join-Path $env:TEMP "pos-sync-body.txt"
  $code = & curl.exe -sS -o $out -w "%{http_code}" -D - --max-time 20 -H "@$hdr" "$base$path" 2>&1
  $body = ""
  if (Test-Path $out) { $body = Get-Content -Raw $out }
  Remove-Item $out -ErrorAction SilentlyContinue
  $text = ($code | Out-String)
  $status = 0
  if ($text -match "(\d{3})\s*$") { $status = [int]$Matches[1] }
  $safe = $body
  if ($safe.Length -gt 400) { $safe = $safe.Substring(0, 400) }
  return @{ status = $status; body = $safe; raw = $text.Substring(0, [Math]::Min(500, $text.Length)) }
}
$report.health = (Curl-Status "/health")
$report.revision = (Curl-Status "/api/v1/products/revision")
$report.products = (Curl-Status "/api/v1/products?limit=5&store_id=$($cfg.store_id)")
$report.customers = (Curl-Status "/api/v1/customers/sync")
Remove-Item $hdr -ErrorAction SilentlyContinue
$report | ConvertTo-Json -Depth 5
