@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"
set "PATH=%USERPROFILE%\.bun\bin;%USERPROFILE%\.cargo\bin;%PATH%"

echo ========================================================
echo   Notme Desktop 64-bit Installer Builder (Bun + Tauri)
echo ========================================================
echo.

where bun >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Bun tidak ditemukan di PATH atau %USERPROFILE%\.bun\bin
    goto :fail
)

where cargo >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Rust/Cargo tidak ditemukan di PATH atau %USERPROFILE%\.cargo\bin
    goto :fail
)

echo [1/4] Memastikan dependensi Bun terpasang...
call bun install
if errorlevel 1 goto :fail

echo.
echo [2/4] Memeriksa TypeScript (typecheck)...
call bun run typecheck
if errorlevel 1 goto :fail

echo.
echo [3/4] Membangun installer 64-bit Windows (.exe NSIS)...
call bunx tauri build --target x86_64-pc-windows-msvc --bundles nsis
if errorlevel 1 goto :fail

echo.
echo [4/4] Menyalin installer ke folder dist-installer\ ...
if not exist "dist-installer" mkdir "dist-installer"
set "INSTALLER_FOUND="
for %%F in ("src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\*-setup.exe") do (
    set "INSTALLER_FOUND=%%~fF"
    copy /Y "%%~fF" "dist-installer\%%~nxF" >nul
)

if "%INSTALLER_FOUND%"=="" (
    echo [ERROR] File installer *-setup.exe tidak ditemukan.
    goto :fail
)

echo.
echo ========================================================
echo   BUILD BERHASIL!
echo   Installer 64-bit: %INSTALLER_FOUND%
echo   Salinan cepat   : %~dp0dist-installer\
echo ========================================================
if /i "%NOTME_NO_PAUSE%"=="1" exit /b 0
pause
exit /b 0

:fail
echo.
echo [GAGAL] Proses build installer terhenti. Periksa pesan error di atas.
if /i "%NOTME_NO_PAUSE%"=="1" exit /b 1
pause
exit /b 1
