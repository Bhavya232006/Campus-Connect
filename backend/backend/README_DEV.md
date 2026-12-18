Dev: run backend locally and test

Start the backend jar (from the `backend` module):

- Build: `mvn -f backend/pom.xml clean package -DskipTests`
- Run: `java -jar backend/target/backend-0.0.1-SNAPSHOT.jar` or `mvn -f backend/pom.xml spring-boot:run`

Quick health check (once running):

- `curl http://localhost:8082/api/health`  (returns JSON with service + DB status)

Docker-compose (start a local MySQL used by the backend):

- `cd backend && docker-compose up -d`
- The compose file exposes MySQL on `3306` and sets root password to `sowmya@03` (match env vars or update `application.properties`).

Testing registration (Windows CMD — avoid PowerShell quoting pitfalls):

- `curl -i -X POST http://localhost:8081/api/auth/register -H "Content-Type: application/json" --data-raw "{\"email\":\"you@example.com\",\"password\":\"pass\",\"role\":\"student\"}"`

If you see malformed JSON errors, use the debug endpoint:

- `curl -i -X POST http://localhost:8081/api/auth/register/raw -H "Content-Type: application/json" --data-raw "{\"email\":\"you@example.com\",\"password\":\"pass\",\"role\":\"student\"}"`

This will echo back either the parsed fields or the raw body and parse error details which helps diagnose quoting/escaping issues in your client.

Notes:
- Frontend dev server runs on `http://localhost:5173` and the Vite proxy forwards `/api` calls to the backend.
- Ensure the backend is reachable on port `8081` and the `VITE_API_BASE_URL` is set if you run the frontend from a different host.

Database (local MySQL):
- The app uses `JDBC_DATABASE_URL`, `JDBC_DATABASE_USERNAME`, `JDBC_DATABASE_PASSWORD` environment variables if set; otherwise defaults to `jdbc:mysql://localhost:3306/campus_connect` and the username/password in `application.properties`.
- A lightweight `src/main/resources/schema.sql` is included and will be executed on startup to create minimal `users` and `profiles` tables for local development.

Security:
- Passwords are hashed with BCrypt before saving. Use the `/api/auth/login` endpoint with plain password to get a simple token for local testing.
