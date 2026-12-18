# SmartLogi SDMS Frontend

Docker-first React and TypeScript frontend for the SmartLogi delivery management system.

## Start on Windows

1. Open Docker Desktop and wait for the Linux engine.
2. Open PowerShell in this directory (the directory containing Dockerfile and docker-compose.yml).
3. Start the frontend:

```powershell
docker compose up -d --build
docker compose logs -f frontend
```

The first launch installs dependencies using the package lock. Wait until Vite reports that it is ready, then open http://localhost:5173. Ctrl+C exits log following without stopping the detached container.

No Node.js or npm installation is needed on Windows. The development container includes them.

## Verify

```powershell
docker compose ps
docker compose exec frontend npm run build
docker compose exec frontend npm run lint
docker compose exec frontend npm test
```

## Dependencies and structure

- React, TypeScript, Vite and Tailwind CSS
- React Router, TanStack Query, React Hook Form, Lucide React and Recharts
- Vitest, React Testing Library and ESLint
- Docker Compose bind-mounts source code for hot reloading; a named volume stores Linux node_modules.

`src/pages/` contains the starter screen. `src/components/`, `src/features/` and `src/lib/` are reserved for the upcoming architecture and feature implementation. Tailwind and the @ import alias are already wired. shadcn/ui component initialization, navigation and API integration are planned for the next steps.

This starter does not yet implement the dashboard, CRUD pages, chatbot, authentication or backend proxy. The existing SmartLogi backend is unchanged.

## Install additional dependencies

```powershell
docker compose run --rm frontend npm install <package-name>
```

Commit package.json and package-lock.json after changes. The development container runs npm ci on startup. Do not commit node_modules, dist, or private environment files.

## Stop

```powershell
docker compose stop
```

This is a development Docker configuration, not a production web-server image.
