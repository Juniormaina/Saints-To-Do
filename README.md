# Saints The Folio

Saints The Folio is a team-built task management web application. Each person signs
in to a private workspace, organizes work into lists, and tracks the tasks in
each one.

**Live app:** <https://saints-the-folio.onrender.com/>
##Demo video


https://github.com/user-attachments/assets/770f997d-5ab8-4628-b349-de3a65ebf9ee


**Contents:** [What was built](#what-was-built) ·
[Known issues](#known-issues) ·
[Stack and hosting](#stack-and-hosting) · [Architecture](#architecture) ·
[Run it locally](#run-it-locally) · [Configuration](#configuration) ·
[Tests](#tests-and-checks) · [Troubleshooting](#troubleshooting) ·
[Deployment](#deployment)

## What was built

- **Accounts:** email and password registration, login, logout, and seven-day
  sessions that survive a page reload. Passwords are 12–128 characters.
- **Lists:** create, rename and delete private lists, each showing its open-task
  count.
- **Tasks:** create, edit, complete, reopen and delete, with All, Open and Done
  filters and text search.
- **Safety:** every list and task is checked against the signed-in user, inputs
  are validated, deletes ask for confirmation, and login attempts are rate
  limited.
- **Limits:** 100 lists per user, 500 tasks per list, 100 characters per list
  name and 500 per task.
- **Delivery:** database migrations, a judge demo account seed, CI, and a Render
  Blueprint.

## Known issues

- There is no password reset or email verification.
- Login rate limits are kept in memory, so they reset when the server restarts
  and assume a single instance. Client detection behind Render's proxies
  (`TRUST_PROXY_HOPS`) has not been verified.
- The database connection is encrypted, but the Supabase server certificate is
  not verified.
- The free Render service sleeps when idle, so the first request can be slow.
- The web app has no automated UI tests.
- The judge account is shared, so its tasks may have been changed by others.

## Stack and hosting

| Area      | Technology                                       |
| --------- | ------------------------------------------------ |
| Frontend  | React 19, TypeScript, Vite, Tailwind CSS 4       |
| Backend   | NestJS 11 on Express 5, TypeScript, Zod          |
| Database  | PostgreSQL with Prisma ORM 7                     |
| Security  | Argon2id, HttpOnly session cookies, Helmet       |
| Tests     | Vitest, Supertest                                |
| Tooling   | npm workspaces, Oxlint, Prettier, Docker Compose |
| CI        | GitHub Actions                                   |
| Hosting   | Render web service (free plan, Frankfurt)        |
| Data host | Supabase PostgreSQL through the session pooler   |

## Architecture

### Production

One Node process serves both the web app and the API, so the browser uses a
single origin.

```mermaid
flowchart LR
  Browser -->|HTTPS| Render
  subgraph Render[Render web service]
    Nest[NestJS]
    Static[Built React app]
    Nest -->|page routes and assets| Static
  end
  Nest -->|/api with Prisma| DB[(Supabase PostgreSQL)]
  GitHub -->|deploy after CI passes| Render
```

### Local development

```mermaid
flowchart LR
  Browser --> Vite[Vite dev server :5173]
  Browser -->|/api with cookie| API[NestJS API :3000]
  API --> DB[(PostgreSQL :15432)]
```

### Request flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as Database
  B->>A: POST /api/auth/login
  A->>D: Find user and verify Argon2id hash
  A->>D: Store hashed session token
  A-->>B: HttpOnly session cookie
  B->>A: GET /api/lists (cookie)
  A->>D: Check session, read this user's lists
  A-->>B: Lists with open counts
```

### Data model

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ List : owns
  List ||--o{ Item : contains
  User {
    uuid id PK
    string email UK
    string passwordHash
  }
  Session {
    uuid id PK
    string tokenHash UK
    datetime expiresAt
  }
  List {
    uuid id PK
    string name
    uuid userId FK
  }
  Item {
    uuid id PK
    string text
    boolean isDone
    uuid listId FK
  }
```

The full API contract is in [apps/api/README.md](./apps/api/README.md), and
design notes are in [docs/architecture.md](./docs/architecture.md).

## Repository structure

```text
.
├── apps/
│   ├── api/                 # NestJS API, Prisma schema, migrations, tests
│   └── web/                 # React/Vite frontend
├── docker/                  # Creates the local test database
├── docs/                    # Architecture notes
├── packages/shared/         # Reserved for shared contracts
├── .github/                 # CI workflow and PR template
├── .env.example
├── docker-compose.yml
├── render.yaml              # Render Blueprint
├── CONTRIBUTING.md
└── README.md
```

## Team

| Contributor         | Responsibility                      |
| ------------------- | ----------------------------------- |
| Junior Antony Maina | Full-Stack Engineering Lead         |
| Sam Okello          | Backend Development                 |
| Allison Rwamba      | UI/UX and Frontend Development      |
| Namvula Hamisi      | Frontend Implementation and Testing |
| Innocent Mbedegwana | Quality Assurance and Documentation |

## Run it locally

### Requirements

- Node.js 20.19 or newer (22 LTS recommended) and npm 9 or newer.
- Git.
- Docker with the Compose plugin, or your own PostgreSQL server.
- An internet connection for the first install, which downloads Prisma engines.

### Setup

1. Clone and install:

   ```bash
   git clone https://github.com/Juniormaina/Saints-To-Do.git
   cd Saints-To-Do
   npm ci
   ```

2. Create the environment file. The example values work with the Docker
   database as they are.

   ```bash
   cp .env.example .env
   ```

   In Windows Command Prompt, use `copy .env.example .env`. The test and seed
   commands that set variables inline (`NAME=value command`) need a Unix-style
   shell such as Git Bash or WSL.

3. Start PostgreSQL:

   ```bash
   npm run db:up
   ```

   Without Docker, create two empty databases, `saints_todo` and
   `saints_todo_test`, and put their URLs in `DATABASE_URL` and
   `TEST_DATABASE_URL`.

4. Generate the Prisma client and apply the migrations:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

5. Start the API and the web app in two terminals:

   ```bash
   npm run dev:api
   ```

   ```bash
   npm run dev:web
   ```

6. Open <http://localhost:5173> and register an account. The API health check is
   at <http://localhost:3000/health>.

### Optional demo account

```bash
JUDGES_PASSWORD='choose-12-or-more-characters' npm run db:seed --workspace @saints/api
```

Then sign in as `judges@example.com` with that password.

## Configuration

All local settings live in the root `.env` file, which Git ignores.

| Variable            | Default                 | Purpose                                   |
| ------------------- | ----------------------- | ----------------------------------------- |
| `DATABASE_URL`      | Required                | Application database                      |
| `TEST_DATABASE_URL` | Required for tests      | Separate database, name ending in `_test` |
| `API_PORT`          | `3000`                  | API port (`PORT` overrides it)            |
| `WEB_ORIGIN`        | `http://localhost:5173` | The only origin allowed to change data    |
| `NODE_ENV`          | `development`           | `production` turns on Secure cookies      |
| `TRUST_PROXY_HOPS`  | `0`                     | Reverse proxies in front of the API       |
| `VITE_API_URL`      | See below               | Set only if the API is on another origin  |
| `JUDGES_PASSWORD`   | Unset                   | Used only by the seed command             |

Without `VITE_API_URL`, the web app calls `http://localhost:3000` in development
and its own origin in production.

## Commands

| Command             | What it does                        |
| ------------------- | ----------------------------------- |
| `npm run dev:api`   | API with reload                     |
| `npm run dev:web`   | Vite development server             |
| `npm run build`     | Production build of both apps       |
| `npm run db:studio` | Browse the database                 |
| `npm run db:down`   | Stop the database, keeping its data |
| `npm run format`    | Format with Prettier                |

## Tests and checks

With the database running:

```bash
npm run format:check
npm run lint
npm test            # API unit and end-to-end tests
npm run test:e2e    # end-to-end tests only
npm run build
```

The tests migrate and **erase data in** `TEST_DATABASE_URL`, so never point it at
data you want to keep. They cover authentication, ownership isolation, list and
task rules, rate limiting and web app serving. The web app has no automated UI
tests yet. CI also audits production dependencies and validates the Compose file.

## Troubleshooting

| Problem                          | What to do                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `ORIGIN_REJECTED` (403)          | Open the app at exactly `WEB_ORIGIN`; `127.0.0.1` and other ports count as different origins      |
| `Cannot find module` for Prisma  | Run `npm run db:generate`                                                                         |
| Port 15432 already in use        | Change the port in `docker-compose.yml` and both database URLs                                    |
| Test database does not exist     | It is created only with a new volume. `docker compose down -v` resets it and **deletes all data** |
| Too many authentication attempts | Wait 15 minutes, or restart the API                                                               |
| Web app cannot reach the server  | Check that `npm run dev:api` is running and `/health` responds                                    |

## Collaboration

Use `develop` for integration and create focused feature/fix branches from it.
Open reviewed pull requests targeting `develop`; promote release-ready changes
to `main` through a pull request. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for
the full workflow. Branch protection and required reviews must be enabled in
GitHub by a repository administrator.

## Deployment

`render.yaml` defines one web service that serves both the API and the web app,
backed by Supabase PostgreSQL.

1. In Supabase, create a project in an EU region close to Frankfurt. Under
   **Connect**, copy the **Session pooler** string (port 5432) and append
   `?uselibpqcompat=true&sslmode=require`. This encrypts the connection but does
   not verify the server certificate.
2. In Render, choose **New > Blueprint**, pick this repository and the `main`
   branch, and paste the string as `DATABASE_URL` when asked. `render.yaml` must
   already be on the branch you pick.
3. Each start applies pending migrations before the server boots. Check
   `/health`, then register an account on the service URL.

Render redeploys when CI checks pass. `WEB_ORIGIN` defaults to the Render URL;
set it if you add a custom domain. The free service sleeps when idle, so the
first request afterwards is slow. Production cookies use the `__Host-session`
name and require HTTPS. Never use local example credentials in production.

### Judge account

Seeding is a separate, manual step. From your own machine, after
`npm ci`, set `DATABASE_URL` to the production string and `JUDGES_PASSWORD` to a
12–128 character secret, then run:

```bash
cd apps/api
npx prisma generate
npx prisma db seed
```

The seed can be repeated: it upserts `judges@example.com`, hashes the supplied
password with Argon2id, and refreshes the `Judge's Demo List` with one completed
and one open item. Reseeding replaces the items in that demo list. Do not put
the password in source control or command history.
