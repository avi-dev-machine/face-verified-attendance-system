# AttendanceFlow — Employee Attendance & Biometric Face-ID Management System

**Organization:** Inner Eye Consultancy Services LLP  
**Stack:** FastAPI (Python 3.14) · MongoDB Atlas (`pymongo` AsyncMongoClient) · React 18 (Vite) · Tailwind CSS · Framer Motion · Phosphor Icons · Recharts · `@vladmandic/face-api` (TensorFlow.js FaceNet)

---

## Table of Contents

1. [System Overview & Core Capabilities](#1-system-overview--core-capabilities)
2. [System Architecture Diagrams (Mermaid.js)](#2-system-architecture-diagrams-mermaidjs)
3. [Complete Repository Directory Structure](#3-complete-repository-directory-structure)
4. [Technology Stack & Libraries Used](#4-technology-stack--libraries-used)
5. [External Services & Infrastructure](#5-external-services--infrastructure)
6. [Database Architecture & Configuration (MongoDB Atlas)](#6-database-architecture--configuration-mongodb-atlas)
7. [Biometric Face-ID System & Image Storage Architecture](#7-biometric-face-id-system--image-storage-architecture)
8. [Core Business Logic & Mathematical Rules](#8-core-business-logic--mathematical-rules)
9. [Backend Architecture (FastAPI) — File-by-File Breakdown](#9-backend-architecture-fastapi--file-by-file-breakdown)
10. [Complete REST API Reference (`/api/v1`)](#10-complete-rest-api-reference-apiv1)
11. [Frontend Architecture (React + Vite) — File-by-File Breakdown](#11-frontend-architecture-react--vite--file-by-file-breakdown)
12. [UI/UX Design System & Animation Choreography](#12-uiux-design-system--animation-choreography)
13. [Security Architecture & Role-Based Access Control (RBAC)](#13-security-architecture--role-based-access-control-rbac)
14. [Database Seeding & Test Credentials (`test_cred.txt`)](#14-database-seeding--test-credentials-test_credtxt)
15. [Testing & End-to-End Verification Suite](#15-testing--end-to-end-verification-suite)
16. [Step-by-Step Setup, Configuration & Running Locally](#16-step-by-step-setup-configuration--running-locally)
17. [Troubleshooting Guide](#17-troubleshooting-guide)

---

## 1. System Overview & Core Capabilities

**AttendanceFlow** is a full-stack workforce attendance, shift management, biometric verification, and leave-accounting platform built for **24/7 Night Shift (`21:00–06:00`) and Morning Shift (`09:00–18:00`) operations**.

### End-to-End Feature Set
- **Public Editorial Landing Page (`/`):** Architectural monochrome landing page outlining shift windows, leave policy thresholds, biometric verification, and role-isolated portals — with **zero public links or hints to the HR Admin console**.
- **Role-Separated Authentication Portals:**
  - **Employee Portal (`/login`, `/register` → `/dashboard`):** Strictly for employees (`role: "employee"`). HR accounts attempting to sign in here are rejected and redirected to use the admin route.
  - **Hidden HR Admin Portal (`/admin` → `/admin/dashboard`):** Unlinked administrative console strictly gated to `role: "hr"`. Non-HR accounts are denied access at both UI and API layers.
- **Biometric Face-ID Enrollment & Live Camera Verification:**
  - Employees must first enroll their Face ID by uploading a front-facing photo or capturing a snapshot via webcam.
  - Client-side neural models extract a **128-dimensional FaceNet embedding vector** and a compressed JPEG avatar, stored in MongoDB Atlas.
  - On daily check-in, a live webcam scanner extracts a fresh 128-d embedding and transmits it to FastAPI, which performs **server-side Euclidean distance matching** (`distance <= 0.55`) before permitting check-in.
- **Automated Shift Accounting & Leave Deduction Engine:**
  - Server-authoritative UTC timestamps with a unique compound MongoDB index `{ user: 1, date: 1 }` preventing duplicate daily check-ins.
  - Automatic late detection (shift start + 15-minute grace period), working hours computation on check-out, final status determination (`Present`, `Late`, `Half-Day`, `Absent`), automatic leave balance clamping/deduction, and immutable `leave_transactions` audit entries.
- **Employee Dashboard (`/dashboard`):**
  - Live 1-second server-aligned clock, real-time elapsed shift timer, 8-hour shift target progress bar, Face-ID enrollment prompt & status badge, live Check-In / Check-Out terminal, auditable Leave Ledger, and monthly/status-filterable Attendance History table with Face-Verified indicators.
- **HR Admin Command & Analytics Dashboard (`/admin/dashboard`):**
  - Daily workforce KPIs (Total Workforce, Checked In Today, Face-ID Enrolled, Avg Shift Duration).
  - **4 Interactive Recharts Visualizations:**
    1. 7-Day Attendance Distribution (`BarChart`: Present, Late, Half-Day, Absent)
    2. Shift Allocation Donut (`PieChart`: Night vs. Morning roster split)
    3. Department Roster & Mean Hours (`BarChart` across all 7 departments)
    4. Daily Avg Hours Curve + 14-Day Compliance Mix (`AreaChart` + `PieChart`)
  - **Attendance Logs Tab:** Filterable by search query, department, shift (`Night`/`Morning`), date (`YYYY-MM-DD`), and status, with an **Override Attendance Modal** that automatically reconciles the employee's `leaveBalance` and writes an audit entry to `leave_transactions`.
  - **Employees Directory Tab:** Filterable by search query, department, shift (`Night`/`Morning`), and **Today's Check-In Status (`Checked In` / `Not Checked In`)**, with an **Adjust Leave Balance Modal** for manual credits/deductions.

---

## 2. System Architecture Diagrams (Mermaid.js)

### 2.1 High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["React + Vite Frontend (Port 5173)"]
        LP["Landing Page (/)"]
        EL["Employee Portal (/login, /register, /dashboard)"]
        AL["Hidden HR Admin Portal (/admin, /admin/dashboard)"]
        FA["face-api.js Engine + Local Models (/public/models)"]
        AX["Axios Client (JWT Bearer Interceptor)"]

        LP --> EL
        EL --> FA
        EL --> AX
        AL --> AX
    end

    subgraph Server["FastAPI Backend (Port 5000)"]
        MW["CORS + Security Headers Middleware"]
        AUTH["JWT Auth & RBAC Dependencies (get_current_user / require_roles)"]
        R1["Auth Router (/api/v1/auth)"]
        R2["Attendance Router (/api/v1/attendance)"]
        R3["HR Admin Router (/api/v1/hr)"]
        BIZ["Attendance Rules Engine (attendance_rules.py)"]
        BIO["Face-ID Euclidean Matcher (face_recognition.py)"]

        MW --> AUTH
        AUTH --> R1
        AUTH --> R2
        AUTH --> R3
        R2 --> BIZ
        R2 --> BIO
        R3 --> BIZ
    end

    subgraph DB["MongoDB Atlas (cluster0.wylapcq.mongodb.net / attendance_db)"]
        U[("users\n(email unique, employeeCode unique,\n128-d faceDescriptor, avatar)")]
        A[("attendances\n(user+date unique, checkIn/Out,\nhours, status, faceVerified)")]
        L[("leave_transactions\n(user+createdAt index,\naudit credits & deductions)")]
    end

    AX -->|"HTTPS/HTTP JSON + Bearer JWT"| MW
    R1 -->|"AsyncMongoClient + certifi TLS"| U
    R1 --> L
    R2 --> U
    R2 --> A
    R2 --> L
    R3 --> U
    R3 --> A
    R3 --> L
```

### 2.2 Biometric Face-ID Enrollment & Live Check-In Sequence

```mermaid
sequenceDiagram
    actor Emp as Employee
    participant UI as React + face-api.js (Browser)
    participant API as FastAPI Backend
    participant DB as MongoDB Atlas

    rect rgb(24, 24, 28)
        Note over Emp,DB: Phase 1 — One-Time Face-ID Enrollment
        Emp->>UI: Upload Photo or Snap via Webcam
        UI->>UI: Load local neural models (/models)
        UI->>UI: Detect single face + extract 128-d vector
        UI->>UI: Compress avatar via Canvas (256x256 JPEG)
        UI->>API: POST /api/v1/auth/enroll-face (Bearer JWT + 128-d vector + avatar)
        API->>API: Validate 128 finite floats
        API->>DB: Update user (faceDescriptor, profilePhoto, faceEnrolled=true)
        DB-->>API: OK
        API-->>UI: 200 OK (Updated User Profile)
    end

    rect rgb(20, 26, 24)
        Note over Emp,DB: Phase 2 — Live Camera Check-In Verification
        Emp->>UI: Click "Check in with Face ID"
        UI->>UI: Open getUserMedia Webcam + Scan Reticle
        UI->>UI: Extract live 128-d face embedding from video frame
        UI->>API: POST /api/v1/attendance/check-in (Bearer JWT + live 128-d vector + notes)
        API->>DB: Fetch enrolled faceDescriptor & check duplicate today record
        API->>API: Compute Euclidean Distance d(enrolled, live)
        alt d <= 0.55 (Match Verified)
            API->>API: Evaluate shiftStart + 15m grace (Present or Late)
            API->>DB: Insert attendance (faceVerified=true, confidence, UTC timestamp)
            API-->>UI: 201 Created (Verified + Confidence %)
            UI-->>Emp: Green Verified Overlay + Live Shift Timer Starts
        else d > 0.55 (Face Mismatch)
            API-->>UI: 403 Forbidden (Match score too low)
            UI-->>Emp: Shake Alert + Retry Prompt
        end
    end
```

### 2.3 Database Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ ATTENDANCES : "logs daily shifts"
    USERS ||--o{ LEAVE_TRANSACTIONS : "owns leave audit ledger"
    ATTENDANCES ||--o{ LEAVE_TRANSACTIONS : "triggers deductions or overrides"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash"
        string role "employee | hr"
        string employeeCode UK "EMP-1001..1050 | HR-0001"
        string department
        float leaveBalance "default 20.0, clamped >= 0"
        string shiftStart "21:00 | 09:00"
        string shiftEnd "06:00 | 18:00"
        string shiftType "Night | Morning"
        bool faceEnrolled
        float_array faceDescriptor "128 floats"
        string profilePhoto "Base64 JPEG <= 256px"
        datetime createdAt
    }

    ATTENDANCES {
        ObjectId _id PK
        ObjectId user FK "unique with date"
        string date "YYYY-MM-DD"
        datetime checkInTime "UTC"
        datetime checkOutTime "UTC | null"
        float workingHours
        string status "Present | Late | Half-Day | Absent | On Leave"
        float leaveDeducted "0 | 0.5 | 1.0"
        bool faceVerified
        float faceMatchDistance
        float faceConfidence
        string notes
    }

    LEAVE_TRANSACTIONS {
        ObjectId _id PK
        ObjectId user FK
        ObjectId attendance FK "nullable"
        string date "YYYY-MM-DD"
        float days "negative deduct | positive credit"
        string reason
        datetime createdAt
    }
```

### 2.4 Attendance Evaluation & Leave Reconciliation Logic

```mermaid
flowchart LR
    CI["Check-In (UTC)"] --> G{"Local Time > shiftStart + 15m?"}
    G -->|Yes| L1["Initial Status: Late"]
    G -->|No| P1["Initial Status: Present"]

    L1 --> CO["Check-Out (UTC)"]
    P1 --> CO

    CO --> CALC["workingHours = round((out - in) / 3600, 2)"]
    CALC --> R1{"workingHours >= 8.0?"}

    R1 -->|Yes| FULL["Status: Present or Late\nleaveDeducted = 0.0"]
    R1 -->|No| R2{"workingHours >= 4.0?"}

    R2 -->|Yes| HALF["Status: Half-Day\nleaveDeducted = 0.5"]
    R2 -->|No| ABS["Status: Absent\nleaveDeducted = 1.0"]

    HALF --> DED["Clamp User.leaveBalance >= 0\nInsert LeaveTransaction (-days)"]
    ABS --> DED

    HR["HR Override (PATCH /hr/attendance/:id)"] --> REC["delta = newDeducted - oldDeducted\nApply -delta to User.leaveBalance\nLog Reconciling LeaveTransaction"]
```

---

## 3. Complete Repository Directory Structure

```text
santunu/
├── README.md                                           # This complete technical documentation
├── test_cred.txt                                       # Auto-generated credentials for 1 HR + 50 unique Employees
├── env.txt                                             # Original MongoDB credentials reference
├── mern-employee-attendance-management-system-implementation-plan.md
│
├── server/                                             # FastAPI Python Backend
│   ├── .venv/                                          # Isolated Python 3.14 virtual environment
│   ├── .env                                            # Active backend environment configuration (MongoDB Atlas + JWT)
│   ├── .env.example                                    # Template environment configuration
│   ├── requirements.txt                                # Python package dependencies
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                                     # FastAPI app, lifespan hook, CORS, security headers, router registration
│   │   ├── config.py                                   # Loads server/.env into Settings singleton
│   │   ├── database.py                                 # AsyncMongoClient connection, TLS CA (certifi), and index creation
│   │   ├── schemas.py                                  # Pydantic v2 request schemas + MongoDB document serializers
│   │   ├── security.py                                 # bcrypt hashing, PyJWT encode/decode, get_current_user & require_roles
│   │   ├── seed.py                                     # Clean DB wipe + 1 HR + 50 Employees (40 Night, 10 Morning) + test_cred.txt generator
│   │   ├── routers/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py                                 # /api/v1/auth (register, login, me, enroll-face)
│   │   │   ├── attendance.py                           # /api/v1/attendance (check-in with Face-ID, check-out, today, history)
│   │   │   └── hr.py                                   # /api/v1/hr (dashboard-stats, employees, attendance, override, leave-adjust)
│   │   └── utils/
│   │       ├── __init__.py
│   │       ├── attendance_rules.py                     # Pure shift/grace/hours/deduction/clamping functions
│   │       └── face_recognition.py                     # Pure 128-d descriptor validation & Euclidean distance verification
│   └── tests/
│       ├── test_attendance_rules.py                    # 9 pytest unit tests (shift rules, hours, clamping, Face-ID matching)
│       └── verify_e2e.py                               # 12 live end-to-end API tests against MongoDB Atlas
│
└── client/                                             # React + Vite Frontend
    ├── .env                                            # Active frontend API URL (VITE_API_URL=http://localhost:5000/api/v1)
    ├── .env.example                                    # Frontend environment template
    ├── index.html                                      # HTML shell loading Instrument Sans & JetBrains Mono fonts
    ├── package.json                                    # Node.js frontend dependencies & Vite scripts
    ├── tailwind.config.js                              # Tailwind CSS config (Instrument Sans + JetBrains Mono)
    ├── postcss.config.js                               # PostCSS + Autoprefixer config
    ├── vite.config.js                                  # Vite dev/build config (port 5173)
    ├── public/
    │   └── models/                                     # Locally hosted neural face-recognition weights (~6.7 MB total)
    │       ├── tiny_face_detector_model-weights_manifest.json
    │       ├── tiny_face_detector_model.bin            # 193 KB — Fast face bounding box detector
    │       ├── face_landmark_68_tiny_model-weights_manifest.json
    │       ├── face_landmark_68_tiny_model.bin         # 77 KB — 68-point facial landmark alignment
    │       ├── face_recognition_model-weights_manifest.json
    │       └── face_recognition_model.bin              # 6.44 MB — 128-d ResNet/FaceNet descriptor extractor
    └── src/
        ├── main.jsx                                    # React 18 root mount
        ├── App.jsx                                     # React Router v6 route definitions (including hidden /admin)
        ├── index.css                                   # Pure monochrome dark Neo-Bento CSS utility classes & animations
        ├── api/
        │   └── axiosClient.js                          # Axios instance with JWT Bearer request interceptor & 401 handler
        ├── context/
        │   └── AuthContext.jsx                         # Global auth state, token persistence, /auth/me hydration
        ├── utils/
        │   └── faceId.js                               # face-api model loader, image/video 128-d extraction, canvas avatar compression
        ├── components/
        │   ├── ProtectedRoute.jsx                      # Role-based route guard with custom redirectTo (/login vs /admin)
        │   ├── Navbar.jsx                              # Monochrome header with role pill, user code, sign-out
        │   ├── StatCard.jsx                            # Neomorphic monochrome KPI tile with Phosphor icon
        │   ├── StatusBadge.jsx                         # Semantic status pill (Green Present, Red Absent, Silver/Grey others)
        │   ├── FaceEnrollModal.jsx                     # Photo upload + Webcam snapshot Face-ID enrollment modal
        │   └── FaceCheckInModal.jsx                    # Live webcam reticle scanner + laser sweep + Face-ID verification modal
        └── pages/
            ├── LandingPage.jsx                         # Editorial monochrome landing page (zero admin links)
            ├── Login.jsx                               # Strictly Employee login page (/login)
            ├── AdminLogin.jsx                          # Hidden HR Admin login page (/admin)
            ├── Register.jsx                            # Employee self-registration page (/register)
            ├── EmployeeDashboard.jsx                   # Employee live terminal, Face-ID flow, leave ledger & history
            └── HRDashboard.jsx                         # HR analytics (4 Recharts graphs), filters, override & leave adjustment modals
```

---

## 4. Technology Stack & Libraries Used

### Backend (`server/requirements.txt`)
| Package | Version | Purpose |
| :--- | :--- | :--- |
| `fastapi` | `>=0.115.0` | High-performance async Python web framework with automatic OpenAPI/Swagger (`/docs`) |
| `uvicorn[standard]` | `>=0.32.0` | ASGI server with `watchfiles` hot-reload and `httptools` |
| `pymongo` | `>=4.10.0` | Official MongoDB driver using native `AsyncMongoClient` (Python 3.14 compatible, replaces legacy `motor`) |
| `dnspython` | `>=2.7.0` | Required for resolving `mongodb+srv://` DNS SRV records for MongoDB Atlas |
| `certifi` | `>=2024.8.30` | Provides Mozilla root CA bundle (`tlsCAFile=certifi.where()`) for reliable TLS handshakes on Windows |
| `pydantic[email]` | `>=2.10.0` | Strict request payload validation, regex patterns, numeric bounds, and `EmailStr` validation |
| `python-dotenv` | `>=1.0.1` | Loads environment variables from `server/.env` |
| `bcrypt` | `>=4.2.0` | Direct C-accelerated password hashing (10 salt rounds; avoids `passlib` Python 3.14 incompatibilities) |
| `PyJWT` | `>=2.10.0` | HS256 JWT token signing, expiration, and verification |
| `pytest` | `>=8.3.0` | Unit testing framework for business rules and Face-ID matching |
| `httpx` | `>=0.28.0` | Async HTTP client with `ASGITransport` for end-to-end API verification |

### Frontend (`client/package.json`)
| Package | Version | Purpose |
| :--- | :--- | :--- |
| `react` / `react-dom` | `^18.3.1` | Component-based UI library |
| `vite` / `@vitejs/plugin-react` | `^6.0.7` | Fast ES-module dev server and production bundler |
| `react-router-dom` | `^6.28.1` | Client-side routing and role-protected routes |
| `axios` | `^1.7.9` | HTTP client with request/response interceptors for JWT auth |
| `tailwindcss` / `postcss` / `autoprefixer` | `^3.4.17` | Utility-first CSS framework powering the monochrome Neo-Bento system |
| `framer-motion` | latest | Physics-based spring animations, staggered reveals, `AnimatePresence` modals, and `layoutId` tab transitions |
| `@phosphor-icons/react` | latest | Crisp architectural icon library (`light`, `regular`, `bold`, `fill` weights) |
| `recharts` | `^2.15.0` | Composable SVG charts (`BarChart`, `PieChart`, `AreaChart`, `ResponsiveContainer`) |
| `@vladmandic/face-api` | latest | TensorFlow.js browser neural networks for face detection, 68-point landmarks, and 128-d FaceNet embeddings |

### Typography (Google Fonts in `client/index.html`)
- **`Instrument Sans`** (`400`, `500`, `600`, `700`) — Display headings & UI prose with tight negative tracking (`-0.04em`).
- **`JetBrains Mono`** (`400`, `500`, `600`) — Clocks, elapsed timers, employee codes, working hours, dates, and chart axes (`tabular-nums`).

---

## 5. External Services & Infrastructure

| Service | Required? | Purpose & Configuration |
| :--- | :--- | :--- |
| **MongoDB Atlas** | **Yes (Active)** | Cloud-hosted MongoDB cluster (`cluster0.wylapcq.mongodb.net`), database `attendance_db`. Configured in `server/.env` via `MONGO_URI`. |
| **Google Fonts CDN** | Optional (UI Fonts) | Serves `Instrument Sans` and `JetBrains Mono` in `client/index.html` (gracefully falls back to system fonts if offline). |
| **Face-ID Neural Models** | **No external API** | All 6 model weight files (`~6.7 MB`) are hosted **locally** in `client/public/models/` and served directly from Vite (`/models/...`) with zero external API keys or rate limits. |
| **Auth / Email / Cloud Storage** | **None required** | Authentication is self-hosted (JWT + bcrypt), and compressed Face-ID avatars + 128-d embeddings are stored directly in MongoDB Atlas (no S3/Cloudinary required). |

---

## 6. Database Architecture & Configuration (MongoDB Atlas)

### Connection Configuration (`server/app/database.py`)
- **URI:** `mongodb+srv://<db_username>:<db_password>@cluster0.wylapcq.mongodb.net/attendance_db?retryWrites=true&w=majority`
- **Database Name:** `attendance_db`
- **Driver:** `pymongo.AsyncMongoClient` initialized inside FastAPI's `lifespan` context manager (`connect_to_mongo()` on startup, `close_mongo_connection()` on shutdown).
- **TLS Reliability:** Automatically injects `tlsCAFile=certifi.where()` for `mongodb+srv://` connections to prevent Windows certificate store errors, with `serverSelectionTimeoutMS=10000` and an immediate `admin.command("ping")` health verification.

### Collections & Indexes

#### 1. `users` Collection
Stores employees and HR administrators, shift schedules, leave balance, and biometric Face-ID data.

| Field | Type | Description |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Unique MongoDB identifier |
| `name` | `String` | Full name (trimmed) |
| `email` | `String` | Lowercase login identifier (**Unique Index**) |
| `password` | `String` | Bcrypt hash (10 salt rounds; **never returned in API responses**) |
| `role` | `String` | `"employee"` or `"hr"` |
| `employeeCode` | `String` | Sequential ID e.g. `HR-0001`, `EMP-1001`..`EMP-1050` (**Unique Index**) |
| `department` | `String` | `Engineering`, `Operations`, `Product`, `Design`, `Finance`, `Security`, `Support`, `Human Resources` |
| `leaveBalance` | `Float` | Remaining annual paid leaves (starts at `20.0`, clamped at `>= 0.0`) |
| `shiftStart` | `String` | Expected shift start in `HH:MM` (`"21:00"` for Night, `"09:00"` for Morning) |
| `shiftEnd` | `String` | Expected shift end in `HH:MM` (`"06:00"` for Night, `"18:00"` for Morning) |
| `shiftType` | `String` | `"Night"` or `"Morning"` |
| `faceEnrolled` | `Boolean` | `true` once a 128-d face vector is enrolled, `false` initially |
| `faceDescriptor` | `Array<Float>` | 128-element FaceNet embedding vector (**excluded from general projections**) |
| `faceEnrolledAt` | `Date` | UTC timestamp of enrollment/update |
| `profilePhoto` | `String \| null` | Compressed JPEG Data URL (`max 256×256px`, quality `0.8`) |
| `createdAt` / `updatedAt` | `Date` | UTC audit timestamps |

**Indexes:**
- `{ email: 1 }` (`unique: true`)
- `{ employeeCode: 1 }` (`unique: true`)

#### 2. `attendances` Collection
Stores daily shift check-ins, check-outs, computed hours, statuses, leave deductions, and biometric verification metadata.

| Field | Type | Description |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Unique record ID |
| `user` | `ObjectId` | Reference to `users._id` |
| `date` | `String` | Normalized local server date `"YYYY-MM-DD"` |
| `checkInTime` | `Date` | Server UTC timestamp of check-in |
| `checkOutTime` | `Date \| null` | Server UTC timestamp of check-out (`null` while shift is active) |
| `workingHours` | `Float` | Net hours worked rounded to 2 decimals (e.g., `8.25`) |
| `status` | `String` | `"Present"`, `"Late"`, `"Half-Day"`, `"Absent"`, or `"On Leave"` |
| `leaveDeducted` | `Float` | `0.0`, `0.5`, or `1.0` |
| `faceVerified` | `Boolean` | `true` when verified via live Face-ID scan |
| `faceMatchDistance` | `Float` | Server-computed Euclidean distance (`<= 0.55` for match) |
| `faceConfidence` | `Float` | Match confidence percentage (`0–100`) |
| `notes` | `String` | Optional employee or HR override note |
| `createdAt` / `updatedAt` | `Date` | UTC audit timestamps |

**Indexes:**
- `{ user: 1, date: 1 }` (`unique: true`) — **Database-level guarantee against duplicate daily check-ins.**
- `{ date: -1 }` — Accelerates HR daily dashboard queries and 7-day/14-day trend aggregations.

#### 3. `leave_transactions` Collection
Immutable audit ledger tracking every automatic attendance deduction, HR override reconciliation, and manual leave credit/deduction.

| Field | Type | Description |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Unique transaction ID |
| `user` | `ObjectId` | Reference to `users._id` |
| `attendance` | `ObjectId \| null` | Linked `attendances._id` (if triggered by check-out or HR attendance override) |
| `date` | `String` | `"YYYY-MM-DD"` |
| `days` | `Float` | Negative for deduction (`-0.5`, `-1.0`), positive for credit (`+1.0`, `+0.5`) |
| `reason` | `String` | Human-readable audit reason (e.g., `"Half-Day deduction (5.5 hrs worked)"`, `"HR override by Priya Sharma: status set to Present"`) |
| `createdAt` / `updatedAt` | `Date` | UTC audit timestamps |

**Indexes:**
- `{ user: 1, createdAt: -1 }` — Fast chronological Leave Ledger queries.

---

## 7. Biometric Face-ID System & Image Storage Architecture

### Why Client-Side Neural Extraction + Server-Side Matching?
Instead of relying on fragile native C++ builds (`dlib`/`cmake`) on Windows Python 3.14, the system uses a **hybrid privacy-first biometric pipeline**:

1. **Local Model Hosting (`client/public/models/`):**
   - Models are copied directly from `node_modules/@vladmandic/face-api/model/` into `client/public/models/` and served from `/models`:
     - `tiny_face_detector_model` (`193 KB`) — locates faces in real time (`inputSize: 416`, `scoreThreshold: 0.45`).
     - `face_landmark_68_tiny_model` (`77 KB`) — aligns facial geometry via 68 keypoints.
     - `face_recognition_model` (`6.44 MB`) — computes a **128-dimensional floating-point FaceNet embedding**.
   - Loaded once via a cached singleton promise in `client/src/utils/faceId.js` (`loadFaceModels()`).

2. **Step 1 — Face-ID Enrollment (`FaceEnrollModal.jsx` → `POST /api/v1/auth/enroll-face`):**
   - Employee uploads a photo (`<input type="file" accept="image/*" />`) **or** captures a live webcam frame (`navigator.mediaDevices.getUserMedia`).
   - `extractFaceDescriptorFromImage()` / `extractFaceDescriptorFromVideo()` validates that **exactly 1 face** is detected (rejects 0 faces or multiple faces).
   - **Image Compression & Storage (`compressImageToAvatar`):**
     - The image is drawn onto an offscreen HTML5 `<canvas>` scaled down to **max `256×256` pixels** and encoded as a compact JPEG Data URL (`canvas.toDataURL('image/jpeg', 0.8)`, typically `~8–18 KB`).
     - Both the **128-float `faceDescriptor`** and the **`profilePhoto` Base64 Data URL** are sent to `POST /api/v1/auth/enroll-face` and stored directly on the employee's document in MongoDB Atlas (`users` collection). No external object storage bucket (S3/GCS) is needed.

3. **Step 2 — Live Camera Check-In Verification (`FaceCheckInModal.jsx` → `POST /api/v1/attendance/check-in`):**
   - Clicking **"Check in with Face ID"** opens the live mirrored webcam modal with a reticle and animated laser sweep.
   - Clicking **"Scan & Check In"** extracts the live 128-d vector from the `<video>` element and sends `{ notes, faceDescriptor }` to FastAPI.
   - **Server-Side Verification (`server/app/utils/face_recognition.py`):**
     - Validates both stored and live vectors have length `128` with finite numeric values (`validate_descriptor`).
     - Computes **Euclidean Distance** on the server:
       $$d(\mathbf{a}, \mathbf{b}) = \sqrt{\sum_{i=1}^{128} (a_i - b_i)^2}$$
     - **Match Threshold:** `FACE_MATCH_THRESHOLD = 0.55`.
       - If `distance <= 0.55`: **Verified** (`201 Created`). Confidence is computed as `clamp((1.0 - distance) * 100, 0, 100)` and stored alongside `faceVerified: true` and `faceMatchDistance` on the attendance document.
       - If `distance > 0.55`: **Rejected** (`403 Forbidden`) with match score feedback so the user can adjust lighting and retry.
     - If the user has not enrolled a face yet: **Blocked** (`400 Bad Request`).

---

## 8. Core Business Logic & Mathematical Rules

All core attendance rules live in `server/app/utils/attendance_rules.py` as pure, deterministic, unit-tested functions:

1. **Late Threshold (`is_check_in_late`):**
   - `GRACE_PERIOD_MINUTES = 15`.
   - Compares local check-in time (in total minutes including fractional seconds) against `shiftStart + 15 minutes` (e.g., `09:15:00` for `09:00` morning shift, `21:15:00` for `21:00` night shift).
   - Checking in strictly after the grace cutoff sets initial status to `"Late"`; otherwise `"Present"`.
2. **Working Hours Calculation (`calculate_working_hours`):**
   - `diff_seconds = max(0.0, (checkOutTime - checkInTime).total_seconds())`
   - `workingHours = round(diff_seconds / 3600.0, 2)`
3. **Checkout Evaluation & Leave Deduction (`evaluate_checkout`):**
   - `workingHours >= 8.0` → Status = `"Present"` (or `"Late"` if checked in late), `leaveDeducted = 0.0`.
   - `4.0 <= workingHours < 8.0` → Status = `"Half-Day"`, `leaveDeducted = 0.5`.
   - `workingHours < 4.0` → Status = `"Absent"`, `leaveDeducted = 1.0`.
4. **Leave Balance Clamping & Reconciliation (`clamp_leave_balance`):**
   - New balance is `round(max(0.0, currentBalance + delta), 2)`.
   - Whenever `leaveDeducted > 0`, a negative `LeaveTransaction` (`days = -leaveDeducted`) is inserted.
   - When an HR Admin overrides an attendance record (`PATCH /api/v1/hr/attendance/{id}`), the backend computes `delta_deduction = new_deduction - old_deduction`, applies `-delta_deduction` to `User.leaveBalance`, and inserts a reconciling `LeaveTransaction` with the HR admin's name and new status.
5. **HR Dashboard Isolation:**
   - `/api/v1/hr/dashboard-stats` explicitly filters all queries to `role: "employee"` IDs so HR administrator accounts never skew employee headcount or attendance percentages.

---

## 9. Backend Architecture (FastAPI) — File-by-File Breakdown

- **`server/app/config.py`:** Loads `server/.env` via `python-dotenv` into `Settings` (`PORT`, `MONGO_URI`, `MONGO_DB_NAME`, `JWT_SECRET`, `JWT_ALGORITHM`, `JWT_EXPIRES_MINUTES`, `CLIENT_URL`).
- **`server/app/database.py`:** Manages the global `AsyncMongoClient` lifecycle, TLS CA certificate injection (`certifi`), connectivity ping, and automatic index creation on startup.
- **`server/app/schemas.py`:** Defines Pydantic v2 request models (`RegisterRequest`, `LoginRequest`, `EnrollFaceRequest`, `CheckInRequest`, `CheckOutRequest`, `HROverrideAttendanceRequest`, `LeaveAdjustRequest`) and clean JSON serializers (`serialize_user`, `serialize_attendance`, `serialize_leave_transaction`) that convert `ObjectId`s and `datetime`s to ISO strings and derive `shiftType`.
- **`server/app/security.py`:**
  - `hash_password()` / `verify_password()` using `bcrypt` (10 rounds).
  - `create_access_token()` generating HS256 JWTs with `sub`, `role`, `iat`, `exp` (7 days default).
  - `get_current_user()` FastAPI dependency extracting `Authorization: Bearer <token>`, verifying signature/expiry, and loading the user without `password` or `faceDescriptor`.
  - `require_roles(*allowed_roles)` FastAPI dependency factory returning `403 Forbidden` if `current_user["role"]` is not authorized.
- **`server/app/routers/auth.py`:** Registration with sequential `EMP-XXXX` generation, login, `/me` hydration (with 10 recent leave transactions), and `/enroll-face`.
- **`server/app/routers/attendance.py`:** Face-ID verified `/check-in`, rule-evaluated `/check-out`, `/today`, and paginated `/history` with monthly summary aggregations.
- **`server/app/routers/hr.py`:** HR-only router (`dependencies=[Depends(require_roles("hr"))]`) serving `/dashboard-stats` (KPIs + 7-day trend + shift breakdown + department breakdown + 14-day status breakdown), `/employees` (with `search`, `department`, `shift`, and `checkInStatus` filters), `/attendance` (with `date`, `department`, `shift`, `status`, and `search` filters), `PATCH /attendance/{id}` override, and `POST /employees/{id}/leave-adjust`.
- **`server/app/main.py`:** Mounts lifespan, CORS middleware (allowing `CLIENT_URL` plus localhost `5173`/`5174`), security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), global 500 handler, `/api/v1/health`, and all 3 routers.

---

## 10. Complete REST API Reference (`/api/v1`)

Interactive Swagger UI is automatically served at **`http://localhost:5000/docs`** when the backend is running.

### Health
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Returns `{ success: true, status: "ok", service: "attendance-fastapi" }` |

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Request Body / Params | Response / Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | `{ name, email, password, department, shiftStart, shiftEnd }` | `201 Created`: Hashes password, generates `EMP-XXXX`, sets `leaveBalance: 20.0`, returns `{ token, user }` |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `200 OK`: Verifies bcrypt hash, returns `{ token, user }` (`401` on mismatch) |
| `GET` | `/api/v1/auth/me` | Bearer | — | `200 OK`: Returns `{ user, recentLeaveTransactions }` |
| `POST` | `/api/v1/auth/enroll-face` | Bearer | `{ faceDescriptor: float[128], profilePhoto?: string }` | `200 OK`: Validates 128-d vector, saves face embedding & avatar, sets `faceEnrolled: true` |

### Employee Attendance (`/api/v1/attendance`)
| Method | Endpoint | Auth | Request Body / Params | Response / Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/attendance/check-in` | Bearer | `{ notes?, faceDescriptor: float[128] }` | `201 Created`: Verifies Face-ID (`<= 0.55`), blocks duplicates (`400`), blocks unenrolled (`400`), blocks mismatch (`403`), saves attendance with `faceVerified: true` |
| `POST` | `/api/v1/attendance/check-out` | Bearer | `{ notes? }` | `200 OK`: Computes `workingHours`, updates final `status`, deducts `leaveBalance`, inserts `leave_transactions` if needed |
| `GET` | `/api/v1/attendance/today` | Bearer | — | `200 OK`: Returns `{ date, attendance }` for today (`null` if not checked in) |
| `GET` | `/api/v1/attendance/history` | Bearer | `?month=YYYY-MM&status=&page=1&limit=31` | `200 OK`: Returns `{ records, summary, pagination }` |

### HR Management (`/api/v1/hr`) — *Requires `role: "hr"` (Returns `403` for employees)*
| Method | Endpoint | Auth | Request Body / Params | Response / Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/hr/dashboard-stats` | HR | — | `200 OK`: Returns `{ stats, trend, shiftBreakdown, departmentBreakdown, statusBreakdown }` |
| `GET` | `/api/v1/hr/employees` | HR | `?search=&department=&shift=Night\|Morning&checkInStatus=checked_in\|not_checked_in` | `200 OK`: Returns `{ employees, departments }` with each employee's `todayStatus` & `leaveBalance` |
| `GET` | `/api/v1/hr/attendance` | HR | `?date=YYYY-MM-DD&department=&shift=Night\|Morning&status=&search=` | `200 OK`: Returns organization-wide attendance records joined with employee metadata |
| `PATCH` | `/api/v1/hr/attendance/{id}` | HR | `{ status?, workingHours?, leaveDeducted?, notes? }` | `200 OK`: Overrides record, auto-reconciles employee `leaveBalance`, logs `LeaveTransaction` |
| `POST` | `/api/v1/hr/employees/{id}/leave-adjust` | HR | `{ days: float, reason: string }` | `200 OK`: Credits (`+`) or deducts (`-`) leave balance, logs `LeaveTransaction` |

---

## 11. Frontend Architecture (React + Vite) — File-by-File Breakdown

- **`client/src/api/axiosClient.js`:** Configured with `import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'`. Request interceptor automatically attaches `Authorization: Bearer <attendance_token>` from `localStorage`. Response interceptor clears expired/invalid tokens on `401`.
- **`client/src/context/AuthContext.jsx`:** Provides `user`, `setUser`, `token`, `recentTransactions`, `loading`, `login()`, `register()`, `logout()`, and `refreshUser()`. Automatically hydrates `/auth/me` on page load.
- **`client/src/App.jsx`:** Configures routes:
  - `/` → `LandingPage`
  - `/login` → `Login` (Employee only)
  - `/register` → `Register`
  - `/dashboard` → `ProtectedRoute(allowedRoles=['employee'], redirectTo='/login')` → `EmployeeDashboard`
  - `/admin` → `AdminLogin` (Hidden HR Admin login)
  - `/admin/dashboard` → `ProtectedRoute(allowedRoles=['hr'], redirectTo='/admin')` → `HRDashboard`
- **`client/src/components/ProtectedRoute.jsx`:** Guards authenticated and role-restricted pages with a monochrome spinner while hydrating and role-aware redirects.
- **`client/src/components/FaceEnrollModal.jsx` & `FaceCheckInModal.jsx`:** Encapsulate webcam stream lifecycle (guaranteed track cleanup on unmount/close), photo file reading, neural model pre-warming, scanning reticle animation, and server API calls.
- **`client/src/pages/EmployeeDashboard.jsx`:** Full employee workspace with live clock, elapsed shift timer, 8-hour progress bar, Face-ID banner/modals, Leave Ledger, and filterable Attendance Log.
- **`client/src/pages/HRDashboard.jsx`:** Full HR command center with 4 KPI cards, 4 Recharts visualizations, Framer Motion `layoutId` sliding tabs, multi-faceted filters (Search, Department, Shift, Check-In Status, Date, Attendance Status), Override Attendance modal, and Adjust Leave modal.

---

## 12. UI/UX Design System & Animation Choreography

### Architectural Monochrome Palette (Light & Dark Modes)
Designed in the minimalist Swiss/editorial aesthetic (inspired by Pryzm, Linear, and Vercel) with full persistent **Light & Dark Mode** (`ThemeContext.jsx`, `ThemeToggle.jsx`, Tailwind `darkMode: 'class'`, and CSS custom properties in `client/src/index.css` persisted to `localStorage` as `attendance_theme` with zero-flash initial script in `index.html`):
- **Dark Mode:** Pure Obsidian `#050506` canvas, charcoal-to-carbon neomorphic cards (`#111114 → #0B0B0D`), deep carbon wells (`#070709`), crisp white primary CTAs (`#FFFFFF` with `#050506` text), and silver/white typography.
- **Light Mode:** Soft Alabaster `#F5F5F7` canvas, crisp white-to-silver neomorphic cards (`#FFFFFF → #F1F1F4`), recessed silver wells (`#EBEBF0`), obsidian black primary CTAs (`#09090B` with `#FFFFFF` text), and Recharts graphs that dynamically adapt their strokes, tooltips, and palettes.
- **Strict Semantic Color Discipline (Dashboards & Admin Only):**
  - **Emerald Green (`#10B981` / `#34D399`):** Exclusively for Check-In button, Face-Verified icons/overlays, `Present` status pills, positive leave credits (`+d`), and the `Present` chart series.
  - **Crimson Red (`#E11D48` / `#FB7185`):** Exclusively for Check-Out button, `Absent` status pills, leave deductions (`-0.5d`, `-1d`), error banners, and the `Absent` chart series.
  - **Zero purple, indigo, cyan, or rainbow gradients anywhere in the application.**

### Framer Motion Choreography
- Smooth cubic-bezier `[0.16, 1, 0.3, 1]` entrance transitions across hero typography and staggered Bento grids.
- Spring-physics `layoutId="hrTabPill"` sliding tab indicator in the HR Dashboard.
- Tactile button press compression (`whileTap={{ scale: 0.96 }}`), subtle card hover elevation (`whileHover={{ y: -2 }}`), pulsing emerald Check-In ring, celebratory ripple overlay on Check-In/Check-Out, animated 8-hour shift progress bar, and animated laser sweep inside the Face-ID scanner reticle.

---

## 13. Security Architecture & Role-Based Access Control (RBAC)

1. **Password Hashing:** `bcrypt` with 10 salt rounds (`server/app/security.py`). Password hashes are strictly excluded from MongoDB projections and never serialized to clients.
2. **JWT Authentication:** Signed HS256 bearer tokens with `sub`, `role`, `iat`, and `exp` claims validated on every protected request via `HTTPBearer`.
3. **Backend-Enforced RBAC:** All `/api/v1/hr/*` endpoints require `Depends(require_roles("hr"))` at the router level — employees calling any HR API receive `403 Forbidden` regardless of frontend routing.
4. **Portal Isolation:**
   - `/admin` is unlinked on the landing page, navbar, and employee auth screens.
   - Employee login (`/login`) rejects `role === "hr"` accounts; Admin login (`/admin`) rejects `role !== "hr"` accounts.
5. **Biometric Integrity:** Face-ID vector comparison (`verify_face_descriptor`) executes **exclusively on the FastAPI backend** against the MongoDB-stored `faceDescriptor` — never trusted from client-side boolean flags.
6. **HTTP Hardening:** CORS origin allowlist (`CLIENT_URL` + localhost dev ports) and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
7. **Input Validation:** Every JSON payload and query parameter is validated by Pydantic v2 (`EmailStr`, regex date/time patterns, min/max bounds, exact 128-float descriptor length).

---

## 14. Database Seeding & Test Credentials (`test_cred.txt`)

Running `python -m app.seed` performs a complete clean reset and seeds MongoDB Atlas with:
- **1 HR Administrator:** `hr@innereye.com` / `Admin@123` (`HR-0001`, Priya Sharma)
- **50 Unique Employees:** `EMP-1001` through `EMP-1050`
  - **Unique Emails:** `emp01@innereye.com` through `emp50@innereye.com`
  - **Unique Passwords:** `EmpPass#1001` through `EmpPass#1050`
  - **40 Night Shift Employees:** `EMP-1001` .. `EMP-1040` (`21:00–06:00`)
  - **10 Morning Shift Employees:** `EMP-1041` .. `EMP-1050` (`09:00–18:00`)
  - **Clean Biometric & Today State:** `0` face photos/descriptors enrolled, `0` employees checked in today.
  - **Historical Data:** `500` past weekday attendance records across the last 14 calendar days + `82` mathematically balanced `leave_transactions` so all HR analytics charts are populated immediately.
- Automatically regenerates **`test_cred.txt`** at the project root with the complete table of all 51 accounts.

---

## 15. Testing & End-to-End Verification Suite

### 1. Unit Tests (`server/tests/test_attendance_rules.py`)
9 automated `pytest` tests verifying:
- Grace period boundary (`09:15` Present vs `09:16` Late)
- Working hours rounding (`8.25` hrs)
- Full-day Present (`0` deduction), Full-day Late (`0` deduction), Half-Day (`-0.5`), Absent (`-1.0`)
- Leave balance clamping at `0.0`
- 128-d Face-ID descriptor validation, near-match acceptance (`distance <= 0.55`), and mismatch rejection (`distance > 0.55`)

```powershell
cd server
.\.venv\Scripts\python.exe -m pytest -v
```

### 2. Live End-to-End API Verification (`server/tests/verify_e2e.py`)
12 live integration tests executed against FastAPI + MongoDB Atlas (and self-cleaning its temporary test user afterwards):
1. `GET /api/v1/health` → `200`
2. `POST /api/v1/auth/register` → `201` (`EMP-XXXX`, `leaveBalance: 20.0`)
3. Check-in before Face-ID enrollment → `400`
4. `POST /api/v1/auth/enroll-face` → `200` (`faceEnrolled: true`)
5. Check-in with mismatched 128-d face vector → `403`
6. Check-in with matching 128-d face vector → `201` (`faceVerified: true`)
7. Duplicate daily check-in → `400`
8. `POST /api/v1/attendance/check-out` → `200` (`Absent`, `leaveDeducted: 1.0`, `leaveBalance: 19.0`)
9. Employee calling `/api/v1/hr/dashboard-stats` → `403`
10. `POST /api/v1/auth/login` (HR Admin) → `200`
11. `GET /api/v1/hr/dashboard-stats` → `200` (7-day trend + analytics)
12. `PATCH /api/v1/hr/attendance/{id}` override to `Present` → `200` (`leaveBalance` reconciled back to `20.0`)

```powershell
cd server
.\.venv\Scripts\python.exe -m tests.verify_e2e
```

---

## 16. Step-by-Step Setup, Configuration & Running Locally

### Prerequisites
- **Git**
- **Python 3.11+** (verified on Python `3.14.2`)
- **Node.js 18+** & **npm** (verified on Node `v24.13.0` / npm `11.6.2`)
- **MongoDB Atlas** cluster with network access allowed for your IP

### Step 0 — Clone from GitHub
```powershell
git clone https://github.com/avi-dev-machine/face-verified-attendance-system.git
cd face-verified-attendance-system
```

### Step 1 — Backend Setup (`server/`)
```powershell
cd server

# Create virtual environment and install dependencies
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Configure environment variables (edit MONGO_URI and JWT_SECRET in server/.env)
copy .env.example .env

# Seed the clean 50-employee dataset (40 Night / 10 Morning) + generate test_cred.txt
.\.venv\Scripts\python.exe -m app.seed

# Start FastAPI server on http://127.0.0.1:5000 (Swagger docs at /docs)
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 5000
```

### Step 2 — Frontend Setup (`client/`)
Open a second terminal:
```powershell
cd client

# Install npm dependencies
npm install

# Configure frontend API URL (defaults to http://localhost:5000/api/v1)
copy .env.example .env

# Start Vite dev server on http://localhost:5173
npm run dev
```

### Step 3 — Production Build (Frontend)
```powershell
cd client
npm run build
```

### Key Application URLs
| Page | URL | Access |
| :--- | :--- | :--- |
| **Landing Page** | `http://localhost:5173/` | Public |
| **Employee Login** | `http://localhost:5173/login` | Employees Only |
| **Employee Registration** | `http://localhost:5173/register` | Public |
| **Employee Dashboard** | `http://localhost:5173/dashboard` | Authenticated Employees |
| **Hidden HR Admin Login** | `http://localhost:5173/admin` | HR Admin Only (Unlinked) |
| **HR Admin Dashboard** | `http://localhost:5173/admin/dashboard` | Authenticated HR Admin |
| **FastAPI Swagger Docs** | `http://localhost:5000/docs` | API Documentation |

---

## 17. Troubleshooting Guide

- **MongoDB Atlas DNS / TLS Errors:** Ensure `dnspython` and `certifi` are installed in `server/.venv`, your machine has internet access, and your current IP is whitelisted in MongoDB Atlas Network Access (`0.0.0.0/0` for dev).
- **Webcam Not Opening for Face-ID:** Browsers require a secure context (`localhost` or `https://`) for `navigator.mediaDevices.getUserMedia`. Ensure camera permissions are granted for `http://localhost:5173` and no other application is locking the webcam.
- **Face Verification Rejected (`403`):** Ensure your enrolled photo is clear, front-facing, and evenly lit, and that your face is centered in the live scanner reticle with similar lighting. You can update your enrolled photo anytime via the **Face ID Active · Update** button on the Employee Dashboard.
- **Port 5173 Already in Use:** Vite automatically falls back to `http://localhost:5174`. CORS in `server/app/main.py` already allows both `5173` and `5174`.
