# PPDK teacher dashboard (Member 5)

## Run (Node 18+)
Demo without a database: `npm start`, open http://localhost:3000, log in as `teacher` / `demo123`.

With PostgreSQL:
    npm install
    createdb ppdk
    export DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/ppdk
    npm run seed      # WARNING: drops and recreates the four tables
    npm start
Tests: `npm test`

## Layers
client/ (UI) -> server/server.js (API) -> teacher_dashboard_service.js (logic) -> repository.js (data) -> db/

## Quality attributes and evidence
| Attribute | Decision | Evidence to show |
|---|---|---|
| Security | Teacher token, hashed password, parameterised SQL | 401 without login (test) |
| Performance (API) | Small layered service | Test timing (in-memory), Server-Timing header |
| Reliability | Screen keeps last data; UUID stops duplicate sync | Stop server, press Refresh; duplicate test |
| Modifiability | Storage isolated in repository.js | Switch memory/PostgreSQL by one variable |
| Usability | Large controls, numbers beside every bar | Screenshot, keyboard walkthrough |

The <100 ms child feedback target belongs to the tablet app, not this API.

## Sync contract for Member 4
POST /api/attempts, header `x-device-key: demo-tablet`
JSON: id (UUID), child_id, activity, correct, mistakes, seconds, points, done_at (ISO date)

## Demo video (about 3 minutes)
1. Log in with a wrong then a right password.
2. Show charts, download CSV, print to PDF.
3. Add a lesson plan.
4. Send an attempt twice; it counts once.
5. Stop the server, press Refresh; data stays on screen.
6. Run npm test.

## Prototype limits
No HTTPS, rate limiting, or per-teacher class restriction. Sessions reset on restart.
