@echo off
echo Starting MySQL with Docker Compose...
cd /d "c:\Users\User\Desktop\bhavya\CampusConnect\backend\backend"
docker-compose up -d
if %errorlevel% neq 0 (
  echo Docker daemon not running? Start Docker Desktop first or install local MySQL.
)
echo MySQL ready on localhost:3306 (pass: sowmya@03)
pause
