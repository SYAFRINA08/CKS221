# PPDK Learning System (CKS221, Group 29)

A learning website for children with special needs at PPDK, with a dashboard for teachers.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```
cd MODULES
npm install
npm start
```

Open http://localhost:3000. Everything runs on this one address.

To run the dashboard tests: `npm test`

## Demo accounts

| Role | User | PIN / password |
|---|---|---|
| Student | Ahmad | 1234 |
| Student | Khadijah | 2345 |
| Student | Steve | 3456 |
| Teacher | Teacher01 | teacher4567 |

These are made-up accounts for the demonstration only.

## Modules

| Module | Front end | Server |
|---|---|---|
| User & Access | `user_access` | `user_access_service` (also starts the server) |
| Game Engine | `game_engine` | `game_engine_service` |
| Feedback & Reward | `feedback_reward` | `feedback_reward_service` (runs in the browser, so feedback is instant) |
| Progress Tracker | `progress_tracker` | `progress_tracker_service` |
| Teacher Dashboard | `teacher_dashboard` | `teacher_dashboard_service` |
| Offline pages | `pwa` | |

## Quality attributes and how to show them

| Quality | How it is built | How to show it |
|---|---|---|
| Usability / accessibility | Picture and PIN login, large buttons, high contrast, dark theme, calm view, read aloud, sound on/off. Settings are kept for each child. No penalty for a wrong answer. | Set Dark Theme as Ahmad, then log in as Khadijah: her screen is not changed. |
| Performance | Feedback is made in the browser. Sounds are loaded before play. | Open the browser console and answer a question: `[QA4 Latency]` shows the milliseconds. |
| Offline resilience | Results are saved in the browser first, then sent. Pages and lessons have an offline copy. | Open the game, set Network to Offline in DevTools, reload, finish an activity, go online: the badge changes to Synced. |
| Security | Hashed passwords, server sessions, role checks on every request, a one-minute wait after 5 wrong tries. A child can only save their own results. | Log in as a student and open `/api/teacher/lessons`: Access denied. |
| Modularity / extensibility | Each module has its own folder. New activities are data, not code. | Add an activity to `game_engine/activities.json`, or make a lesson in the dashboard: it appears in the game. |

## Differences from the Assignment 1 design

| Design | Prototype | Reason |
|---|---|---|
| SQLite on the tablet | IndexedDB | It is the database built into web browsers. |
| PostgreSQL on the server | JSON files in `progress_tracker_service` | No database installation is needed to run the demonstration. |
| Tablet app over the network | `localhost` | Browsers allow offline pages only on `localhost` or `https`. |
