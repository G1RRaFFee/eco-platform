# Eco Platform for Waste Tracking

Full-stack project:
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: SQLite
- Infrastructure: Docker + Docker Compose + Nginx reverse proxy

## Features
- CRUD API for waste types and collection points.
- Users and disposal reports.
- Ecological contribution calculation per user (kg recycled, CO2 saved, reports count).
- Reward and achievements system for active users.
- Web client with:
  - collection point search,
  - platform statistics,
  - achievements dashboard,
  - report submission.

## Run with Docker

```bash
docker compose up --build
```

App will be available at:
- http://localhost

## Backend API (main routes)
- `GET /api/health`
- `GET|POST|PUT|DELETE /api/waste-types`
- `GET|POST|PUT|DELETE /api/collection-points`
- `GET|POST|PUT|DELETE /api/users`
- `GET /api/users/:id/contribution`
- `GET /api/users/:id/achievements`
- `GET|POST|DELETE /api/reports`
- `GET /api/achievements`
- `GET /api/stats/overview`

## Local development (without Docker)

Backend:
```bash
cd backend
npm install
npm run dev
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

In local mode configure `VITE_API_BASE` in frontend if needed.