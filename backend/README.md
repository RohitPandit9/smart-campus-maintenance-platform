# CampusCare AI Backend

For Windows demo deployment use [the demo guide](../docs/DEMO_DEPLOYMENT_GUIDE.md). Cloudinary instructions below cover the non-demo deployment only.

Java 21 · Spring Boot 4.2.0 · Spring AI 2.1.0 · Spring Security JWT · Spring Data JPA · MySQL 8.4 · Flyway

This backend is added as a separate `backend/` folder and is designed around the API calls and payload shapes used by the existing React frontend under `../frontend/src/services/api/` and its mock equivalents.

## Version choices verified against official documentation

- Spring Boot **4.2.0**: GA announcement 19 Nov 2026. See https://spring.io/blog/2026/11/19/spring-boot-4-2-0-available-now/ and the 4.2 release notes.
- Spring AI **2.1.0**: GA announcement 20 Nov 2026. Spring AI 2.1.x requires Java 17+ and Spring Boot 4.2.x. See https://docs.spring.io/spring-ai/reference/2.1/get-started/project-setup.html (the page explicitly labels 2.1.0 as latest stable) and https://spring.io/blog/2026/11/20/spring-ai-2-1-0-GA-available-now/.
- Java 21 is selected as the project's LTS baseline; it satisfies the Spring AI 2.1 requirement.
- springdoc-openapi **3.2.1** is selected because its official compatibility matrix lists Spring Boot 4.2.x with springdoc 3.2.1.
- Spring AI uses the official BOM and `spring-ai-starter-model-ollama` starter. Complaint triage uses Spring AI 2.1 `DecisionModel` with fixed-choice questions for category, priority, and stated impact evidence. Department recommendation is resolved from the selected active category's single active department relationship in master data; the model does not invent department choices.
- REST controllers use Spring MVC; persistence uses Spring Data JPA; schema is managed by Flyway migrations rather than Hibernate auto-DDL.

## Run locally (Windows / IntelliJ)

Prerequisites: JDK 21 (verified with 21.0.11 LTS), IntelliJ IDEA, Maven 3.6.3+ (verified with 3.9.9; no Maven wrapper is checked into the repository), MySQL 8.4+ (or use Docker Compose below).

1. Create a MySQL database and a dedicated least-privilege application user (or use Docker Compose below).
2. Copy `.env.example` to `.env` and set `DB_USERNAME`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD` (Compose only) and a long random `JWT_SECRET`. There are no credential or JWT-secret fallbacks; the application will not start without `DB_USERNAME`, `DB_PASSWORD` or `JWT_SECRET`.
3. Set the same variables in the IntelliJ Run Configuration, or run via PowerShell after setting them.
4. Open `backend/pom.xml` in IntelliJ and load the Maven project.
5. Run `CampusCareBackendApplication`.

### Optional full Compose deployment

From this `backend/` folder:

```bash
docker compose --profile full up --build
```

On first startup, Flyway creates the schema and the application seeds master data (departments, categories, buildings, locations and SLA rules). User accounts are not created automatically: configure `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` once to create the first administrator, or create it through an explicit provisioning process. The MySQL port is not published to the host. The backend starts at `http://localhost:8080`; health check: `http://localhost:8080/actuator/health`; Swagger UI: `http://localhost:8080/swagger-ui.html` (requires a valid Bearer token — documentation is not public).

MySQL is published on loopback and the private Compose network. To open a client shell, run `docker compose exec mysql mysql -u<DB_USERNAME> -p`. If you reuse an existing volume that was initialized with earlier default credentials, create the dedicated application user manually or provision a new volume; do not delete existing data to make the new credentials work.

### Maven commands

```bash
mvn clean verify
mvn spring-boot:run
mvn test
mvn package
```

`mvn test` runs the unit tests and needs no database. `mvn package` produces `target/campuscare-backend-1.0.0.jar` (executable Spring Boot jar). Running the app (`mvn spring-boot:run` or from the IDE) requires a reachable MySQL database.

## Project structure

