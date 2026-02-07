# Implementation Plan: Simple Weather Web App

## Assumptions

- Use a no-key public API (Open-Meteo) for both geocoding and current weather to keep local setup minimal.
- Store only non-sensitive defaults in the backend (e.g., default city name).
- Keep the frontend as plain HTML/CSS/JS for simplicity; no build step required.

## Architecture Overview

- Client (browser)
  - Owns UI, state, and persistence (localStorage).
  - Performs all data fetching directly from a public weather API over HTTPS.
  - Handles loading, error, and not-found states.
- Server (FastAPI)
  - Serves static assets (index.html, styles.css, app.js).
  - Optional endpoints: GET /health, GET /config (non-secret values only).

## API Choice and Rationale

- Primary: Open-Meteo (no API key required)
  - Geocoding: <https://geocoding-api.open-meteo.com/v1/search>
  - Weather: <https://api.open-meteo.com/v1/forecast>
  - Pros: No keys, fast setup, works locally, HTTPS.
- Optional alternative (key-based): OpenWeatherMap
  - If used, document a local-dev approach (e.g., set a dev key in a local .env and inject it at build time, or keep in a non-committed config file). Do NOT proxy requests through backend.

## Data Model and UI Flow

- Client state
  - locations: [{ id, name, latitude, longitude }]
  - selectedLocationId
  - weatherByLocation: { [id]: { data, fetchedAt } }
  - uiState: { status: "idle" | "loading" | "error", message }
- Flow
  - First load:
    - Read localStorage. If empty, geocode "Erfurt" and store result as the initial location.
  - Select location:
    - Set selectedLocationId and fetch weather for its coordinates (unless cached and fresh).
  - Add location:
    - Geocode user input. If found, save location, select it, fetch weather.
    - If not found, show "Location not found".
  - Persist on change:
    - Save locations and selectedLocationId to localStorage.

## Milestones (Small, Testable Steps)

1. Scaffold FastAPI app and static serving
   - Create app/main.py and static/ with a simple index page.
   - Add GET /health.
2. Build responsive UI skeleton
   - Header, location list/select, add-location form, weather card.
   - Mobile-first CSS layout.
3. Implement client-side weather fetch (hardcoded Erfurt coords)
   - Fetch current temperature, humidity, conditions.
   - Render success state.
4. Add loading and error states
   - Disable inputs while loading.
   - Show error messages inline.
5. Add geocoding and add-location flow
   - Convert city name to coordinates.
   - Handle not-found state.
6. Implement localStorage persistence
   - Persist locations and selectedLocationId.
   - Restore on load.
7. Add location switching and caching
   - Switch location triggers fetch.
   - Cache weather for 10 minutes to reduce calls.
8. Polish UX and docs
   - Empty states, validation, and accessibility tweaks.
   - Add README with setup and usage.
   - Add docstrings for backend functions/classes.
   - Add lightweight tests.

## File/Folder Structure

- app/
  - main.py
  - static/
    - index.html
    - styles.css
    - app.js
- README.md
- AGENTS.md

## Key Implementation Details

- FastAPI static serving
  - Mount StaticFiles at /static
  - Serve index.html at /
- Client fetch pseudocode

```javascript
// Load initial state
locations = loadLocationsFromStorage();
selectedId = loadSelectedId();

if (locations.length === 0) {
  location = await geocode("Erfurt");
  if (location) {
    locations = [location];
    selectedId = location.id;
    saveLocations(locations);
    saveSelectedId(selectedId);
  } else {
    setError("Default location not found");
  }
}

render();
await fetchWeatherForSelected();

async function fetchWeatherForSelected() {
  setLoading(true);
  try {
    const loc = getSelectedLocation();
    if (!loc) throw new Error("No location selected");

    const cached = weatherByLocation[loc.id];
    if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
      renderWithWeather(cached.data);
      return;
    }

    const data = await fetchCurrentWeather(loc.latitude, loc.longitude);
    weatherByLocation[loc.id] = { data, fetchedAt: Date.now() };
    renderWithWeather(data);
  } catch (err) {
    setError(err.message || "Failed to fetch weather");
  } finally {
    setLoading(false);
  }
}
```

## Testing Checklist

- Manual
  - First load shows Erfurt by default.
  - Add valid city (e.g., Berlin) and it appears in list.
  - Add invalid city -> "Location not found".
  - Refresh page -> locations persist.
  - Switch locations -> weather updates.
  - Offline or API down -> error state appears.
- Lightweight automated ideas
  - Unit test: weather code -> condition label mapping.
  - Unit test: localStorage load/save helpers.
  - Basic integration test: add location flow (headless browser if desired).

## Common Pitfalls and How to Avoid Them

- CORS issues: Use public APIs that allow browser requests (Open-Meteo).
- API overuse: Implement caching and avoid refetching on every render.
- Not-found handling: Check geocoding results length before using.
- Local storage corruption: Guard JSON.parse with try/catch and reset on failure.
- UI flicker: Maintain clear loading state and disable controls during fetch.
- Mixed content: Always use HTTPS for API endpoints.
