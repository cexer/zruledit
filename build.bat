@echo off
setlocal
cd /d "%~dp0"
set "SDK=..\..\libraries\zionjs\bin"
if not exist "%SDK%\zionjs\components\font.zut" (
    echo This build needs a ZionJS SDK with shared font declarations.
    exit /b 1
)
call zmake.bat vs2022 || exit /b 1
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.Component.MSBuild -property installationPath`) do set "VS=%%i"
if not defined VS exit /b 1
"%VS%\MSBuild\Current\Bin\MSBuild.exe" zruledit-vs2022.sln /p:Platform=x64 /p:Configuration=lib-release /m /nologo /v:m || exit /b 1
xcopy /e /i /q /y "%SDK%\zionjs" "bin\zionjs" >nul || exit /b 1
copy /y "%SDK%\*.dll" "bin\" >nul || exit /b 1
xcopy /e /i /q /y ui bin\ui >nul || exit /b 1
xcopy /e /i /q /y templates bin\templates >nul || exit /b 1
exit /b 0
