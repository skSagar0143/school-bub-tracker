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

## Authentication and sessions
Access tokens are short-lived. The frontend automatically exchanges an expired access token for a rotated refresh token and retries the failed request. Refresh-token identifiers are stored per user; reuse of an already rotated token is rejected. Logout, password change, password reset and account deactivation revoke the active refresh token. The current implementation supports one active refresh session per account.

## Role workflows

### School Admin
Manage the school profile, students, drivers, buses, routes, stops, transport assignments, driver absences, trip schedules, generated trips and user accounts from the administration workspace. Recording a driver absence validates a replacement driver and transfers affected scheduled trips; future trip generation also honors active absence records.

### Driver
The driver dashboard loads trips assigned to the signed-in driver for the current date. Drivers can start and complete their own trips, update stop arrival/departure/skip status, record student boarding/drop-off/absence and share GPS coordinates while a trip is in progress. Driver APIs verify that the trip belongs to the authenticated driver.

### Student
Students receive a login account when the school administrator generates student credentials. The student dashboard displays only that student's profile, recent trip status, assigned stop and the current bus location while their trip is in progress. It does not expose the other students assigned to the same bus.

Driver absence API endpoints:
- `GET /driver-absences`
- `POST /driver-absences/driver/{driverId}`

Student API endpoint:
- `GET /api/student/me`

### Route monitoring
After a driver starts a trip, GPS updates automatically mark the next stop as arrived when the bus enters the configured stop geofence (default 100 m). The driver still confirms boarding/drop-off and marks the stop departed after completing the stop. Driver and Admin trip panels refresh active trip progress automatically. Driver GPS updates are also compared with the route line formed by the trip's stop coordinates. The backend opens a route-deviation alert when the bus is farther than `ROUTE_DEVIATION_THRESHOLD_METERS` (default 500 m) and `STOP_GEOFENCE_RADIUS_METERS` (default 100 m) from that line and resolves it when the bus returns within range. School Admins can see the current bus coordinates, open the live map, and view the alert history in the trip details panel. Admin live-location endpoint: `GET /api/trips/{tripId}/location`. Stops need valid latitude/longitude values for route monitoring to work.

### Parent
Create a `PARENT` user from **Users** using the exact email stored in the student's **Parent Email** field. Parents sign in with that email and their password. The parent dashboard lists matching active students, displays current trip status and the latest GPS location, and refreshes automatically. Parent notifications are stored in the application inbox for trip start/completion and student boarding/drop-off/absence events.

All signed-in roles can change their password from the account menu; the backend verifies the current password before saving the new password.

Parent API endpoints:
- `GET /api/parent/children`
- `GET /api/parent/notifications`
- `PATCH /api/parent/notifications/{notificationId}/read`

Driver API endpoints:
- `GET /api/driver/trips/today`
- `PATCH /api/driver/trips/{tripId}/status`
- `PATCH /api/driver/trips/{tripId}/stops/{stopId}/status`
- `PATCH /api/driver/trips/{tripId}/students/{tripStudentId}/status`

**Parent-linking security note:** this release links a parent account to student records by matching the account email with the school-admin-maintained parent email. Provision parent accounts only after verifying the guardian's identity and contact details through the school. Email verification and invitation/claim flow remain future hardening items. Notifications are currently in-app; SMTP, SMS and mobile push delivery are not configured.

## CI
GitHub Actions runs Maven verification with MySQL and builds the frontend on pushes and pull requests. Build containers locally with `docker compose build`.

## Production hardening still required
This Compose setup is a local development baseline, not a production deployment. Add TLS/reverse proxy, least-privilege database users, backups, managed secrets, monitoring, network restrictions and versioned database migrations before hosting public traffic. Child live-location data is only returned through the parent portal after the authenticated parent email is matched to the student's parent email. Complete identity verification, audit logging and penetration testing before exposing this to production users.
