# Architecture & How Voxora Was Built

![Stack](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-0d9488?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Express%20%2B%20node%3Asqlite-0284c7?style=flat-square)
![TTS](https://img.shields.io/badge/Engine-msedge--tts-2563eb?style=flat-square)

## Project Structure

```text
tone/
├── backend/
│   ├── server.js          # Express server, security middleware, TTS & history endpoints
│   ├── db.js              # node:sqlite DatabaseSync schema & prepared statements
│   └── nlp.js             # Punctuation & intent prosody engine
├── src/
│   ├── main.jsx           # React entry + securityGuard initialization
│   ├── App.jsx            # Two-view app: Landing Page + Dedicated Speech Studio (#/studio)
│   ├── styles.css         # Teal-Cobalt theme, responsive breakpoints, hidden scrollbars, animations
│   └── utils/
│       ├── languages.js   # Intl.DisplayNames formatter, 315 actor name parser, presets, samples
│       └── securityGuard.js # Production console silencing, anti-copy & shortcut guard
├── k8s/                   # Kubernetes PVC, Deployment, Service, Ingress
├── Dockerfile             # Multi-stage Node 24 Alpine build
├── docker-compose.yml     # Container + persistent volume setup
├── vite.config.js         # Vite config (sourcemap: false)
└── index.html             # Vite HTML entry
```

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns server, TTS engine, and SQLite status. |
| `GET` | `/api/voices` | Returns all 315+ neural voices (cached in SQLite `voices_cache`). |
| `POST` | `/api/synthesize` | Synthesizes MP3 audio, saves clip + metadata to SQLite `generations`, returns `audio/mpeg`. |
| `GET` | `/api/history` | Lists the latest 50 saved generations from SQLite. |
| `GET` | `/api/history/:id/audio` | Streams a saved MP3 clip from SQLite. |
| `DELETE` | `/api/history/:id` | Deletes a saved clip from SQLite. |
