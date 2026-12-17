@echo off
rem ============================================================
rem  WordStreet - bam dup file nay de chay web tren may (localhost)
rem  Dung cho trang "De ETS" va dang nhap tai khoan.
rem  Hoc xong thi dong cua so den nay lai.
rem ============================================================
title WordStreet - dang chay tren may
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1"
pause
