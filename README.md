# CareSync

CareSync is a healthcare appointment platform connecting patients with verified specialists. This repository contains the Next.js frontend in `web/` and the Express API in `api/`.

The project is under phased implementation. See `docs/plan.md` for the approved architecture and delivery phases, and `AGENTS.md` plus `docs/requirements.md` for the governing requirements.

## Prerequisites

- Node.js 22
- pnpm 10
- MongoDB Atlas connection string for local API health checks

## Local development

```bash
pnpm install
```

Create `api/.env` from `api/.env.example` and `web/.env` from `web/.env.example`, then run each application in its own terminal:

```bash
pnpm dev:api
pnpm dev:web
```

The web app runs at `http://localhost:3000` and proxies `/api/*` to `http://localhost:4000` by default.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
```
