# Initial architecture

This repository starts as an npm-workspaces monorepo with separate frontend
and backend applications. The web client is a React/TypeScript Vite app; the
API is a NestJS/TypeScript app. PostgreSQL is the planned persistent store and
Prisma owns its schema and migrations.

The root `.env` file is the local configuration source. Its safe example is
tracked in `.env.example`; real credentials must stay local or in the selected
hosting platform's secret store. The API must enforce data ownership at the
server boundary when product routes are implemented.

The `packages/shared` directory is reserved for contracts that genuinely need
to be shared across applications. It is not an npm workspace until such
contracts exist, avoiding an empty package with no responsibility.

This is repository setup only. Authentication, authorization, domain models,
and deployment decisions remain future implementation work.
