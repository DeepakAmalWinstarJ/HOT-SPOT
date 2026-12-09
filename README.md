<div align="center">
  <img src="public/brand/hotspot-logo.png" alt="HotSpot Official Logo" width="200" />
  <h1>HotSpot 2.0 — India's Hidden Travel Discovery Network</h1>
  <p><strong>Discover Beyond the Ordinary.</strong> Explore More. Travel Smarter. Discover the Unexpected.</p>
  <p>
    <img src="https://img.shields.io/badge/React-19-21865B?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-103B54?style=flat-square&logo=typescript" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Express-4.21-123F32?style=flat-square&logo=express" alt="Express 4" />
    <img src="https://img.shields.io/badge/SQLite-node%3Asqlite-092C25?style=flat-square&logo=sqlite" alt="Node SQLite" />
    <img src="https://img.shields.io/badge/Google%20Maps-Platform-F49A35?style=flat-square&logo=googlemaps" alt="Google Maps Platform" />
    <img src="https://img.shields.io/badge/License-MIT-43A878?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## Overview

**HotSpot 2.0** is a full-stack, location-based hidden travel discovery, safety intelligence, and trip-planning web application focused on India's lesser-known natural destinations — hidden waterfalls, misty viewpoints, shola forests, highland lakes, secluded beaches, historical hill forts, trekking trails, backwaters, and scenic corridors.

Built around a forest-green (`#123F32`), dark evergreen (`#092C25`), deep navy (`#103B54`), warm cream (`#F7F5ED`), and sunset orange (`#F49A35`) design system derived directly from the official HotSpot compass-and-mountain emblem, HotSpot combines an Express + SQLite backend with a React + Vite frontend and official Google Maps Platform integration.

### Core Engineering Principles

1. **Official Google Maps Platform Integration**: Uses `@googlemaps/js-api-loader`, `@googlemaps/markerclusterer`, Places API (New), Routes API v2, Place Photos proxy, and Autocomplete. Never substitutes OpenStreetMap/Leaflet while claiming Google Maps — when `VITE_GOOGLE_MAPS_BROWSER_KEY` or `GOOGLE_MAPS_SERVER_KEY` are not configured, explicit setup panels and external `google.com/maps` navigation links are shown.
2. **Authentic Photography & Media Governance**: Zero AI-generated destination imagery. Seeded destinations use verified Wikimedia Commons photography recorded in [`server/wikimediaCredits.json`](server/wikimediaCredits.json) with author/license metadata, Google Places photos carry Google author attributions via a server proxy, and destinations without verified photos render `"Real destination photograph coming soon."`.
3. **Database & Terms Separation**: Keeps verified HotSpot catalog records, community contributions, and live Google Places API responses separated cleanly without bulk copying restricted Google Places descriptions/reviews into SQLite.
4. **Honest Telemetry & Configuration States**: Unverified entry fees/opening hours show `"Information not available"` / `"Not verified"`, weather clearly distinguishes live Open-Meteo forecasts from seasonal advice, and the Trip Planner discloses whether live Gemini/OpenAI generation or deterministic local route curation is active.

---

## Key Features

### Discovery, Geography & Maps
- **14-Section Cinematic Landing Experience**: Hero discovery search, interactive Three.js 3D trail compass (`InteractiveCompass3D`), nearby escapes, Tamil Nadu & Kerala highlights, India exploration strip, live map preview, community stories, and safety pillars.
- **India-Wide Geographical Hierarchy**: `India -> State/UT -> District -> City/Taluk -> Locality -> Destination` ([`/districts`](src/pages/DistrictsPage.tsx)), featuring initial seeded depth across **Tamil Nadu** and **Kerala** alongside **Karnataka**, **Goa**, **Andhra Pradesh**, and **Telangana**.
- **17 Curated Categories**: Waterfalls, Mountains, Viewpoints, Lakes, Beaches, Forests, Trekking, Camping, Nature Trails, Historical Places, Wildlife, Dams, Backwaters, Gardens, Caves, Scenic Roads, and Adventure Activities.
- **Explore & Strict Radius Search** ([`/explore`](src/pages/ExplorePage.tsx)): Multi-filter discovery (keyword search, state, district, category, risk level, verification source, strict geographic radius `5 KM`–`200 KM` / custom, sort order, Grid/List/Map switcher) paired with live Google Places search.
- **Interactive Map & Hidden Spot Radar** ([`/map`](src/pages/MapExplorerPage.tsx), [`/radar`](src/pages/MapExplorerPage.tsx)): Custom category pins, clustering, terrain/roadmap/satellite/hybrid switching, search radius overlays, browser geolocation handling, and Google Routes calculation across Driving, Two-Wheeler, Walking, and Transit modes.

