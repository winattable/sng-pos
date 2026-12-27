@echo off
title SNG POS — Local RAW Print Bridge (POS-58)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0sng-print-bridge.ps1" -DefaultPrinter "POS-58" -Port 9101
pause
