@echo off
setlocal
set "PAPER_READER_DIR=%~dp0"
powershell.exe -NoProfile -Command "function Test-Helper { try { $w=New-Object System.Net.WebClient; $w.Proxy=$null; $w.Encoding=[Text.Encoding]::UTF8; $c=$w.DownloadString('http://127.0.0.1:18765/api/config') | ConvertFrom-Json; return [bool]($c.token -and $null -ne $c.configured) } catch { return $false } finally { if($w){$w.Dispose()} } }; if (-not (Test-Helper)) { $py=Get-Command pythonw.exe -ErrorAction SilentlyContinue; if(-not $py){Write-Host 'Python was not found. Install Python first.'; exit 1}; $helper=Join-Path $env:PAPER_READER_DIR 'ai_local_server.py'; if(-not (Test-Path -LiteralPath $helper)){Write-Host 'The local assistant file is missing.'; exit 1}; Start-Process -FilePath $py.Source -ArgumentList ('{0}{1}{0}' -f [char]34,$helper) -WorkingDirectory $env:PAPER_READER_DIR -WindowStyle Hidden; $ready=$false; for($i=0;$i -lt 30;$i++){Start-Sleep -Milliseconds 300; if(Test-Helper){$ready=$true; break}}; if(-not $ready){Write-Host 'The local assistant could not start. Check whether port 18765 is occupied.'; exit 1} }"
if errorlevel 1 (
  echo.
  echo Could not start the assistant. Please check the message above.
  pause
  exit /b 1
)
if /I "%~1"=="--check" exit /b 0
start "" "https://jiaotang666.github.io/paper-reading-room/"
endlocal