### Destination Intelligence & Safety
- **Structured Risk Assessment** ([`/destinations/:slug`](src/pages/DestinationDetailsPage.tsx)): Low / Medium / High risk badges driven by terrain difficulty, water depth, wildlife presence, mobile connectivity, road conditions, seasonal restrictions, historical incidents, emergency guidance (`112` National / `108` Medical), and community safety observation reporting.
- **Live Nearby Essential Support**: Live Google Places Nearby Search prioritizing hospitals, pharmacies, petrol stations, restaurants, and lodging, alongside verified fallback facility cards.
- **Live Weather Integration**: Open-Meteo current conditions and multi-day rainfall/temperature forecasts paired with seasonal recommendations.
- **Verified Reviews & Community Stories**: Star ratings, rating histograms, helpful vote toggles, abuse reporting, story likes, comments, and photo uploads via Multer.

### Trip Planning, Road Trips & Offline Access
- **Trip Studio & Weekend Escape Finder** ([`/planner`](src/pages/TripPlannerPage.tsx), [`/weekend-escapes`](src/pages/TripPlannerPage.tsx)): Custom multi-day itineraries filtered by radius, travel mode, travel style, and safety tolerance (`low_only`, `low_medium`, `any`), paired with an **Editable Budget Calculator (INR)** and **Travel Readiness Checklist**.
- **Multi-Stop Road Trip Mode** ([`/road-trip`](src/pages/RoadTripPage.tsx)): Add verified destinations or live Google Places waypoints, reorder stops, optimize waypoint sequence with Google Routes (`optimizeWaypoints`), inspect nearby fuel/hospitals/restaurants, and open the complete multi-stop route in Google Maps.
- **Shareable Read-Only Trip Links** ([`/trips/shared/:shareToken`](src/pages/SharedTripPage.tsx)): Public read-only itineraries stripping personal account identifiers (`userId`, `email`).
- **Offline Trip Snapshots & Custom Collections**: Store saved itineraries in browser `localStorage` with sync timestamps ([`MyTripPlansPage`](src/pages/user/UserSubPages.tsx)) and organize favorites into default or user-created collections ([`SavedPlacesPage`](src/pages/user/SavedPlacesPage.tsx)).

### Explorer & Admin 2.0 Portals
- **Explorer Workspace**: Dashboard KPIs, custom saved collections, reviews management, destination submission form (pending verification workflow), notification inbox, profile editor, and password/account controls.
- **Admin Dashboard 2.0** (Role-protected):
  - Live KPIs, India state/district distribution, category distribution, and Google Maps API latency/error telemetry (`api_usage_logs`).
  - **Submission Verification Queue**: Inspect coordinates, safety fields, and media, and transition submissions through `pending`, `under_review`, `changes_requested`, `approved`, or `rejected`.
  - **Google Places Duplicate & Place ID Inspector**: Search live Google Places to identify nearby duplicates and link `google_place_id` references cleanly.
  - **Safety Observation & Review Moderation**: Review and resolve explorer-submitted hazard/road closure reports alongside flagged reviews.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons, Three.js |
| **Maps & Geo** | `@googlemaps/js-api-loader` (`^2.1.3`), `@googlemaps/markerclusterer`, `@types/google.maps`, Browser Geolocation |
| **Backend** | Node.js (`>=22.5` for `node:sqlite`), Express 4.21, Zod validation, Multer (`^2.5.0`) image uploads |
| **Database & Auth** | SQLite (`node:sqlite` WAL mode), `scrypt` per-user salted password hashing, HMAC-SHA256 HTTP-only session cookies |
| **External APIs** | Google Maps JS API, Places API (New), Routes API v2, Open-Meteo Weather API, optional Google Gemini / OpenAI |

---

## Project Structure