```
backend/
├── pom.xml                      # Maven build: Java 21, Spring Boot 4.2.0, Spring AI 2.1.0
├── Dockerfile                   # Multi-stage build, Temurin 21 JRE runtime image
├── docker-compose.yml           # MySQL 8.4 + backend services
├── .env.example                 # Environment variable template for Docker Compose
├── docs/                        # API contract, ERD, phases, deployment, verification report
└── src/main/java/com/campuscare/
    ├── CampusCareBackendApplication.java
    ├── api/          # DTOs, request models, response envelope, global exception handler, JSON views
    ├── config/       # DataSeeder (master data, optional bootstrap admin, opt-in demo users)
    ├── controller/   # REST controllers (auth, complaints, admin, AI, dashboards, notifications)
    ├── domain/       # JPA entities
    ├── repository/   # Spring Data JPA repositories
    ├── security/     # SecurityConfig (JWT resource server, CORS), ActiveAccountFilter, CurrentUser
    └── service/      # Business services (auth, complaints, admin, AI triage, cloud storage)
```

Flyway migrations live in `src/main/resources/db/migration/`; backend tests live under `src/test/java/`.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `DB_URL` | JDBC URL | local MySQL `campuscare` DB |
| `DB_USERNAME` / `DB_PASSWORD` | database credentials (required) | no default — startup fails if unset |
| `JWT_SECRET` | HMAC secret used to sign JWTs (required; at least 32 bytes, use 64+ random characters) | no default — startup fails if unset |
| `REFRESH_TOKEN_TTL` | refresh token lifetime (Java duration, e.g. `14d`) | `14d` |
| `CORS_ALLOWED_ORIGINS` | comma-separated allowed origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` | optional first administrator, created only when the users table is empty; password requires 12+ characters | empty (no administrator is created) |
| `BOOTSTRAP_ADMIN_NAME` | display name for the bootstrap administrator | `Facility Administrator` |
| `DEMO_USERS_ENABLED` | enables development/demo student and staff accounts (never an administrator); keep `false` in production | `false` |
| `DEMO_STUDENT_PASSWORD` / `DEMO_STAFF_PASSWORD` | passwords for demo accounts; required only when `DEMO_USERS_ENABLED=true` | empty |
| `AI_ENABLED` | enables Spring AI triage | `false` |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | image upload storage | empty (uploads report "not configured" until set) |

The demo runs with local storage and requires no cloud credentials.

## Initial administrator and optional demo accounts

No user account is created automatically. On an empty users table:

- Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (minimum 12 characters) and optionally `BOOTSTRAP_ADMIN_NAME` to create one administrator at startup. The bootstrap is skipped when users already exist, so existing records are never modified.
- Optionally set `DEMO_USERS_ENABLED=true` with `DEMO_STUDENT_PASSWORD` and `DEMO_STAFF_PASSWORD` to create development student/staff accounts. Demo mode never creates an administrator. Do not enable it in production.

Administrators can then provision staff and admin accounts through `POST /api/admin/users`. Never log or commit these credentials.

If you are upgrading from an earlier build that seeded demo accounts, rotate or remove those existing accounts manually. This change prevents new insecure accounts from being created; it intentionally does not delete existing user records.

## Authentication and token lifecycle (Phase 2)

### Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Student self-registration (always creates `STUDENT` role) |
| POST | `/api/auth/login` | Public | Authenticate with email + password |
| POST | `/api/auth/refresh` | Public | Rotate refresh token, get new access token |
| POST | `/api/auth/logout` | Public | Revoke the presented refresh token |

Registration accepts only student data; the role is forced to `STUDENT` server-side. STAFF and ADMIN accounts are provisioned by an administrator via `POST /api/admin/users`; the first administrator is created with the bootstrap variables described above.

### Token lifecycle

- **Access token**: JWT (HS256), 30-minute expiry, claims `sub` (user id), `role`, `email`. Validated statelessly on every request by the OAuth2 resource server; expired or tampered tokens get a `401 UNAUTHORIZED` JSON error.
- **Refresh token**: opaque 512-bit random value, returned on login/registration/refresh. Only its SHA-256 hash is stored in the `refresh_tokens` table. Default TTL is 14 days (`REFRESH_TOKEN_TTL`, e.g. `14d`).
- **Rotation**: every `POST /api/auth/refresh` revokes the presented token (`ROTATED`) and issues a new one in the same token family.
- **Reuse detection**: presenting an already-revoked refresh token revokes the *entire token family* (possible theft) and returns `401`.
- **Logout**: revokes the refresh token (`LOGOUT`). The stateless access token remains technically valid until its own 30-minute expiry — short access-token lifetimes plus rotating refresh tokens are the mitigation. The frontend discards its stored token immediately.
- **Concurrency**: refresh tokens are locked row-wise (`SELECT … FOR UPDATE`) during rotation, so two parallel refresh calls with the same token result in one success and one `401`.

### Refresh request/response

```http
POST /api/auth/refresh
Content-Type: application/json

