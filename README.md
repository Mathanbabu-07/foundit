# FoundIt — Phase 1 Foundation

AI-powered Lost and Found platform foundation built with a modular React + Vite frontend and an Express.js backend.

## Project Structure

```
Foundit/
├── client/   # React + Vite frontend (port 5173)
└── server/   # Node.js + Express backend (port 5000)
```

## Prerequisites

- Node.js 18+ (tested with Node 24)
- npm

## Running Locally

Open two separate terminals:

### 1. Start the Backend

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

The API runs at `http://localhost:5000`.
Health endpoint: `GET http://localhost:5000/api/health`

### 2. Start the Frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` and calls `VITE_API_BASE_URL/health` to display the live backend connection status.

## Phase 1 Scope

- Modular MVC + service-based Express architecture with Helmet, CORS, Morgan, JSON parsing, centralized error handling, and `GET /api/health`.
- React + Vite frontend with React Router, Axios instance, context-managed API health status, reusable UI components, and responsive landing page.
- No MongoDB connection, authentication, Cloudinary upload, or Gemini AI integration yet (reserved for later phases).
