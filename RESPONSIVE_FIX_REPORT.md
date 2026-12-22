# CampusCare AI — Responsive Fix & Regression Report

## 1. Findings & Resolutions

### Fix 1: Landing Navbar Wrapping at `768×1024` (High) — **PASS**
- **File:** `frontend/src/components/landing/LandingNavbar.jsx`
- **Resolution:** Moved the desktop navigation and CTA breakpoint from `md:` (`768px`) to `lg:` (`1024px`), moved the mobile hamburger/drawer from `md:hidden` to `lg:hidden`, and added `whitespace-nowrap` to `CampusCare AI` wordmark, desktop nav links, `Sign In`, and `Get Started`.
- **Verification:** At `768×1024` and `820×1180`, the hamburger menu renders cleanly (open/close verified at `320×568` and `768×1024`). At `1024×768` and above (`1280×720`, `1366×768`, `1440×900`, `1600×900`, `1920×1080`), the full desktop navbar fits on a single line with zero wrapping.

### Fix 2: Duplicate Floating Hero Cards on 3D Campus Map (Medium) — **PASS**
- **File:** `frontend/src/components/landing/LandingHero.jsx`
- **Resolution:** Visually inspected `frontend/src/assets/campus-map-3d.webp` and confirmed all 4 issue cards (`Broken Fan`, `Water Leakage`, `Lighting Issue`, `AC Not Working`) and pins are already baked into the image. Removed the duplicate HTML `IssueCard` overlays (`MARKERS`, `ASSIGNED_MARKER`, `MapPin`, `IssueCard`) and gave the image a descriptive `alt` attribute (`"Isometric 3D campus illustration showing live maintenance issue status cards"`), preserving the radial edge mask and drop shadow.
- **Verification:** Verified at `320×568`, `768×1024`, and `1440×900` that only the clean 3D map image renders, with zero overlapping duplicate cards.

### Fix 3: Login Branding Panel Text Contrast (Medium) — **PASS**
- **File:** `frontend/src/pages/auth/AuthLayout.jsx`
- **Resolution:** Strengthened the light-mode cream gradient scrim (`bg-gradient-to-b from-cream/95 via-cream/90 to-cream/75 lg:bg-gradient-to-r lg:from-cream lg:from-35% lg:via-cream/90 lg:via-65% lg:to-cream/25`) and darkened light-mode text classes (`text-ink` for description/benefits, `text-ink-soft` for copyright) so all text maintains crisp readability over the background photo on both mobile and desktop.
- **Verification:** Confirmed readable contrast on `/login` at `360×800` and `1440×900`.

### Fix 4: Mobile Authentication Stacked Layout (Low) — **PASS**
- **File:** `frontend/src/pages/auth/AuthLayout.jsx`
- **Resolution:** Reduced vertical padding and spacing below `lg:` (`px-5 py-5 sm:px-8 sm:py-6`, compact headline/benefit spacing `mt-4 space-y-2.5 lg:mt-8 lg:space-y-4`, `h-8 w-8 lg:h-10 lg:w-10` icons, and `py-6 sm:py-8 lg:py-16` on `<main>`) while keeping all content visible and preserving the `lg:` split layout.
- **Verification:** Confirmed `/login` and `/register` at `320×568` and `360×800` are more compact with zero clipped/overlapping inputs, and validation + `Tab` keyboard focus work cleanly.

### Fix 5: 404 Page Accessibility & Copy (Low) — **PASS**
- **File:** `frontend/src/pages/NotFound.jsx`
- **Resolution:** Wrapped the 404 view in `<main>`, replaced `<Link to="/"><Button>Go to Dashboard</Button></Link>` with a single semantic `<Link to="/">Back to Home</Link>` styled as a button with visible `focus-visible` ring, and removed the unused `Button` import.
- **Verification:** Confirmed `<main>` landmark, single semantic link, clean navigation back to `/`, and centered layout at `360×800` and `1440×900`.

---

## 2. Exact Files Changed