{"refreshToken": "<opaque-token>"}
```

Response `data`: `{"token": "<new JWT>", "refreshToken": "<new opaque token>", "refreshTokenExpiresAt": "…"}`. Login and register return the same shape plus `user`.

### Role permissions (enforced server-side)

| Role | Permissions |
|---|---|
| STUDENT | Register; submit/read/comment own complaints; verify/reopen/feedback own resolutions; own dashboard and notifications |
| STAFF | View department queue + assigned complaints; claim department complaints; progress, resolve, comment; staff dashboard |
| ADMIN | Everything STAFF can do, plus user/staff/department/category/building/location/SLA administration, assignment, priority changes, analytics |

Authorization is enforced in the service layer and by `AccessDeniedException` → `403 FORBIDDEN`; frontend role checks are cosmetic only. Deactivated accounts are rejected on every request by `ActiveAccountFilter` (`401`), even with a still-valid JWT.

### Security configuration

- JWT secret comes from `JWT_SECRET` (mandatory; at least 32 bytes for HS256, use 64+ random characters; known/default values are rejected at startup). There is no fallback and the application fails closed when it is absent.
- CSRF is disabled because the API is stateless Bearer-token only; CORS is restricted to `CORS_ALLOWED_ORIGINS`.
- Passwords are BCrypt-hashed; login errors for unknown email, wrong password and inactive accounts all return the same generic `Invalid email or password.` message.
- Refresh tokens are stored hashed; raw tokens exist only in transit and in the client's storage.

## API base URL

The frontend's existing `.env.example` uses `VITE_API_BASE_URL=http://localhost:8080/api`; this backend deliberately keeps `/api` (not `/api/v1`) so the existing Axios service paths remain compatible.

Set frontend environment:

```env
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=http://localhost:8080/api
```

All successful API responses use `{ success, message, data, timestamp }`. The frontend Axios response interceptor unwraps `data`. Error responses use `{ success:false, code, message, errors?, timestamp, path }`.

## Master data management (Phase 3)

Departments, categories, buildings and locations are managed under `/api/admin/**` with ADMIN-only write access (list and get-by-id reads are open to authenticated users since the complaint form loads them). Business rules enforced server-side:

- Unique names for departments, categories, buildings (case-insensitive); unique location per building/block/floor/room (Flyway `V4__master_data_constraints.sql` adds the DB constraint).
- Categories must map to an existing department; active/new categories require an active department.
- Locations must belong to an existing building and one of its declared blocks; new locations require an active building; blocks containing locations cannot be removed.
- Deactivating a department cascades to its active categories (`deactivatedCategoryCount` in the response); a location cannot be reactivated while its building is inactive.
- No hard deletes — records are deactivated so historical complaints keep their references. `ddl-auto` stays `validate`; all schema changes go through Flyway.

New endpoints added in Phase 3: `GET /api/admin/departments/{id}`, `GET /api/admin/categories/{id}`, `GET /api/admin/locations/buildings/{id}`, `GET /api/admin/locations/{id}`.

## Complaint management (Phase 4)

- Student submission validates all master-data references and rejects inactive records; identity comes from the JWT, never the request body. Numbers follow `CMP-YYYY-NNNNNN` from a per-year sequence table.
- Status transitions go through a centralized `ComplaintLifecycle` table (SUBMITTED/ASSIGNED/IN_PROGRESS/RESOLVED/VERIFIED/REOPENED/REJECTED); `REJECTED` is admin-only from `SUBMITTED` and is terminal. Every transition records an immutable history row including the previous status (Flyway `V5`).
- `/api/complaints/my` and `/api/complaints` keep returning plain arrays for the existing frontend, and additionally support opt-in pagination (`page`, `size`), search (number/title), filters (status, category, department, priority, date range) and sorting (creation date, update date, priority rank) via JPA Specifications — no in-memory filtering.
- New endpoint: `POST /api/complaints/{id}/reject` (Admin).

## Assignment and resolution (Phase 5)

