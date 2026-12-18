@echo off
echo Starting Spring Boot backend...
cd /d "c:\Users\User\Desktop\bhavya\CampusConnect\backend\backend"
mvnw.cmd clean spring-boot:run
if %errorlevel% neq 0 (
  echo Build failed. Check Java version (needs 17+), Maven.
)
echo Backend ready on http://localhost:8082/api/health
pause