1. `frontend/src/components/landing/LandingNavbar.jsx`
2. `frontend/src/components/landing/LandingHero.jsx`
3. `frontend/src/pages/auth/AuthLayout.jsx`
4. `frontend/src/pages/NotFound.jsx`

*(No backend files, database schemas/records, dependencies, or auth/JWT files were modified.)*

---

## 3. Before / After Screenshots

| Route & Viewport | Before (Audit `3e487dbf...`) | After (Regression `165e1420...`) |
|---|---|---|
| `/` at `768×1024` (navbar) | `steps/63/media_0.png` (2-line wrapped nav/CTAs) | `steps/55/media_0.png` (clean hamburger button) |
| `/` at `1024×768` (navbar) | — | `steps/70/media_0.png` (single-line desktop nav) |
| `/` at `320×568` (hero/menu) | `steps/16/media_0.png`, `steps/25/media_0.png` | `steps/31/media_0.png`, `steps/27/media_0.png` |
| `/` at `1440×900` (hero map) | `steps/80/media_0.png` (duplicate cards) | `steps/86/media_0.png` (clean 3D map) |
| `/login` at `1440×900` (contrast) | `steps/121/media_0.png` (low contrast) | `steps/106/media_0.png` (strong cream scrim) |
| `/login` at `360×800` (stack/focus) | `steps/167/media_0.png` | `steps/114/media_0.png`, `steps/125/media_0.png` |
| `/login` at `320×568` | — | `steps/133/media_0.png` |
| `/register` at `360×800` | `steps/220/media_0.png` | `steps/160/media_0.png` |
| `/nonexistent-route` at `360×800` & `1440×900` | `steps/246/media_0.png`, `steps/248/media_0.png` | `steps/190/media_0.png`, `steps/194/media_0.png` |

---

## 4. Viewports Tested

All 13 requested viewports were tested in Chrome across `/`, `/login`, and `/register` (and `360×800` & `1440×900` on `/nonexistent-route`):
`320×568`, `360×800`, `390×844`, `430×932`, `600×960`, `768×1024`, `820×1180`, `1024×768`, `1280×720`, `1366×768`, `1440×900`, `1600×900`, `1920×1080`.

---

## 5. Browser Regression Results

| Check | Result | Details |
|---|---|---|
| Horizontal overflow (all 13 viewports, all 4 routes) | **PASS** | Zero horizontal overflow or clipped content. |
| Fix 1: Navbar (`768×1024` hamburger, `1024px+` single-line) | **PASS** | Hamburger open/close verified at `320×568` & `768×1024`; single-line desktop nav verified `1024×768`–`1920×1080`. |
| Fix 2: Clean hero 3D map (no duplicate cards) | **PASS** | Verified at `320×568`, `768×1024`, `1440×900`. |
| Fix 3 & 4: Auth contrast, compact mobile stack, validation & Tab focus | **PASS** | Verified on `/login` & `/register` at `320×568`, `360×800`, `1440×900`. |
| Fix 5: 404 `<main>` landmark & `Back to Home` semantic link | **PASS** | Verified at `360×800` & `1440×900`; clicking `Back to Home` navigated to `/`. |
| Console errors & failed network requests | **PASS** | **0** JS console errors/warnings; **0** failed HTTP requests (`>= 400`). |

---

## 6. Build and Test Results

- `cd frontend && npm run build:local`: **PASS** (`vite build --mode localdemo` succeeded in `5.07s`, producing `dist-local/`).
- `cd frontend && npm run build` (without a public HTTPS DNS `VITE_API_BASE_URL`): Fails by design (`vite.config.js` `publicApi()` guard requires a public HTTPS DNS origin and `/api` path for non-local production builds).
- Automated frontend unit tests: **NOT TESTED** (no unit test script exists in `frontend/package.json`).

---

## 7. Remaining Limitations

- **Authenticated Student, Staff, and Admin routes:** **`NOT TESTED`** in this regression run because the live `demo` MySQL database has no documented user credentials and read-only rules prohibit creating accounts or modifying database records.
