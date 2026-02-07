# Simple Weather Web App

A small FastAPI app serving a plain HTML/CSS/JS weather client powered by Open-Meteo.

## Features
- No API keys required
- Location search with caching
- LocalStorage persistence
- Responsive layout

## Setup
1. Create a virtual environment and install dependencies.
2. Run the FastAPI app.

```bash
python -m venv .venv
source .venv/bin/activate
pip install fastapi uvicorn
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000 in your browser.

## Endpoints
- `GET /` serves the client
- `GET /health` basic health check
- `GET /config` non-secret config values

## Notes
- Data comes directly from Open-Meteo.
- Location and selected city are stored in localStorage.
