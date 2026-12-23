# Architecture

Saints The Folio is an npm-workspaces monorepo with two applications:

- `apps/web`: a React and TypeScript app built with Vite and Tailwind CSS.
- `apps/api`: a NestJS and TypeScript API. Prisma owns the PostgreSQL schema and
  migrations.

## Runtime

In development, Vite serves the frontend on port 5173 and calls the API on port
3000, using CORS with credentials.

In production, one Node process does both jobs. The API serves the built files
from `apps/web/dist`, returns `index.html` for page routes, and handles `/api`
and `/health` itself. The browser therefore uses a single origin. The process
runs on Render and connects to Supabase PostgreSQL through the session pooler.

## Security boundaries

The API enforces data ownership on the server: the user ID comes only from the
session cookie. Sessions are stored as hashes, passwords are hashed with
Argon2id, and mutations are checked against the allowed origin. The rate limiter
keeps its counters in memory, so it assumes a single API instance.

## Configuration

The root `.env` file is the local configuration source. Its safe example is
tracked in `.env.example`; real credentials stay local or in the hosting
platform's secret store.

The `packages/shared` directory is reserved for contracts that need to be shared
across applications. It is not an npm workspace until such contracts exist. The
web app currently keeps its own copy of the API types in
`apps/web/src/lib/types.ts`.