- Admin assignment validates active STAFF role and department eligibility; reassignment is supported and every assignment appends an immutable `complaint_assignments` history row (staff, assigned-by, department, timestamp, note).
- Staff claim is concurrency-safe: `SELECT ... FOR UPDATE` on the complaint inside the transaction means parallel claims produce exactly one winner; the rest receive a `400` "already been assigned" error. Claims are restricted to the staff member's own department and open statuses.
- Resolution requires the assigned staff member and IN_PROGRESS status; a second resolution attempt on an already-resolved complaint is rejected with `400` rather than creating a duplicate row. Evidence may be sent as `evidenceImages` (array of data URLs, as the frontend does) or the legacy single `image` field.
- Reopening never deletes previous resolution rows; verification, reopening and feedback are restricted to the reporting student. Feedback rating is validated 1–5.

## Notifications, SLA and file management (Phase 6)

### Notifications
- Persisted notifications with unique `eventKey` dedup, user preferences, ownership enforcement.
- Notification inserts deferred to `afterCommit` so complaint transactions are never broken by notification failures.
- Opt-in pagination (`page` param); plain array by default for frontend compatibility.

### SLA Engine
- `sla_cycles` table (Flyway V6): immutable cycle snapshots per complaint lifetime and per reopen.
- Rule hours snapshotted at cycle start; later rule edits never rewrite historical deadlines.
- Acknowledgement = first valid assignment in cycle; Resolution = staff resolution time (not student verification).
- Reopen opens a new cycle; old cycles preserved.
- `SlaScheduler`: periodic scan (configurable interval, disableable), marks breaches, raises notifications with dedup.
- `GET /admin/sla/breaches`: Admin-only breach report.
- **Deployment limitation**: scheduler uses Spring `@Scheduled` without distributed locking; in multi-instance deployments, ensure only one instance runs the scheduler.

### File Upload
- `POST /api/complaints/{id}/attachments`: authenticated multipart upload, reporting student only.
- Validates MIME type and size; uploads to Cloudinary server-side; only the URL is stored. The demo profile uses [local authenticated storage](../docs/LOCAL_FILE_STORAGE.md).
- Cloudinary is optional outside demo and unused in demo.

## Implemented feature modules

- Authentication: login, student registration, current user, profile, notification preferences, password update; JWT access tokens.
- Complaint lifecycle: submit, list mine, list staff/admin queue, detail, department-based claim, admin assignment, status update, comments, resolution, student verification, reopen, feedback, priority update.
- Master data: departments, categories, buildings, locations, staff and user administration; soft activation/deactivation.
- Notifications: list, unread count, mark one/all read, delete.
- Dashboards: student, staff and admin overview; analytics summary.
- SLA rules: editable priority-based acknowledgement and resolution targets.
- AI: Spring AI 2.1 `DecisionModel` classification and impact-based priority recommendations, active-master-data validation, review-required outcomes, deterministic fallback, ownership-checked `ChatModel` complaint summaries, and bounded on-demand embedding duplicate suggestions with labeled keyword fallback; maintenance insight endpoint.
- Cloud images: Cloudinary signed upload from the frontend's current data-URL image payload. Image bytes are not stored in MySQL.

## Spring AI configuration

The native demo uses Ollama. See [AI architecture](../docs/AI_ARCHITECTURE.md) and [Windows setup](../docs/OLLAMA_SETUP_WINDOWS.md).

AI endpoint:

```http
POST /api/ai/analyze-complaint
Content-Type: application/json
Authorization: Bearer <token>

{"title":"Ceiling fan not working","description":"The classroom fan stopped working."}
```

Outside demo, model providers default to none. If AI is disabled or the DecisionModel provider call fails, triage returns a clearly labelled `RULE_BASED_FALLBACK` result. Summarization also falls back when AI or a ChatModel is unavailable or the result is invalid. Both behaviors are explicit in response provenance; complaint submission and management continue without the provider.

The triage response keeps the existing suggestion fields and adds `categoryExplanation`, `priorityExplanation`, `reviewRequired`, and `fallbackReason`. `confidence` is the minimum provider-reported confidence across the category, priority, and impact decisions. It is not a calibrated probability; deterministic fallback reports `0.0` confidence. The summary endpoint accepts a complaint number, checks the same ownership/assignment access policy as complaint details, and preserves the existing `summary` and `provider` response keys while adding `source` and `fallbackReason`.

## Cloudinary image configuration

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. The backend validates image MIME type and size (5 MB), signs the upload request server-side, and stores only the returned secure URL in MySQL. Keep all three values server-side; never prefix them with `VITE_`.

## Database model

Flyway migration `src/main/resources/db/migration/V1__create_campuscare_schema.sql` creates:

