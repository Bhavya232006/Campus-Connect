# CampusConnect — Local dev quickstart

This repository has two main pieces:

- backend: Java Spring Boot API (port 8082)
- campus-connect-hub-main: frontend (Vite + React, port 5173)

Quick start (local dev):

1. Start local MySQL for backend (optional - backend can also connect to an existing MySQL instance):
   - cd backend
   - docker-compose up -d

2. Start backend
   - mvn -f backend/pom.xml spring-boot:run
   - Confirm health: curl http://localhost:8082/api/health

3. Start frontend
   - cd campus-connect-hub-main/campus-connect-hub-main
   - npm install
   - npm run dev
     - Note: the `dev` script is configured to bind to `localhost:5173`. If you run from the repository root you can also run:
       `npm --prefix campus-connect-hub-main/campus-connect-hub-main run dev`
   - Open http://localhost:5173 (or http://127.0.0.1:5173 if `localhost` shows 404)

Troubleshooting if you see a 404 at http://localhost:5173
   - Make sure you're running `npm run dev` from the `campus-connect-hub-main/campus-connect-hub-main` folder or use the `npm --prefix` command above.
   - Check the dev server terminal: it should display a message like `Local: http://localhost:5173` (if port was already used, Vite chooses another port and prints it).
   - If you still see 404, try opening `http://127.0.0.1:5173` (some environments prefer IPv4 loopback).
   - Run `.\dev\check-frontend-port.ps1` (PowerShell) to confirm a process is listening on port 5173.
   - If the port is not listening, stop any other processes using that port or pass `--port` to the `dev` command to force a port.

Notes & Troubleshooting
- If you see `Login failed` in the UI, open browser devtools Network tab and inspect `/api/auth/login` response body/status, or hit `http://localhost:8082/api/health` to confirm backend and DB are reachable.
- The backend reads DB connection from environment variables: `JDBC_DATABASE_URL`, `JDBC_DATABASE_USERNAME`, `JDBC_DATABASE_PASSWORD` — adjust them or update `backend/src/main/resources/application.properties` for local testing.
- For local dev the Vite server proxies `/api` to `http://localhost:8082`, so the frontend normally uses relative `/api/...` requests.

If you'd like, I can run a small set of automated checks or add a simple `make`/`ps1` script to start all components in order.