```text
Hot-Spot/
├── .env.example                 # Template environment variables (placeholders only)
├── index.html                   # SPA HTML entry + typography + favicon
├── package.json                 # Dev, build, typecheck, start, and seed scripts
├── tsconfig.json                # Client & shared strict TypeScript config
├── tsconfig.server.json         # Server build TypeScript config (dist-server/)
├── vite.config.ts               # Vite bundler + /api & /uploads dev proxy -> :4000
├── assets/                      # Original HotSpot logos (logo.png, logo-wobg.PNG)
├── public/
│   ├── brand/                   # Optimized navbar & emblem logo PNGs
│   ├── images/                  # 31 attributed Wikimedia Commons photographs
│   └── favicon.png
├── shared/
│   └── types.ts                 # Shared DTOs & domain contracts across client & server
├── server/
│   ├── env-bootstrap.ts         # Loads .env safely before dependent modules execute
│   ├── env.ts                   # Environment parser
│   ├── auth.ts                  # scrypt password hashing, HMAC session cookies & RBAC middleware
│   ├── db.ts                    # node:sqlite schema, non-destructive migrations, mappers & geo math
│   ├── googleMaps.ts            # Google Places API (New), Place Photos proxy, Routes API v2 & telemetry
│   ├── services.ts              # Capabilities discovery, Open-Meteo weather & trip planner generator
│   ├── wikimediaCredits.json    # Author, license, and sourceUrl metadata for bundled photography
│   ├── seed.ts                  # Idempotent CLI & startup seeder (17 categories, 32 India destinations)
│   └── index.ts                 # Express REST API server + production dist/ static server
└── src/
    ├── components/
    │   ├── cards/               # CategoryCard, DestinationCard, StoryCard
    │   ├── layout/              # Navbar, Footer, ProtectedRoute
    │   ├── map/                 # GoogleHotSpotMap, GooglePlacesSearch
    │   ├── three/               # InteractiveCompass3D, TerrainHorizon3D
    │   └── ui/                  # BrandLogo, DestinationImage, SourceBadge, RiskBadge, CommonUI
    ├── context/                 # AuthContext, LocationContext, ToastContext
    ├── lib/api.ts               # Typed API client wrapper
    └── pages/
        ├── HomePage.tsx
        ├── ExplorePage.tsx
        ├── MapExplorerPage.tsx  # Interactive Map & Hidden Spot Radar
        ├── DestinationDetailsPage.tsx
        ├── DistrictsPage.tsx
        ├── CategoriesPage.tsx
        ├── TripPlannerPage.tsx  # Trip Studio, Budget Calculator, Checklist, Weekend Escapes
        ├── RoadTripPage.tsx     # Multi-Stop Road Trip Builder
        ├── SharedTripPage.tsx   # Public Read-Only Share View
        ├── CommunityPage.tsx & StoryDetailsPage.tsx
        ├── AuthPages.tsx & InfoPages.tsx
        ├── user/                # UserDashboard, SavedPlaces, Contributions, Profile, Trips, Settings
        └── admin/               # AdminDashboard, Destinations, Submissions, Users, Reviews, Analytics
```

---

## Quick Start

### Prerequisites
- **Node.js `>= 22.5`** (required for built-in `node:sqlite`; verified on Node v24.15.0)
- **npm**

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with your restricted keys (optional for basic offline exploration; required for live Google Maps, Places, Routes, and Gemini AI features):

| Variable | Surface | Description |
|---|---|---|
| `PORT` | Server | HTTP API & production SPA port (defaults to `4000`) |
| `HOTSPOT_SESSION_SECRET` | Server | Signing key for session cookies (auto-generated into `data/.session-secret` in local dev if omitted) |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | Frontend (Vite) | HTTP-referrer restricted browser key for Maps JavaScript API |
| `GOOGLE_MAPS_SERVER_KEY` | Server Only | Private server key for Places API (New), Place Photos proxy, and Routes API v2 |
| `GEMINI_API_KEY` | Server Only | Optional Google Gemini API key for live AI Trip Planner generation |
| `OPENAI_API_KEY` | Server Only | Optional OpenAI API key fallback if `GEMINI_API_KEY` is not set |

> **Security Note:** Never commit `.env` or embed server keys inside `VITE_*` variables. Configure HTTP referrer restrictions on `VITE_GOOGLE_MAPS_BROWSER_KEY` and API/IP restrictions on `GOOGLE_MAPS_SERVER_KEY` in Google Cloud Console.

### 3. Initialize & Seed the Database

```bash
npm run seed
```

Creates `data/hotspot.db` in WAL mode with **17 categories**, **32 destinations** (30 verified across 6 Indian states + 2 pending verification), sample reviews, travel stories, saved places, and notifications.