`users`, `departments`, `complaint_categories`, `buildings`, `locations`, `complaints`, `complaint_status_history`, `complaint_comments`, `complaint_assignments`, `complaint_resolutions`, `complaint_feedback`, `notifications`, `sla_rules`, and `ai_analyses`.

A resolution is stored as a separate row so reopened complaints can have multiple resolution cycles. Feedback is unique per resolution cycle/student, so feedback from a prior resolution remains available after reopening. SLA cycle history and refresh-token rotation are planned hardening work before a public production release.

## REST contract inventory

### Auth and profile
- `POST /api/auth/login`
- `POST /api/auth/register` (student-only self-registration)
- `POST /api/auth/logout` (client token clearing; access JWT expires after 30 minutes)
- `GET/PATCH /api/users/me`
- `PUT /api/users/me/password`
- `GET/PUT /api/users/me/notification-preferences`

### Complaints
- `GET /api/complaints/my`
- `GET /api/complaints` (Admin all; Staff assigned + department unassigned)
- `GET /api/complaints/{id}`
- `POST /api/complaints`
- `PATCH /api/complaints/{id}` (priority; Admin only)
- `PATCH /api/complaints/{id}/status` (assigned Staff: ASSIGNED/REOPENED → IN_PROGRESS)
- `POST /api/complaints/{id}/comments`
- `POST /api/complaints/{id}/assignments` (Admin)
- `POST /api/complaints/{id}/claim` (Staff)
- `POST /api/complaints/{id}/resolution` (assigned Staff)
- `POST /api/complaints/{id}/verify` (reporting Student)
- `POST /api/complaints/{id}/reopen` (reporting Student)
- `POST /api/complaints/{id}/feedback` (reporting Student)

### Admin, master data, notifications, dashboards
- `/api/admin/users`, `/api/admin/staff`, `/api/admin/departments`, `/api/admin/categories`, `/api/admin/locations`, `/api/admin/locations/buildings`, `/api/admin/sla`
- `/api/notifications`, `/api/notifications/unread-count`, `/api/notifications/{id}/read`, `/api/notifications/read-all`
- `/api/dashboard/student`, `/api/dashboard/staff`, `/api/dashboard/admin`, `/api/admin/analytics`
- Public authenticated lookup routes: `/api/categories/active`, `/api/locations/active`, `/api/locations/buildings/active`
- AI routes: `/api/ai/analyze-complaint`, `/api/ai/detect-duplicates`, `/api/ai/summarize`, `/api/ai/maintenance-insights`

## Important limitations / production checklist

This is a complete first backend implementation scaffold with core business workflows, not a security-audited production service. Before a public launch:

1. Refresh-token rotation and server-side logout revocation are implemented (Phase 2); remaining work is access-token revocation lists or shorter lifetimes if stricter immediate-logout semantics are required.
2. Add SLA cycle snapshots and scheduled breach notifications; current overview endpoint is basic and `/admin/sla/breaches` currently returns an empty list.
3. Add pagination/filter query contracts to list endpoints and full chart-series parity with the frontend's mock analytics.
4. Add cloud-provider integration tests, AI provider contract tests, authorization matrix tests, and MySQL Testcontainers tests.
5. Add rate limiting, login throttling, audit logging, email verification, password reset, and secrets management.
6. Review student registration UI: backend intentionally creates STUDENT accounts only; staff/admin accounts must be provisioned by an administrator.
7. Provision `JWT_SECRET` and database credentials from a secret manager, and rotate any secret that was previously shared or committed.

## Official references

- Spring Boot reference: https://docs.spring.io/spring-boot/reference/
- Spring Boot SQL/JPA: https://docs.spring.io/spring-boot/reference/data/sql.html
- Spring Boot MVC: https://docs.spring.io/spring-boot/reference/web/servlet.html
- Spring Boot validation: https://docs.spring.io/spring-boot/reference/io/validation.html
- Spring Security JWT resource server: https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html
- Spring Security method security: https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html
- Spring AI 2.1 setup: https://docs.spring.io/spring-ai/reference/2.1/get-started/project-setup.html
- Spring AI Decision Models: https://docs.spring.io/spring-ai/reference/2.1/models/decision.html
- Spring AI Ollama Decision Models: https://docs.spring.io/spring-ai/reference/api/decision/ollama-decision.html
- Cloudinary Upload API: https://cloudinary.com/documentation/upload_images and https://cloudinary.com/documentation/authentication_signatures
- Flyway migrations: https://documentation.red-gate.com/flyway/flyway-concepts/migrations
