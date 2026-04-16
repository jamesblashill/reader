# Reading

A self-hosted document library for organizing and reading files. Upload documents into a folder hierarchy, view them in-app, and send them to an e-reader via the Crosspoint integration.

## Stack

- **Frontend:** React + TypeScript + Vite, [Mantine](https://mantine.dev/) UI, TipTap editor
- **Backend:** Express + TypeScript, SQLite via `better-sqlite3`
- **Monorepo:** npm workspaces

## Getting started

**Prerequisites:** Node.js 18+

```bash
npm install
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:3001

## Project structure

```
reading/
├── client/        # React + Vite frontend
│   └── src/
│       ├── pages/ # Route-level components
│       └── types/ # Shared TypeScript types
├── server/        # Express backend
│   └── src/
│       ├── routes/  # API route handlers
│       ├── db.ts    # SQLite schema & connection
│       └── index.ts # Server entry point
└── data/          # Created at runtime — SQLite DB and uploaded files (gitignored)
```

## API

| Method | Path | Description |
|--------|------|-------------|
| GET/POST/DELETE | `/api/folders` | Folder CRUD |
| GET/POST/DELETE | `/api/documents` | Document CRUD + file upload |
| GET/PUT | `/api/settings` | App settings |
| POST | `/api/crosspoint` | Send document to e-reader |

## License

MIT — see [LICENSE](LICENSE).