### 4. Run in Development Mode

```bash
npm run dev
```

- Frontend (Vite): `http://localhost:5173` (proxies `/api` and `/uploads` to `:4000`)
- Backend API (Express): `http://localhost:4000`

### 5. Build & Run in Production Mode

```bash
npm run typecheck
npm run build
npm start
```

Serves both the REST API and the compiled `dist/` SPA from `http://localhost:4000`.

---

## Seeded Demo Accounts

For local exploration and administrative workflow testing (see [`server/seed.ts`](server/seed.ts)):

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@hotspot.travel` | `Admin@123` |
| **Explorer** | `arjun@hotspot.travel` | `Explorer@123` |
| **Explorer** | `kavya@hotspot.travel` | `Kavya@123` |
| **Explorer** | `rohan@hotspot.travel` | `Rohan@123` |

---

## Available Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Run Express API watcher (`:4000`) and Vite dev server (`:5173`) concurrently |
| `npm run dev:server` | Run only the backend server with `tsx watch` |
| `npm run dev:client` | Run only the Vite React frontend |
| `npm run seed` | Initialize SQLite schema and upsert the HotSpot 2.0 seed catalog |
| `npm run typecheck` | Run strict TypeScript checking across client/shared (`tsconfig.json`) and server (`tsconfig.server.json`) |
| `npm run build` | Compile Vite frontend (`dist/`) and server TypeScript (`dist-server/`) |
| `npm start` | Start the compiled production server (`node dist-server/server/index.js`) |

---

## REST API Surface (`server/index.ts`)

- **System & Uploads**: `GET /api/health`, `GET /api/config/capabilities`, `POST /api/uploads`, `POST /api/contact`
- **Auth & Account**: `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `PATCH /api/profile`, `DELETE /api/account`
- **Google Maps Platform Proxies**: `GET /api/places/autocomplete`, `POST /api/places/text-search`, `POST /api/places/nearby`, `GET /api/places/photo`, `GET /api/places/:placeId`, `POST /api/routes/compute`
- **Discovery, Weather & Safety**: `GET /api/categories`, `GET /api/districts`, `GET /api/destinations`, `GET /api/destinations/:slug`, `GET /api/destinations/:slug/weather`, `GET /api/destinations/:slug/route`, `GET /api/destinations/:slug/facilities-live`, `POST /api/destinations/:slug/safety-report`, `POST /api/destinations/submit`
- **Community, Saved & Reviews**: `GET/POST/PATCH/DELETE` under `/api/saved`, `/api/reviews`, `/api/destinations/:slug/reviews`, and `/api/stories`
- **Trips & Planner**: `POST /api/planner/generate`, `GET/POST/PATCH/DELETE` under `/api/trips`, public read-only `GET /api/trips/shared/:shareToken`, `GET /api/user/dashboard`, `/api/notifications`
- **Admin 2.0 (`requireAdmin`)**: `/api/admin/overview`, `/api/admin/destinations`, `POST /api/admin/places-inspect`, `/api/admin/submissions`, `POST /api/admin/submissions/:id/verify`, `/api/admin/users`, `/api/admin/reviews`, `/api/admin/safety-reports`, `/api/admin/categories`

---

## Frontend Routes (`src/App.tsx`)

- **Public Discovery**: `/`, `/explore`, `/map`, `/radar`, `/destinations/:slug`, `/districts`, `/categories`, `/categories/:slug`, `/planner`, `/trip-planner`, `/weekend-escapes`, `/road-trip`, `/trips/shared/:shareToken`, `/community`, `/community/:slug`, `/about`, `/contact`, `/help`, `/privacy`, `/terms`, `/login`, `/register`, `/forgot-password`
- **Protected Explorer Routes**: `/dashboard`, `/profile`, `/saved`, `/my-reviews`, `/contributions`, `/suggest-spot`, `/my-trips`, `/notifications`, `/settings`
- **Protected Admin Routes**: `/admin`, `/admin/destinations`, `/admin/submissions`, `/admin/users`, `/admin/reviews`, `/admin/categories`, `/admin/analytics`

---

## Media Attribution & License

- All bundled sample photographs in [`public/images/`](public/images) are sourced from **Wikimedia Commons** and documented with photographer credit, license, and source URLs in [`server/wikimediaCredits.json`](server/wikimediaCredits.json).
- This codebase is licensed under the **MIT License** — see [`LICENSE`](LICENSE).
