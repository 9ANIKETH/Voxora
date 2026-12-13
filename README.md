# Voxora — Open Neural Speech & Multilingual Voice Studio

![React](https://img.shields.io/badge/React-19-0d9488?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-0284c7?style=for-the-badge&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-059669?style=for-the-badge&logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Built--in-2563eb?style=for-the-badge&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ready-0891b2?style=for-the-badge&logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-Ready-4f46e5?style=for-the-badge&logo=kubernetes&logoColor=white)
![Access](https://img.shields.io/badge/Access-100%25%20Free-10b981?style=for-the-badge)

**Voxora** is an open, 100% free multilingual neural voice generator and speech studio. It supports **315 named neural voices** across **142 world locales** while preserving a consistent vocal style (**Same-Tone Lock**) and natural punctuation pacing (**NLP Prosody**).

[![Live Site](https://img.shields.io/badge/Live%20Demo-voxora.deyaniketh320.workers.dev-0d9488?style=for-the-badge&logo=cloudflare&logoColor=white)](https://voxora.deyaniketh320.workers.dev/)

---

## Live Preview

![Voxora Demo](docs/demo.gif)

---

## Key Features

- **315 Named Voices & 142 World Locales**: Clean actor names (`Aria`, `Madhur`, `Swara`, `Tanishaa`, `Bashkar`, `Nanami`, etc.) across Indian and global languages formatted via `Intl.DisplayNames`.
- **Same-Tone Lock**: 7 vocal cadence presets (`Neutral`, `Calm`, `Warm`, `Professional`, `Energetic`, `Dramatic`, `Cheerful`) plus manual Rate (`-40%` to `+40%`) and Pitch (`-40Hz` to `+40Hz`) sliders.
- **Interactive Hero NLP Preview**: Switch between `Female` / `Male` / `All` and any world language directly on the landing page with live waveform & NLP intent tagging.
- **Persistent SQLite History**: Every synthesized MP3 is stored in `voxora.db` via Node.js `node:sqlite` for instant replay, download, and deletion.
- **Hardened Security**: Sliding-window rate limiting, parameterized SQLite queries, XSS/SSML sanitization, strict CORS, CSP headers, `403` source/DB probe blocking, and zero-sourcemap builds.
- **Full-App Motion**: Branded page-open intro curtain, ambient floating nodes, scroll-triggered reveals, and Studio view transitions.

---

## Architecture

```mermaid
flowchart LR
  UI["React + Vite Frontend (src/App.jsx)"] -->|"REST /api/*"| API["Express Server (backend/server.js)"]
  API -->|"Prosody Deltas"| NLP["NLP Engine (backend/nlp.js)"]
  API -->|"Neural Synthesis"| TTS["msedge-tts Stream"]
  API -->|"Prepared Statements"| DB["SQLite (voxora.db / node:sqlite)"]
```

---

## Quick Start

### 1. Local (Node.js 24+)
```bash
npm install
npm run build
npm start
```
Open `http://127.0.0.1:5050/`.

### 2. Docker Compose
```bash
docker compose up --build -d
```

### 3. Kubernetes
```bash
docker build -t voxora:latest .
kubectl apply -f k8s/
```

---

## Documentation

- [Architecture & API Reference](docs/architecture.md)
- [Security Hardening Guide](docs/security.md)
- [Docker & Kubernetes Deployment](docs/deployment.md)
