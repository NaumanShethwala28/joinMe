# Together

Together helps people find a companion for the plans they would rather not do alone. The project has two independently installable applications: a React + TypeScript frontend and an Express + TypeScript backend that uses MongoDB directly through the official MongoDB Node.js driver.

## What works

- Responsive activity discovery with search, category, gender-preference, and sort controls.
- Email/password sign-up and login with bcrypt password hashing, rate-limited auth endpoints, and signed JWT sessions.
- Activity creation, public browsing, and host/join request management.
- Mutual companion-preference checks before a request can be sent or accepted.
- Authenticated Socket.IO notifications for join-request updates, and accepted-request-only chat rooms and message APIs.
- MongoDB collections and indexes for users, activities, join requests, chat messages, and reviews.
- Sample activities and demo accounts seeded for local development.

The client uses a small set of sample listings if the API is unavailable so the discovery experience remains previewable before local setup.

## Run locally

Requirements: Node.js 20+ and MongoDB. MongoDB Atlas or a local MongoDB server can be used; transactions and a replica set are not required.

1. Copy `backend/.env.example` to `backend/.env` and set a unique `JWT_SECRET` with at least 32 characters, `MONGODB_URI`, and optionally `MONGODB_DATABASE`. Use the connection string supplied by Atlas for a hosted cluster.
2. Install backend dependencies and set up MongoDB indexes:

   ```sh
   cd backend
   npm install
   npm run db:indexes
   ```

   The backend creates its collections as needed and ensures indexes at startup. The explicit index command is optional.

3. Optionally add sample accounts and listings from the `backend` directory:

   ```sh
   npm run db:seed
   ```

   Seeded accounts use `maya@example.com`, `leo@example.com`, or `sophie@example.com` with password `Together123!`. Change these credentials or remove the seed data before deploying.

4. In a separate terminal, install and start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

   The frontend runs on `http://localhost:5173`; the API runs on `http://localhost:4000`. You can also install root dependencies and run `npm run dev` from the repository root to start both apps together.

Run matching tests with `npm test` from `backend`, or `npm test` from the repository root. Set `VITE_API_URL` in the frontend environment to override the default API URL. Set `CLIENT_ORIGIN` and `PORT` in the backend environment for deployment.

`frontend/` and `backend/` each have their own `package.json` and can be installed, built, tested, and deployed independently. The root package contains optional convenience scripts only.

## API outline

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/activities` (supports `search`, `category`, `city`, `startsAfter`, and `startsBefore`)
- `POST /api/activities`, `GET /api/activities/mine/hosted`, `GET /api/activities/mine/requests`
- `POST /api/activities/:activityId/requests`
- `GET /api/activities/:activityId/requests`, `PATCH /api/activities/requests/:requestId`
- `GET /api/activities/:activityId/messages`, `POST /api/activities/:activityId/messages`
- Socket.IO events: authenticated `join_activity`, `message`, and `notification`

Activity locations open via their address in the listing; a Google Maps API key is not required for the MVP. Reviews, profile-image cloud storage, maps embedding, and emergency-contact workflows are represented as next steps rather than configured third-party services.

## Safety notes

Passwords are hashed and protected API routes require a JWT. Companion requests enforce both participants' gender preferences on creation and again before acceptance. Chat access is limited to accepted requests. Use HTTPS, configure secret rotation and durable storage, and complete operational safety/reporting and account-verification workflows before inviting real users.
