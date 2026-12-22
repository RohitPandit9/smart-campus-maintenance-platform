# CampusCare AI — Smart Campus Maintenance Platform (Frontend)

A polished, production-style SaaS frontend for managing campus maintenance complaints.
Students report issues, staff resolve them, and administrators monitor everything with
dashboards, analytics and SLA tracking.

See the [Windows demo guide](../docs/DEMO_DEPLOYMENT_GUIDE.md) for the Spring API, JWT, local images and Cloudflare Pages.

## Tech Stack

| Concern      | Library                                   |
| ------------ | ----------------------------------------- |
| Framework    | React 18 + Vite (JavaScript, no TypeScript) |
| Styling      | Tailwind CSS v4                            |
| Routing      | React Router DOM v6                        |
| Icons        | Lucide React                               |
| Charts       | Recharts                                   |
| HTTP (later) | Axios                                      |
| Notifications| React Hot Toast                            |

---

## Running Locally

Prerequisites: **Node.js 18+** and npm.

```bash
# 1. Install dependencies (already done if node_modules exists)
npm install

# 2. (Optional) copy the example env file — defaults work without it
cp .env.example .env

# 3. Start the dev server
npm run dev
# → open http://localhost:5173

# Production build
npm run build
npm run preview
```

---

## Mock Mode vs. Real API Mode

All data access goes through service modules in `src/services/api/`. Each service
has two implementations with **identical function signatures**:

- **Mock mode** (`src/services/mock/`) — in-browser data + `localStorage` persistence.
- **API mode** — Axios calls to the Spring Boot REST API.

Controlled by environment variables (see `.env.example`):

```bash
VITE_USE_MOCK_API=false                      # true enables mocks in development only
VITE_API_BASE_URL=http://localhost:8080/api  # used when mock mode is off
```

Pages never import mock arrays directly — they always call service functions, e.g.
`complaintApi.getMyComplaints()`. Production builds always use the real API.

Mock changes (new complaints, status updates, admin edits) persist across page
refreshes via `localStorage` under the key `campuscare_mock_db_v1`. To reset the demo
data, clear that key in DevTools → Application → Local Storage.

---

## Project Structure

```
src/
├── main.jsx                  # App bootstrap
├── App.jsx                   # Routes + toast container
├── config.js                 # Mock/API switch, base URL, token key
├── constants/                # Roles, statuses, priorities, categories, colours
├── context/
│   └── AuthContext.jsx       # Demo auth state (login / register / logout)
├── data/                     # Seed data (users, complaints, departments, …)
├── hooks/                    # useAsync (loading/error/data), useClickOutside
├── routes/
│   ├── AppRoutes.jsx         # All routes + role-based protection
│   └── ProtectedRoute.jsx    # Auth + role guard
├── services/
│   ├── api/                  # apiClient (Axios) + service facades
│   │   ├── apiClient.js
│   │   ├── authApi.js
│   │   ├── complaintApi.js
│   │   ├── dashboardApi.js
│   │   └── adminApi.js
│   └── mock/                 # Mock implementations + localStorage store
│       ├── mockStore.js
│       ├── mockAuthApi.js
│       ├── mockComplaintApi.js
│       ├── mockDashboardApi.js
│       └── mockAdminApi.js
├── components/
│   ├── layout/               # AppLayout, Sidebar, Topbar, Breadcrumbs, Logo, dropdowns
│   └── ui/                   # Button, Badge, Card, Modal, FormField, Table, …
├── pages/
│   ├── auth/                 # Login, Register (+ shared AuthLayout)
│   ├── student/              # Dashboard, Report Issue, My Complaints
│   ├── staff/                # Staff Dashboard (assigned work + actions)
│   ├── admin/                # Dashboard, Analytics, Users, Departments,
│   │                         # Locations, Complaints, SLA
│   ├── complaints/           # Complaint Detail (shared by all roles)
│   └── NotFound.jsx
├── styles/index.css          # Tailwind + global styles
└── utils/                    # cn, date formatting, mock AI analysis, placeholders
```

---

## Features by Role

### Student
- Dashboard with summary cards, recent complaints, activity feed and quick actions
- **Report Issue** form with validation, character counter, image preview and an
  **AI Smart Analysis panel** (deterministic mock — suggested category, priority,
  department and summary, clearly labelled as suggestions)
- **My Complaints** with search, filters, sorting and pagination
- Complaint detail with timeline, comments, AI analysis and **reopen** for resolved issues

### Staff
- Assigned/unassigned work queues with status, category and priority filters
- Update status, add comments, and **resolve with a note + mock evidence image**

### Admin
- KPI dashboard: totals, overdue, average resolution time, SLA compliance
- Charts (Recharts): trend line, category bars, status donut, department workload
- **Analytics** page with date-range, category and department filters
- **User Management** — search, role filter, add/edit modal, activate/deactivate
- **Department Management** — add/edit with staff counts
- **Location Management** — buildings/blocks/floors/rooms with search & filter
- **Complaint Management** — assign to staff, change status/priority, view history
- **SLA Management** — editable acknowledge/resolve targets per priority

---

## API

See the [backend API contract](../backend/docs/API-CONTRACT.md). The Axios client unwraps response envelopes and coordinates JWT refresh. Local images use authenticated blob requests.

## Design Notes

Light SaaS theme: white cards on a slate background, deep-navy text, indigo primary,
green/amber/red status colours. Lucide icons throughout, Inter typeface, rounded cards
with subtle shadows, accessible focus rings, `prefers-reduced-motion` respected,
responsive from 375px upward. Design decisions were guided by the UI/UX Pro Max
design-intelligence checklist (accessible contrast, visible focus states, SVG icons,
mobile breakpoints, loading skeletons and empty states).

---
