<div align="center">

# JobVerse — Job Portal Web Application

A full-stack, role-based job marketplace connecting workers and employers, with real-time messaging, AI-assisted job descriptions, semantic job search and AI job recommendations.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-cache-DC382D?logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Configuration](#environment-configuration)
  - [Local Setup (without Docker)](#local-setup-without-docker)
  - [Seeding Data](#seeding-data)
- [Running with Docker](#running-with-docker)
- [API Documentation](#api-documentation)
- [Database Design](#database-design)
- [Authentication and Authorization](#authentication-and-authorization)
- [Security](#security)
- [Testing](#testing)
- [Screenshots and Demo](#screenshots-and-demo)
- [Project Status](#project-status)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

JobVerse is a monorepo containing a React single-page application (`client/`) and a Node.js/Express REST API (`server/`) backed by MongoDB and Redis.

The platform supports four roles — **worker**, **employer**, **admin** and **superAdmin** — each with its own dashboard. Workers build profiles, upload resumes and apply to jobs. Employers (once verified by an admin) post jobs, review applicants and message candidates. Admins moderate users, employers, jobs and reports. AI features are powered by Google Gemini.

---

## Key Features

### Workers

- Register, sign in, and reset a forgotten password through an email OTP flow.
- Build a detailed profile: professional summary, skills, category, education, experience, preferred job types, work types and locations, salary expectations, availability, and website / LinkedIn / GitHub links.
- Automatic **profile completion** score (10 checks). A score of at least **80%** is required to apply for jobs.
- Upload, replace and delete resumes (PDF or DOCX, up to 5 MB, stored on Cloudinary).
- Search and filter jobs by keyword, location, employment type, experience level, work mode, category and sort order, with an optional **AI semantic search** mode.
- Receive **AI job recommendations** based on the worker profile (Gemini).
- Save jobs, apply with a resume and optional cover letter, and track application status.
- Message employers in real time.

### Employers

- Register with a company name; an employer profile is created with a `pending` verification status.
- Create, edit, publish and close job listings (only after an admin has verified the employer; jobs can be saved as drafts).
- **AI job description generator** that streams a description, responsibilities and requirements over Server-Sent Events.
- Review applicants per job, view cover letters, resumes and worker profiles, and update application status.
- Message applicants and view dashboard metrics (active jobs, total listings, drafts, total views).

### Admins

- Dashboard with platform statistics.
- Suspend and unsuspend users.
- Verify, reject, suspend and unsuspend employers.
- Publish, reject and close job listings through the admin API.
- Review, resolve or dismiss user-submitted reports.
- Trigger semantic-search reindexing.

### Super Admins

- Platform analytics overview (users, jobs, employers, trends).
- User and role management: filter by role and status, change account status, delete users. The signed-in account and other super admins are protected from modification in the UI.
- Read-only roles and permissions matrix derived from the API route guards.
- Report moderation, including permanent report deletion (super admin only).
- Additional modules (job moderation, categories, audit logs, system settings) are present as "In Progress" placeholders — see [Project Status](#project-status).

### Platform

- Real-time chat over Socket.IO: presence, typing indicators, read receipts and unread counters.
- In-app notification API.
- Redis-backed response caching with graceful fallback when Redis is unavailable.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8, TanStack Query 5, Zustand, React Hook Form, Zod, Axios, Socket.IO client, Motion, Lucide icons |
| **Backend** | Node.js 22, Express 5, TypeScript, Mongoose 9, Zod 4, Socket.IO 4 |
| **Database & cache** | MongoDB, Redis |
| **Authentication** | JSON Web Tokens (access + refresh), bcryptjs |
| **AI** | Google Gemini via `@google/genai` (text generation and embeddings) |
| **File storage** | Cloudinary (resumes), Multer (upload handling) |
| **Email** | Nodemailer (password reset OTP) |
| **Security & ops** | Helmet, CORS, express-rate-limit, Winston logging |
| **Tooling** | pnpm, tsx, ESLint, Prettier, Node test runner |
| **Deployment** | Docker (multi-stage images), Nginx (serves the SPA and proxies `/api` and `/socket.io`) |

---

## System Architecture

```mermaid
flowchart LR
    Browser["React SPA<br/>(client)"] -- "HTTPS /api/v1" --> Nginx
    Browser -- "WebSocket /socket.io" --> Nginx
    Nginx["Nginx<br/>(serves SPA, reverse proxy)"] --> API["Express API<br/>(server)"]
    API --> Mongo[("MongoDB")]
    API --> Redis[("Redis cache")]
    API --> Cloudinary["Cloudinary<br/>(resume files)"]
    API --> Gemini["Google Gemini<br/>(recommendations, descriptions, embeddings)"]
    API --> SMTP["SMTP server<br/>(OTP emails)"]
```

**Backend layering.** Each feature is a module under `server/src/modules/` and follows the same flow:

```
route  →  middleware (auth, role, validation, rate limit)  →  controller  →  service  →  repository  →  Mongoose model
```

**Notable design points**

- **Validation:** Zod schemas (mostly `.strict()`) validate body, params and query on every route.
- **Error handling:** a central middleware maps `ApiError`, Zod, Mongoose, Multer and duplicate-key errors to JSON responses.
- **Caching:** `server/src/utils/cache.ts` uses versioned namespaces (`jobs`, `categories`, `skills`) so writes invalidate by bumping a version key. A short command timeout and circuit breaker bypass the cache if Redis is down. TTLs: search 60 s, job detail 120 s, catalog 600 s, query embeddings 24 h.
- **Semantic search:** job text is embedded with `gemini-embedding-001` (768 dimensions) and stored in the `Embedding` collection. Queries combine cosine similarity (weight 0.7) with MongoDB text-search rank (weight 0.3).
- **Realtime:** Socket.IO authenticates the JWT on connection, authorizes conversation room joins by participant, and broadcasts message, read, typing and presence events.
- **Streaming AI output:** job description generation is exposed as an SSE endpoint; the client incrementally parses partial JSON to fill the form while the model streams.

---

## Project Structure

```
Job-Portal-Application/
├── client/                         # React + Vite SPA
│   ├── public/
│   ├── src/
│   │   ├── components/             # jobs, layout, routing guards, ui, worker
│   │   ├── config/                 # super admin navigation config
│   │   ├── hooks/                  # useAuth, useChatSocket, useSuperAdminData
│   │   ├── lib/                    # api client, socket, SSE parser, formatters
│   │   ├── pages/                  # admin, auth, employer, super-admin, worker, public pages
│   │   ├── services/               # API service wrappers
│   │   ├── store/                  # Zustand auth store
│   │   └── types/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vite.config.ts
│
└── server/                         # Express API
    ├── src/
    │   ├── app.ts                  # Express app, global middleware, routes
    │   ├── server.ts               # HTTP + Socket.IO bootstrap, graceful shutdown
    │   ├── config/                 # env, database, redis, cloudinary, gemini
    │   ├── middlewares/            # auth, role, validation, rate limit, upload, error, logger
    │   ├── modules/
    │   │   ├── admin/  applicant/  application/  auth/  category/
    │   │   ├── conversation/  employer/  job/  notification/  report/
    │   │   ├── resume/  savedJob/  search/  skill/  user/  worker/
    │   │   └── ai/             # embedding, jobDescription, prompt, recommendation, semanticSearch
    │   ├── routes/index.routes.ts  # mounts all routers under /api/v1
    │   ├── seeds/                  # category, skills, users, jobs seed scripts
    │   ├── socket/                 # Socket.IO server
    │   ├── types/                  # Express request typing
    │   └── utils/                  # cache, token, password, otp, sse, logger, pagination, email
    ├── Dockerfile
    └── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js 22 or newer** (the Docker images use `node:22-alpine`)
- **pnpm 10** (the repository contains `pnpm-lock.yaml` files)
- A running **MongoDB** instance
- A running **Redis** instance
- A **Cloudinary** account (resume uploads)
- A **Google Gemini API key**
- An **SMTP server** (only needed for the password reset OTP email)

### Environment Configuration

Create `server/.env`. The variables below are read by the server (`server/src/config/env.ts` validates the first group at startup and fails fast if a required value is missing).

**Required**

| Variable | Description | Default |
| --- | --- | --- |
| `DATABASE_URL` | MongoDB connection string | — |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens | — |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens | — |
| `CLIENT_URL` | Frontend origin (CORS and Socket.IO) | — |
| `GEMINI_API_KEY` | Google Gemini API key | — |
| `REDIS_URL` | Redis connection URL | — |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | — |
| `CLOUDINARY_API_KEY` | Cloudinary API key | — |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | — |

**Optional**

| Variable | Description | Default |
| --- | --- | --- |
| `NODE_ENV` | `development`, `production` or `test` | `development` |
| `PORT` | API port | `5000` |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | `7d` |

**Email (password reset)** — read directly from `process.env` in `server/src/utils/email.ts`:

`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM`

**Seed scripts (optional)**

| Variable | Description |
| --- | --- |
| `SEED_USER_PASSWORD` | Password assigned to seeded workers and employers |
| `SEED_ADMIN_EMAIL` | Email of the seeded admin account |
| `SEED_ADMIN_PASSWORD` | Password of the seeded admin account |
| `SEED_STRICT_CATEGORIES` | Set to `false` to skip the category existence check when seeding workers |

Defaults for the seed values are defined in `server/src/seeds/users.seed.ts`. Always override them with your own values.

**Client (optional)** — create `client/.env` only if you need to override defaults:

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_URL` | API base URL | `/api/v1` (same origin) |
| `VITE_SOCKET_URL` | Socket.IO server URL | Derived from `VITE_API_URL`, otherwise the page origin |

### Local Setup (without Docker)

```bash
# 1. Clone the repository
git clone https://github.com/Surafel13/Job-Portal-Application.git
cd Job-Portal-Application

# 2. Start the API (terminal 1)
cd server
pnpm install
# create server/.env as described above
pnpm dev                 # tsx watch src/server.ts → http://localhost:5000

# 3. Start the web app (terminal 2)
cd client
pnpm install
pnpm dev                 # Vite → http://localhost:5173
```

The Vite dev server proxies `/api` and `/socket.io` to `http://localhost:5000`, so no client configuration is needed in development.

Health check: `GET http://localhost:5000/api/v1/health`

**Other scripts**

| Location | Command | Purpose |
| --- | --- | --- |
| `server` | `pnpm build` | Compile TypeScript to `dist/` |
| `server` | `pnpm start` | Run the compiled server (`node dist/server.js`) |
| `server` | `pnpm test` | Run server tests |
| `client` | `pnpm build` | Type-check and build for production |
| `client` | `pnpm lint` | Run ESLint |
| `client` | `pnpm preview` | Preview the production build |

### Seeding Data

Run the seed scripts from `server/` **in this order** (later seeds depend on earlier ones):

```bash
pnpm seed:category   # 24 job categories
pnpm seed:skills     # skill catalog
pnpm seed:users      # sample workers, employers and one admin account
pnpm seed:jobs       # sample job listings
```

Seeds are idempotent: categories, skills and jobs use upserts, and users that already exist are skipped. The users seed creates one account with the `admin` role; configure its credentials through `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. No script in the repository creates a `superAdmin` account.

Seeded jobs are inserted directly and are not embedded automatically. To use semantic search on seeded data, call `POST /api/v1/semantic-search/reindex` as an admin (the endpoint processes jobs in batches and returns a `nextCursor`).

---

## Running with Docker

The repository includes a production-oriented `docker-compose.yml` running four core services plus an on-demand `seed` profile:

- **`mongodb`** (`mongo:7`) — self-hosted MongoDB with authentication enabled (`--auth`), initialized on first boot via `mongo/init-mongo.js` with a root admin (`MONGO_ROOT_USER`) and a least-privilege application user (`MONGO_USER` with `readWrite` on `MONGO_DB`). Persists data in `mongodb_data` and `mongodb_config` named volumes, isolated on an internal `backend` Docker network with no host ports exposed.
- **`redis`** (`redis:7-alpine`) — AOF-enabled cache secured with `REDIS_PASSWORD` on the internal `backend` network.
- **`server`** (`server/Dockerfile`) — compiles TypeScript and runs as non-root `node` on port `5000`, attached to both `frontend` and `backend` networks, with `/api/v1/health` verifying live MongoDB readiness.
- **`client`** (`client/Dockerfile`) — serves the Vite SPA via `nginxinc/nginx-unprivileged` on port `8080`, proxying `/api/` and `/socket.io/` to `http://server:5000` over the `frontend` network.

### Quick Start (Docker Compose)

```bash
# 1. Configure root .env from the template and generate strong secrets
cp .env.example .env
# Populate MONGO_ROOT_PASSWORD, MONGO_PASSWORD, REDIS_PASSWORD,
# JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, GEMINI_API_KEY, and CLOUDINARY_*

# 2. Build and start MongoDB, Redis, API server, and Nginx client
docker compose up -d --build

# 3. Seed initial categories, skills, users, and jobs (one-off profile)
docker compose --profile tools run --rm seed
```

Open **http://localhost:8080** (or your configured `CLIENT_URL`).

### Local Host Development against Containerized Databases

To run `server` directly on your host (`pnpm --dir server dev`) while keeping MongoDB and Redis in Docker, use `docker-compose.dev.yml` to bind `27017` and `6379` to `127.0.0.1` only:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongodb redis
```

Then configure `server/.env` (see `server/.env.example`) with `127.0.0.1` connection strings.

### MongoDB Shell & Inspection

MongoDB is kept on the internal `backend` Docker network without exposing port `27017` publicly. Open `mongosh` inside the running container using:

```bash
./scripts/mongo-shell.sh
# or
npm --prefix server run mongo:shell
```

Inside `mongosh`, authenticate manually and inspect the database:

```javascript
// Authenticate as the app user (or `use admin` for root)
use jobportal
db.auth("<MONGO_USER>", "<MONGO_PASSWORD>")

// List databases and collections
show dbs
show collections

// Inspect documents and count records
db.users.find().limit(5).pretty()
db.users.countDocuments()
db.jobs.countDocuments()
```

### Backups, Restore, and Migrating from MongoDB Atlas

- **Backup:** `./scripts/backup-mongo.sh` writes a gzipped `mongodump` archive under `backups/`.
- **Restore:** `./scripts/restore-mongo.sh backups/<archive>.gz --drop` restores into the `mongodb` container.
- **Migrate from Atlas:**
  ```bash
  ATLAS_DATABASE_URL="mongodb+srv://<user>:<pass>@<cluster>/<db>" ./scripts/migrate-atlas-to-local.sh
  ```

### AWS Production Deployment Notes

- **Security Groups:** Open only `80`/`443` (behind an AWS ALB or TLS-terminating Nginx) to the public; never expose `27017`, `6379`, or `5000`.
- **Storage:** Mount Docker volumes (`/var/lib/docker/volumes`) on an encrypted EBS volume and schedule regular EBS snapshots alongside `./scripts/backup-mongo.sh` uploads to S3.
- **Sizing:** Tune `MONGO_WIREDTIGER_CACHE_GB` (default `0.5`) and `MONGO_MEMORY_LIMIT` (default `1G`) in `.env` according to your EC2 instance RAM.
- **CORS / Client Origin:** Set `CLIENT_URL` in `.env` to your public HTTPS domain (e.g. `https://jobs.example.com`).

---

## API Documentation

- **Base URL:** `/api/v1`
- **Auth:** `Authorization: Bearer <accessToken>`
- **Success envelope:** `{ "success": true, "statusCode": 200, "message": "...", "data": ..., "meta": ... }`
- **Error envelope:** `{ "success": false, "message": "...", "errors": [ { "field": "...", "message": "..." } ] }`
- **Pagination:** list endpoints that paginate return page details (`page`, `limit`, `totalPages`, `hasNextPage`, …) in `meta`.

A machine-readable OpenAPI/Swagger specification is not included in the repository; the tables below are derived from the route files.

Legend: **Public** = no token required · **Bearer** = any authenticated user · otherwise the allowed role(s).

### Auth — `/auth`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register as `worker` or `employer` (employers must supply `companyName`) |
| POST | `/auth/login` | Public | Sign in; returns user and token pair |
| POST | `/auth/refresh` | Public | Exchange a refresh token for a new token pair |
| POST | `/auth/logout` | Bearer | Invalidate the stored refresh token |
| GET | `/auth/me` | Bearer | Current user profile |
| POST | `/auth/forgot-password` | Public | Email a 6-digit OTP |
| POST | `/auth/verify-reset-otp` | Public | Verify the OTP and receive a reset token |
| POST | `/auth/reset-password` | Public | Set a new password with the reset token |

### Jobs, Search and AI

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/search/jobs` | Public | Filtered, sorted, paginated search of published jobs (`keyword`, `location`, `employmentType`, `experienceLevel`, `workMode`, `categoryId`, `skillIds`, `sort`, `page`, `limit`) |
| GET | `/semantic-search/jobs` | Public (rate limited) | Hybrid semantic + text search (`q`, `location`, `employmentType`, `categoryId`, `page`, `limit`) |
| POST | `/semantic-search/reindex` | admin, superAdmin | Embed published jobs in batches |
| GET | `/recommendation` | Bearer | AI job recommendations for the current worker |
| POST | `/job-description/generate` | employer | Generate a job description (JSON) |
| POST | `/job-description/generate/stream` | employer | Generate a job description as an SSE stream (`chunk`, `done`, `error` events) |
| POST | `/jobs` | employer | Create a job |
| GET | `/jobs/:id` | Public | Get a job |
| GET | `/jobs/company/:companyId` | Public | Jobs for an employer |
| GET | `/jobs/category/:categoryId` | Public | Jobs in a category |
| PATCH | `/jobs/:id` | employer, admin, superAdmin | Update a job |
| PATCH | `/jobs/status/:id` | employer, admin, superAdmin | Change job status |
| PATCH | `/jobs/:id/view` | Public | Increment view count |
| DELETE | `/jobs/:id` | employer, admin, superAdmin | Delete a job |

### Workers, Resumes, Saved Jobs, Applications

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST / GET / PATCH / DELETE | `/workers`, `/workers/me` | Bearer | Create, read, update and delete the worker profile |
| GET | `/workers/:userId` | Bearer | Get a worker profile by user ID |
| POST | `/resumes` | worker | Upload a resume (multipart field `resume`) |
| GET | `/resumes`, `/resumes/:id` | worker | List or fetch own resumes |
| PATCH | `/resumes/:id` | worker | Replace a resume (multipart field `resume`) |
| DELETE | `/resumes/:id` | worker | Delete a resume |
| POST / DELETE | `/saved-job/:jobId` | worker | Save or remove a job |
| GET | `/saved-job`, `/saved-job/:id` | worker | List or fetch saved jobs |
| POST | `/application/job/:jobId` | worker | Apply to a job |
| GET | `/application/my` | worker | Own applications |
| PATCH | `/application/:id/withdraw` | worker | Withdraw an application |
| GET | `/application/job/:jobId` | employer | Applications for a job |
| PATCH | `/application/:id/status` | employer | Update application status |
| GET | `/application/:id` | admin, superAdmin | Get an application |
| POST / GET / PATCH / DELETE | `/applicants`, `/applicants/me` | worker | Manage the applicant profile |
| GET | `/applicants/:id` | admin, superAdmin | Get an applicant |

### Users, Employers, Catalog

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/users/email`, `/users/role` | Bearer | Look up users by email or role |
| GET / PATCH / DELETE | `/users/:id` | Bearer | Read, update or delete a user |
| PATCH | `/users/status/:id` | Bearer | Update a user's status |
| GET | `/employers`, `/employers/:id` | Public | List or fetch employers |
| POST | `/employers` | Bearer (employer role enforced in controller) | Create an employer |
| PATCH / DELETE | `/employers/:id` | Bearer (recruiter, admin or superAdmin enforced in service) | Update or delete an employer |
| GET / POST | `/categories` | See note | List / create categories |
| GET | `/categories/name`, `/categories/slug/:slug`, `/categories/:id` | See note | Lookup |
| PATCH / DELETE | `/categories/:id` | See note | Update / delete |
| GET / POST | `/skills` | See note | List / create skills |
| GET / PATCH / DELETE | `/skills/:id` | See note | Read, update, delete |

> **Note:** the category and skill route files do not currently apply authentication or role middleware.

### Messaging and Notifications

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET / POST | `/conversations` | Bearer | List conversations / start one (`recipientId`, `jobId` or `applicationId`) |
| GET | `/conversations/unread/count` | Bearer | Total unread messages |
| GET | `/conversations/contacts` | Bearer | Available contacts |
| GET | `/conversations/:conversationId` | Bearer | Conversation details (participants only) |
| GET / POST | `/conversations/:conversationId/messages` | Bearer | List / send messages |
| PATCH | `/conversations/:conversationId/read` | Bearer | Mark messages as read |
| GET | `/notification/my`, `/notification/my/unread`, `/notification/my/count`, `/notification/my/unread/count`, `/notification/my/type/:type` | Bearer | Query notifications |
| PATCH | `/notification/my/read-all`, `/notification/:notificationId/read` | Bearer | Mark as read |
| DELETE | `/notification/my`, `/notification/:notificationId` | Bearer | Delete notifications |
| POST / GET | `/notification`, `/notification/:notificationId` | Bearer | Create / fetch a notification |

**Socket.IO events** (authenticate with `auth: { token }`): client → server `join_conversation`, `leave_conversation`, `typing_start`, `typing_stop`, `send_message`, `mark_read`, `get_online_users`; server → client `new_message`, `conversation_message`, `conversation_updated`, `messages_read`, `user_typing`, `user_stop_typing`, `user_online`, `user_offline`, `online_users`.

### Reports — `/report`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/report` | worker, employer | Report a user, employer, job or content item |
| GET | `/report/my` | worker, employer | Own reports |
| GET | `/report`, `/report/:reportId` | admin, superAdmin | List / fetch reports |
| GET | `/report/status`, `/report/status/count` | admin, superAdmin | Filter / count by status |
| GET | `/report/resource/:resourceType/:resourceId` (and `/count`) | admin, superAdmin | Reports for a resource |
| PATCH | `/report/:reportId/review` | admin, superAdmin | Start review |
| PATCH | `/report/:reportId/resolve`, `/reject` | admin, superAdmin | Resolve or dismiss with an `adminDecision` |
| DELETE | `/report/:reportId` | superAdmin | Delete a report |

### Admin — `/admin` (role `admin` only)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/dashboard` | Platform statistics |
| GET | `/admin/users/:userId` | Get a user |
| PATCH | `/admin/users/:userId/suspend`, `/unsuspend` | Suspend / restore a user |
| PATCH | `/admin/employers/:employerId/verify`, `/reject`, `/suspend`, `/unsuspend` | Employer verification and status |
| PATCH | `/admin/jobs/:jobId/publish`, `/reject`, `/close` | Job moderation |

---

## Database Design

MongoDB collections (Mongoose models):

```mermaid
erDiagram
    USER ||--o| WORKER : "has profile"
    USER ||--o| APPLICANT : "has"
    USER }o--o{ EMPLOYER : "recruiters"
    EMPLOYER ||--o{ JOB : "posts"
    CATEGORY ||--o{ JOB : "classifies"
    SKILL }o--o{ JOB : "required by"
    WORKER ||--o{ RESUME : "owns"
    APPLICANT ||--o{ APPLICATION : "submits"
    JOB ||--o{ APPLICATION : "receives"
    RESUME ||--o{ APPLICATION : "attached to"
    USER ||--o{ SAVEDJOB : "saves"
    JOB ||--o{ SAVEDJOB : "saved as"
    USER ||--o{ REPORT : "files"
    USER ||--o{ NOTIFICATION : "receives"
    USER }o--o{ CONVERSATION : "participates"
    CONVERSATION ||--o{ MESSAGE : "contains"
    JOB ||--o| EMBEDDING : "indexed as"
```

| Collection | Purpose and key fields |
| --- | --- |
| `User` | `fullName`, `email` (unique), `password` (hashed, not selected by default), `role` (`worker` / `employer` / `admin` / `superAdmin`), `status` (`active` / `suspended` / `deactivated`), refresh token and password-reset OTP fields (not selected by default) |
| `Worker` | One per user (`userId` unique): summary, skills, category IDs, education, experience, preferences, salary range, resume IDs, `profileCompletion`, links |
| `Employer` | Company data, `verificationStatus` (`pending` / `verified` / `rejected` / `suspended`), `recruiters` (user IDs) |
| `Job` | `companyId`, `categoryId`, `skills`, `employmentType`, `experienceLevel`, `educationLevel`, `salary`, `status` (`draft` / `pending` / `published` / `closed` / `expired` / `rejected`), `deadline`, `viewCount`; weighted text index across title, requirements, description, responsibilities and location |
| `Category`, `Skill` | `name` and `slug` (both unique), `isActive` |
| `Resume` | Owner user and worker, original name, Cloudinary URL and public ID, MIME type (PDF/DOCX), size |
| `Applicant` | Per-user applicant profile with a primary resume and status (`active` / `inactive` / `blocked`) |
| `Application` | `applicantId`, `jobId`, `resumeId`, `coverLetter`, `status` (`pending`, `reviewing`, `shortlisted`, `interview`, `accepted`, `rejected`, `withdrawn`); unique on (`applicantId`, `jobId`) |
| `SavedJob` | Unique on (`userId`, `jobId`) |
| `Report` | Reporter, `resourceType`, `reason`, `status` (`pending` / `reviewing` / `resolved` / `rejected`), admin decision |
| `Notification` | Per-user notification with `type`, `priority`, `isRead` |
| `Conversation`, `Message` | Two participants, optional job/application context, last message, per-user unread counters; messages carry sender, recipient and read state |
| `Embedding` | Job embedding vector with content hash and model version; unique on (`resourceType`, `resourceId`) |

---

## Authentication and Authorization

**Authentication**

- Email + password sign-in. Passwords are hashed with **bcryptjs** (10 salt rounds).
- **Access token** (default 15 min) and **refresh token** (default 7 days) are signed with separate secrets. The refresh token is stored **hashed** on the user record and rotated on every refresh.
- The client attaches the access token to every request and, on a `401`, performs a single de-duplicated refresh and retries the request. Tokens are kept in the browser's `localStorage`.
- Only suspended/deactivated checks apply at login: accounts whose status is not `active` cannot sign in.
- **Password reset:** a 6-digit OTP is generated, stored hashed, emailed, and expires after 5 minutes with a maximum of 5 failed attempts. A successful verification returns a one-time reset token valid for 10 minutes. Resetting the password clears the refresh token.
- Socket.IO connections are authenticated with the same access token.

**Authorization**

- Roles: `worker`, `employer`, `admin`, `superAdmin`. Public registration only allows `worker` and `employer`.
- Route-level checks use `authMiddleware` and `authorizeRoles(...)`; service-level checks enforce ownership (for example, recruiters can only manage their own employer's jobs and applications, workers can only use their own resumes, and only conversation participants can read or join a conversation).
- Employers must be **verified** before creating, editing or publishing jobs.
- Workers must have at least **80% profile completion** to apply.
- The `/admin/*` routes currently accept the `admin` role only. Report moderation is available to `admin` and `superAdmin`; report deletion is `superAdmin` only.

---

## Security

| Area | Implementation |
| --- | --- |
| HTTP hardening | `helmet`, CORS restricted to `CLIENT_URL` with credentials, 1 MB JSON/urlencoded body limit |
| Input validation | Zod validation of body, params and query; strict schemas reject unknown fields |
| Rate limiting | Semantic search and reindex: 100 requests / 15 min; messaging: 60 / min; AI generation: 5 / min per user |
| Secrets | Required secrets validated at startup; `.env` files are git-ignored and Docker-ignored |
| File uploads | 5 MB limit, one file per request, extension + MIME allow-list (PDF/DOCX), file-signature (magic byte) check, sanitized file names, memory storage then Cloudinary |
| Injection safety | User-supplied search terms are regex-escaped before use in queries; AI prompts instruct the model to treat inputs as data |
| Sensitive fields | Password, refresh token and reset fields are excluded from queries by default and stripped from auth responses |
| Account safety | Suspended/deactivated accounts cannot log in; OTP attempt limiting; hashed OTPs and refresh tokens |
| Containers | Server image runs as non-root `node`; client image uses `nginx-unprivileged`; both define health checks |
| Observability | Winston logging to console and `logs/error.log` / `logs/combined.log` |

---

## Testing

The server uses the built-in Node test runner through `tsx`:

```bash
cd server
pnpm test
```

Existing tests cover worker profile completion, application rules, resume validation and service behavior, conversation validation and authorization, job description generation (including SSE streaming and abort handling) and Socket.IO authentication.

Client-side checks:

```bash
cd client
pnpm lint
pnpm build
```

---

## Screenshots and Demo

No screenshots or hosted demo are currently included in the repository.

To add them, place images in a `docs/screenshots/` folder and reference them here, for example:

```md
![Landing page](docs/screenshots/landing.png)
```

---

## Project Status

Super admin modules shown as **"In Progress"** in the UI (pages exist as placeholders):

- Job moderation
- Categories management
- Audit logs (an `IAdminAction` TypeScript interface exists; there is no audit-log model or route yet)
- System settings

Other items noted in the code:

- The admin API does not yet offer admin account creation or role changes; admin accounts are provisioned by the seed script.
- `GET /jobs/status` is declared after `GET /jobs/:id` and is therefore shadowed by it.
- The admin Jobs page calls `/admin/jobs/:id/suspend` and `/unsuspend`, which are not defined in `admin.route.ts` (the server exposes `publish`, `reject` and `close`).

---

## Contributing

Contributions are welcome.

1. **Fork** the repository and create a branch from the default branch:
   ```bash
   git checkout -b feature/short-description
   ```
2. Follow the existing conventions: feature modules on the server (route → controller → service → repository → model, with a Zod validation file), and typed service wrappers plus TanStack Query on the client.
3. Validate all new request input with Zod and apply `authMiddleware` / `authorizeRoles` where appropriate.
4. Add or update tests for server logic and run `pnpm test` in `server/`; run `pnpm lint` and `pnpm build` in `client/`.
5. Never commit secrets or `.env` files.
6. Commit with clear messages, push your branch and open a **Pull Request** that describes the change, its motivation and how you tested it.

Please open an issue first for large changes or new features so the approach can be discussed.

---

## License

The server package declares the **ISC** license in `server/package.json`. A top-level `LICENSE` file was not found in the files reviewed — add one to the repository root to make the licensing terms explicit.

---

<div align="center">

Repository: [github.com/Surafel13/Job-Portal-Application](https://github.com/Surafel13/Job-Portal-Application)

</div>
