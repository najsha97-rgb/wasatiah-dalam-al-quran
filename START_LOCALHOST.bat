@echo off
cd /d "%~dp0"
echo Memulakan pelayan Web-PWA Al-Wasatiyyah fi al-Quran al-Karim (al-Sallabi) di http://localhost:8082 ...
start http://localhost:8082
python -m http.server 8082
pause
