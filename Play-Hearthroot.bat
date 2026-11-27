@echo off
set "UNITY=D:\Unity\Hub\Editor\2022.3.50f1\Editor\Unity.exe"
set "PROJECT=D:\Farm Game V2"

if not exist "%UNITY%" (
  echo Unity 2022.3.50f1 is not installed at:
  echo   %UNITY%
  echo Install it first, then run this again.
  pause
  exit /b 1
)

echo Opening Hearthroot in Unity...
start "" "%UNITY%" -projectPath "%PROJECT%"
exit /b 0
