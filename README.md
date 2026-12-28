# MEDICORE

Healthcare, intelligently connected.

**Agents:** start at [`AGENTS.md`](AGENTS.md) and [`docs/README.md`](docs/README.md).

## Stack

- **UI:** shadcn/ui (Button, Card, …), **atomic design** (`atoms` / `molecules` / `organisms` / `ui`)
- **Forms:** React Hook Form + Zod (`src/hooks/use-zod-form.ts`)
- **Server state:** TanStack Query (`AppProviders`)
- **Client state:** Zustand (`src/stores/ui-store.ts`)
- **Tables:** TanStack Table via `BaseTable` (`src/components/molecules/base-table.tsx`)
- **Icons / motion / money:** Lucide, Framer Motion, `decimal.js` (`src/utilities/money.ts`)
- **Brand palette only:** teal, cyan, blue, navy, white, and red `#B3453F` for destructive actions (`src/index.css`)

## Development

```bash
npm install
docker compose up -d
npm run db:migrate
npm run dev:api   # terminal 1 — API :3000
npm run dev       # terminal 2 — UI :5173
```

See [`docs/usage/00-access.md`](docs/usage/00-access.md) for the local smoke flow (Phases 1–4 baseline).

Open [http://localhost:5173](http://localhost:5173).

```bash
npm run build
npm run preview
```

If Homebrew `node` fails with `simdjson` / `dyld`, link Node 22:

```bash
brew reinstall simdjson
brew link --overwrite --force node@22
```