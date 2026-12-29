# School Bus Tracker

School transport management and live bus tracking application. This repository contains a Spring Boot backend and React + TypeScript web application.

## Repository layout
- `backend/bus-tracker` — Java 21, Spring Boot, MySQL, Redis, Kafka and JWT security.
- `frontend/web-app` — React, TypeScript, Vite and React Router.
- `docker-compose.yml` — local full-stack environment.
- `.github/workflows` — backend and frontend CI.

## Run the full stack with Docker
Prerequisites: Docker Desktop (or Docker Engine) with Compose v2.

1. Copy `.env.example` to `.env` and replace all CHANGE_ME values.
2. Generate a 32-byte Base64 credential key using `openssl rand -base64 32`.
3. Create RSA JWT keys in `backend/bus-tracker/secrets` (never commit this folder):
   ```bash
   mkdir -p backend/bus-tracker/secrets
   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out backend/bus-tracker/secrets/private_key.pem
   openssl pkey -in backend/bus-tracker/secrets/private_key.pem -pubout -out backend/bus-tracker/secrets/public_key.pem
   ```
   The private key must be PKCS#8 and public key X.509 PEM.
4. Start: `docker compose up --build -d`; inspect: `docker compose ps`.
5. Open web app at http://localhost:3000, API at http://localhost:8080/sm, Swagger at http://localhost:8080/sm/swagger-ui.html, health at http://localhost:8080/sm/actuator/health.

Useful commands: `docker compose logs -f backend`, `docker compose logs -f frontend`, `docker compose down`. To delete all persisted local data use `docker compose down -v` (destructive).

## Initial School Admin
Bootstrap is disabled by default. For a fresh local database only, set `APP_BOOTSTRAP_ADMIN_ENABLED=true` and a strong `APP_BOOTSTRAP_ADMIN_PASSWORD` in `.env`. The bootstrap skips creation if the email already exists. Disable it again after provisioning.

## Run without Docker
Backend: `cd backend/bus-tracker && ./mvnw spring-boot:run`. Configure MySQL, Redis, JWT keys and credentials via environment variables.
Frontend: `cd frontend/web-app && npm ci && npm run dev`. Set `VITE_API_BASE_URL` to the backend URL including `/sm`.

## CI
GitHub Actions runs Maven verification with MySQL and builds the frontend on pushes and pull requests. Build containers locally with `docker compose build`.

## Production hardening still required
This Compose setup is a local development baseline, not a production deployment. Add TLS/reverse proxy, least-privilege database users, backups, managed secrets, monitoring, network restrictions and versioned database migrations before hosting public traffic. Do not expose child live-location endpoints without server-side parent-child/trip relationship authorization.
