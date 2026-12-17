# ============================================================
# WordStreet - chay web tren may (http://localhost:8765)
# Dung cho trang "De ETS" (doc de + nghe mp3 trong thu muc private/)
# va de dang nhap tai khoan (Firebase cho phep dia chi localhost).
# Khong can cai gi them: chi dung PowerShell co san trong Windows.
# Mo bang file "Chay WordStreet tren may.cmd" o thu muc goc.
# ============================================================
param([int]$Port = 8765, [switch]$NoBrowser)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$chunk = 1MB   # file lon (mp3) gui tung phan 1MB de tua nhanh va khong lam treo cac file khac

$mime = @{
  ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"; ".webmanifest" = "application/manifest+json"; ".md" = "text/plain; charset=utf-8"
  ".png" = "image/png"; ".jpg" = "image/jpeg"; ".svg" = "image/svg+xml"; ".ico" = "image/x-icon"
  ".pdf" = "application/pdf"; ".mp3" = "audio/mpeg"; ".m4a" = "audio/mp4"; ".wav" = "audio/wav"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
try { $listener.Start() }
catch {
  Write-Host ""
  Write-Host "  Khong mo duoc cong $Port (co the WordStreet dang chay o cua so khac)." -ForegroundColor Yellow
  Write-Host "  Thu mo trinh duyet: http://localhost:$Port/" -ForegroundColor Yellow
  if (-not $NoBrowser) { Start-Process "http://localhost:$Port/#ets" }
  exit 1
}

Write-Host ""
Write-Host "  WordStreet dang chay tai: http://localhost:$Port/" -ForegroundColor Green
Write-Host "  - Trinh duyet se tu mo. Dang nhap tai khoan nhu binh thuong."
Write-Host "  - Hoc xong thi dong cua so nay (hoac bam Ctrl+C)."
Write-Host ""
if (-not $NoBrowser) { Start-Process "http://localhost:$Port/#ets" }

function Send-Text($res, [int]$code, [string]$text) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
  $res.StatusCode = $code
  $res.ContentType = "text/plain; charset=utf-8"
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

while ($listener.IsListening) {
  try { $ctx = $listener.GetContext() } catch { break }
  $req = $ctx.Request
  $res = $ctx.Response
  try {
    $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart("/")
    if ($rel -eq "" -or $rel.EndsWith("/")) { $rel = $rel + "index.html" }
    $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
    # Chan duong dan thoat ra ngoai thu muc WordStreet (vd ../../)
    if (-not $full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) {
      Send-Text $res 404 "Khong tim thay: $rel"
    }
    else {
      $ext = [System.IO.Path]::GetExtension($full).ToLower()
      $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
      $res.Headers["Cache-Control"] = "no-cache"
      $res.Headers["Accept-Ranges"] = "bytes"
      $fs = [System.IO.File]::OpenRead($full)
      try {
        $len = $fs.Length
        $start = 0; $end = $len - 1
        $range = $req.Headers["Range"]
        if ($range -and $range -match "bytes=(\d*)-(\d*)") {
          if ($matches[1] -ne "") { $start = [int64]$matches[1] }
          if ($matches[2] -ne "") { $end = [int64]$matches[2] }
          elseif ($matches[1] -eq "") { $start = 0 }
          if ($end -ge $len) { $end = $len - 1 }
          if ($end - $start + 1 -gt $chunk) { $end = $start + $chunk - 1 }
          if ($start -ge $len) { $res.StatusCode = 416; $res.Headers["Content-Range"] = "bytes */$len"; $res.Close(); continue }
          $res.StatusCode = 206
          $res.Headers["Content-Range"] = "bytes $start-$end/$len"
        }
        $count = $end - $start + 1
        $res.ContentLength64 = $count
        if ($req.HttpMethod -ne "HEAD") {
          $fs.Seek($start, "Begin") | Out-Null
          $buf = New-Object byte[] 65536
          $left = $count
          while ($left -gt 0) {
            $n = $fs.Read($buf, 0, [Math]::Min($buf.Length, $left))
            if ($n -le 0) { break }
            $res.OutputStream.Write($buf, 0, $n)
            $left -= $n
          }
        }
      }
      finally { $fs.Dispose() }
    }
  }
  catch { }   # trinh duyet ngat ket noi giua chung (vd tua audio) -> bo qua
  finally { try { $res.Close() } catch { } }
}
