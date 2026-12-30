# PPDK Learning System

## System Architecture

The system uses a Modular Monolith Architecture
with a single Express.js back-end server.

## Modules

- User Access
- Game Engine
- Feedback and Reward
- Progress Tracker
- Teacher Dashboard

## Installation

1. Install Node.js.
2. Open the project in Visual Studio Code.
3. Open a terminal in the MODULES folder.

```bash
npm ci
npm start
```

4. Open http://localhost:3000.

## Security

- Role-Based Access Control (RBAC)
- Password and PIN hashing
- Server-side session management
- Login rate limiting
- Progress record ownership validation

## Accessibility

- High Contrast
- Dark Theme
- Calm View
- Text-to-Speech

## Current Limitations

- PostgreSQL integration is pending.
- Offline progress currently uses IndexedDB.
- Full PWA support is pending.
- Feedback and Reward integration requires testing.# CKS221