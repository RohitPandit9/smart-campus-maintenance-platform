# CampusCare AI — Smart Campus Maintenance Platform

A full-stack campus maintenance management platform where **Students** report issues, **Staff** claim and resolve work orders with evidence, and **Administrators** manage departments, categories, locations, users, SLA rules, and analytics.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router, Axios, Recharts, Lucide React
- **Backend:** Java 21, Spring Boot 4.2.0, Spring Security (JWT + rotating refresh tokens), Spring Data JPA, Flyway, Spring AI 2.1.0 (Ollama / OpenAI optional)
- **Database:** MySQL 8.4 (InnoDB)
- **Image Storage:** Cloudinary (optional; local storage supported in `demo` profile)

## Project Structure

```text
Ai-Based Smart Campus Maintenance Platform/
├── backend/              # Spring Boot REST API, Flyway migrations, Dockerfile, Docker Compose
├── frontend/             # React + Vite web application
├── .gitignore
└── README.md
```

## Prerequisites

- **Java:** JDK 21+
- **Maven:** 3.9+
- **Node.js:** 18+ and npm
- **Database:** MySQL 8.4 (or Docker Desktop)

## Getting Started (Local Setup)

### 1. Environment Variables

Copy the example environment files and fill in your own secrets (never commit real `.env` files):

- **Backend:** copy `backend/.env.example` → `backend/.env`
  - Required: `DB_USERNAME`, `DB_PASSWORD`, `DB_MIGRATION_USERNAME`, `DB_MIGRATION_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `JWT_SECRET` (at least 32 random bytes), `CORS_ALLOWED_ORIGINS`
  - Optional first admin (created only when `users` table is empty): `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (12+ chars), `BOOTSTRAP_ADMIN_NAME`
  - Optional image storage: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - Keep `DEMO_USERS_ENABLED=false` in production
- **Frontend:** copy `frontend/.env.example` → `frontend/.env`
  - `VITE_USE_MOCK_API=false`
  - `VITE_API_BASE_URL=http://127.0.0.1:18080/api` (or your backend `/api` URL)

### 2. Start Backend & MySQL

Using Docker Compose (from `backend/`):

```powershell
cd backend
docker compose up --build
```

Or run locally with Maven (requires MySQL 8.4 running and env vars set):

```powershell
cd backend
mvn clean package
mvn spring-boot:run
```

Flyway runs migrations automatically on startup (`V1`–`V10`), and Hibernate validates the schema (`ddl-auto: validate`).

### 3. Start Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Build & Test Commands

### Backend

```powershell
cd backend
mvn clean test
mvn -DskipTests package
```

### Frontend

```powershell
cd frontend
npm run build:local   # local demo build (dist-local/)
npm run build         # production build (requires public HTTPS DNS VITE_API_BASE_URL)
```

## Key Features & Roles

- **Student:** Report complaints with AI-assisted triage suggestions, upload images, track status timeline, add comments, verify resolutions, submit feedback, manage notifications and profile.
- **Staff:** View assigned and department-unassigned complaints, claim issues, update status to `IN_PROGRESS`, add comments, resolve with evidence and notes.
- **Admin:** Campus-wide dashboard and analytics, SLA compliance monitoring, complaint management, user management, departments, categories, buildings/locations, and configurable SLA rules.

## Database ER Diagram

```mermaid
erDiagram
    departments ||--o{ users : "has staff"
    departments ||--o{ complaint_categories : "owns"
    departments ||--o{ complaints : "handles"
    departments ||--o{ complaint_assignments : "assigned in"

    buildings ||--o{ locations : "contains"
    buildings ||--o{ complaints : "located in"
    locations ||--o{ complaints : "exact location"
    complaint_categories ||--o{ complaints : "classifies"

    users ||--o{ refresh_tokens : "holds"
    users ||--o{ complaints : "reports"
    users ||--o{ complaints : "assigned to"
    users ||--o{ complaint_status_history : "changes status"
    users ||--o{ complaint_comments : "writes"
    users ||--o{ complaint_assignments : "assigns / receives"
    users ||--o{ complaint_resolutions : "resolves / verifies"
    users ||--o{ complaint_feedback : "submits"
    users ||--o{ notifications : "receives"
    users ||--o{ ai_analyses : "requests"

    complaints ||--o{ complaint_status_history : "tracks"
    complaints ||--o{ complaint_comments : "has"
    complaints ||--o{ complaint_assignments : "logs"
    complaints ||--o{ complaint_resolutions : "resolved by"
    complaints ||--o{ complaint_feedback : "receives"
    complaints ||--o{ sla_cycles : "monitors"
    complaints ||--o{ ai_analyses : "analyzed by"

    complaint_resolutions ||--o| complaint_feedback : "rated by"

    departments {
        varchar id PK
        varchar name UK
        boolean active
    }
    users {
        varchar id PK
        varchar email UK
        varchar role
        varchar department_id FK
        varchar student_id UK
        boolean active
    }
    refresh_tokens {
        varchar id PK
        varchar user_id FK
        varchar family_id
        varchar token_hash UK
        boolean revoked
    }
    complaint_categories {
        varchar id PK
        varchar name UK
        varchar department_id FK
        boolean active
    }
    buildings {
        varchar id PK
        varchar name UK
        int floors
        boolean active
    }
    locations {
        varchar id PK
        varchar building_id FK
        varchar label
        boolean active
    }
    complaints {
        varchar id PK
        varchar complaint_number UK
        varchar title
        varchar category_id FK
        varchar priority
        varchar status
        varchar building_id FK
        varchar location_id FK
        varchar reported_by FK
        varchar assigned_to FK
        varchar department_id FK
    }
    complaint_status_history {
        varchar id PK
        varchar complaint_id FK
        varchar previous_status
        varchar status
        varchar changed_by FK
    }
    complaint_comments {
        varchar id PK
        varchar complaint_id FK
        varchar user_id FK
        varchar text
    }
    complaint_assignments {
        varchar id PK
        varchar complaint_id FK
        varchar assigned_by FK
        varchar staff_id FK
        varchar department_id FK
    }
    complaint_resolutions {
        varchar id PK
        varchar complaint_id FK
        varchar resolved_by FK
        varchar verification_status
        varchar verified_by FK
    }
    complaint_feedback {
        varchar id PK
        varchar complaint_id FK
        varchar resolution_id FK
        varchar student_id FK
        int rating
    }
    sla_rules {
        varchar id PK
        varchar priority UK
        int acknowledge_hours
        int resolve_hours
    }
    sla_cycles {
        varchar id PK
        varchar complaint_id FK
        int cycle_number
        boolean ack_breached
        boolean resolve_breached
    }
    notifications {
        varchar id PK
        varchar recipient_user_id FK
        varchar type
        boolean is_read
        varchar event_key UK
    }
    ai_analyses {
        varchar id PK
        varchar complaint_id FK
        varchar requested_by FK
        varchar provider
        varchar model
    }
    complaint_number_sequences {
        int year PK
        bigint next_value
    }
```

## Security Notes

- Keep all `.env` files out of Git (`.gitignore` already excludes them).
- Use separate database accounts for Flyway migrations (DDL) and runtime JPA access (DML-only: `SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- Never expose `JWT_SECRET`, database passwords, or `CLOUDINARY_API_SECRET` in frontend `VITE_*` variables.
- Keep MySQL port `3306` private in production.
- Disable Swagger/OpenAPI or keep it authenticated-only in production.

## Additional Documentation

- [Backend README](backend/README.md)
- [Frontend README](frontend/README.md)
