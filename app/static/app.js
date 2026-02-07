const GEO_BASE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_BASE_URL = "https://api.open-meteo.com/v1/forecast";
const STORAGE_LOCATIONS_KEY = "weatherLocations";
const STORAGE_SELECTED_KEY = "weatherSelectedLocation";
const CACHE_TTL_MS = 10 * 60 * 1000;

const elements = {
  select: document.getElementById("locationSelect"),
  form: document.getElementById("addLocationForm"),
  input: document.getElementById("locationInput"),
  message: document.getElementById("locationMessage"),
  weatherLocation: document.getElementById("weatherLocation"),
  temperature: document.getElementById("temperature"),
  condition: document.getElementById("condition"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  error: document.getElementById("errorMessage"),
  statusPill: document.getElementById("statusPill"),
  timestamp: document.getElementById("timestamp"),
  addButton: document.getElementById("addLocationButton"),
};

const state = {
  locations: [],
  selectedLocationId: null,
  weatherByLocation: {},
  uiState: { status: "idle", message: "" },
};

function formatTimestamp(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function updateTimestamp() {
  elements.timestamp.textContent = `Updated ${formatTimestamp(new Date())}`;
}

function setUiState(status, message = "") {
  state.uiState = { status, message };
  elements.statusPill.textContent = status;
  elements.error.textContent = status === "error" ? message : "";
  elements.message.textContent = status === "error" ? "" : message;
  const isLoading = status === "loading";
  elements.select.disabled = isLoading;
  elements.input.disabled = isLoading;
  elements.addButton.disabled = isLoading;
}

function saveLocations() {
  localStorage.setItem(STORAGE_LOCATIONS_KEY, JSON.stringify(state.locations));
}

function saveSelectedLocation() {
  localStorage.setItem(STORAGE_SELECTED_KEY, state.selectedLocationId || "");
}

function loadLocations() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_LOCATIONS_KEY));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return [];
  }
}

function loadSelectedLocation() {
  const value = localStorage.getItem(STORAGE_SELECTED_KEY);
  return value || null;
}

function renderLocations() {
  elements.select.innerHTML = "";
  state.locations.forEach((location) => {
    const option = document.createElement("option");
    option.value = location.id;
    option.textContent = location.name;
    elements.select.appendChild(option);
  });
  if (state.selectedLocationId) {
    elements.select.value = state.selectedLocationId;
  }
}

function renderWeather(data) {
  if (!data) {
    elements.temperature.textContent = "--";
    elements.condition.textContent = "--";
    elements.humidity.textContent = "--";
    elements.wind.textContent = "--";
    return;
  }
  elements.temperature.textContent = `${Math.round(data.temperature)}°C`;
  elements.condition.textContent = data.conditionLabel;
  elements.humidity.textContent = `${data.humidity}%`;
  elements.wind.textContent = `${Math.round(data.windSpeed)} km/h`;
}

function renderSelectedLocation() {
  const location = getSelectedLocation();
  elements.weatherLocation.textContent = location ? location.name : "--";
}

function getSelectedLocation() {
  return state.locations.find((loc) => loc.id === state.selectedLocationId) || null;
}

function mapWeatherCode(code) {
  const mapping = {
    0: "Clear",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Rain showers",
    95: "Thunderstorm",
  };
  return mapping[code] || "Mixed";
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Network error");
  }
  return response.json();
}

async function geocodeLocation(query) {
  const url = `${GEO_BASE_URL}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
  const data = await fetchJson(url);
  if (!data.results || data.results.length === 0) {
    return null;
  }
  const result = data.results[0];
  return {
    id: `${result.latitude}-${result.longitude}`,
    name: `${result.name}, ${result.country_code}`,
    latitude: result.latitude,
    longitude: result.longitude,
  };
}

async function fetchWeather(latitude, longitude) {
  const url = `${WEATHER_BASE_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
  const data = await fetchJson(url);
  if (!data.current) {
    throw new Error("Weather unavailable");
  }
  return {
    temperature: data.current.temperature_2m,
    humidity: data.current.relative_humidity_2m,
    windSpeed: data.current.wind_speed_10m,
    conditionLabel: mapWeatherCode(data.current.weather_code),
  };
}

async function fetchWeatherForSelected(force = false) {
  const location = getSelectedLocation();
  if (!location) {
    setUiState("error", "No location selected");
    renderWeather(null);
    return;
  }

  const cached = state.weatherByLocation[location.id];
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    renderWeather(cached.data);
    updateTimestamp();
    setUiState("idle", "Loaded from cache");
    return;
  }

  setUiState("loading", "Fetching weather...");
  try {
    const data = await fetchWeather(location.latitude, location.longitude);
    state.weatherByLocation[location.id] = {
      data,
      fetchedAt: Date.now(),
    };
    renderWeather(data);
    updateTimestamp();
    setUiState("idle", "Updated just now");
  } catch (error) {
    renderWeather(null);
    setUiState("error", "Failed to fetch weather");
  }
}

async function bootstrap() {
  state.locations = loadLocations();
  state.selectedLocationId = loadSelectedLocation();

  if (state.locations.length === 0) {
    setUiState("loading", "Setting up default location...");
    try {
      const defaultLocation = await geocodeLocation("Erfurt");
      if (!defaultLocation) {
        throw new Error("Default location not found");
      }
      state.locations = [defaultLocation];
      state.selectedLocationId = defaultLocation.id;
      saveLocations();
      saveSelectedLocation();
    } catch (error) {
      setUiState("error", "Default location not found");
    }
  }

  if (!state.selectedLocationId && state.locations.length > 0) {
    state.selectedLocationId = state.locations[0].id;
    saveSelectedLocation();
  }

  renderLocations();
  renderSelectedLocation();
  await fetchWeatherForSelected();
}

function addLocationHandlers() {
  elements.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = elements.input.value.trim();
    if (!query) {
      elements.message.textContent = "Enter a city name.";
      return;
    }

    setUiState("loading", "Finding location...");
    try {
      const location = await geocodeLocation(query);
      if (!location) {
        setUiState("idle", "Location not found.");
        return;
      }

      const existing = state.locations.find((item) => item.id === location.id);
      if (!existing) {
        state.locations.push(location);
        saveLocations();
      }
      state.selectedLocationId = location.id;
      saveSelectedLocation();
      elements.input.value = "";
      renderLocations();
      renderSelectedLocation();
      await fetchWeatherForSelected(true);
    } catch (error) {
      setUiState("error", "Unable to add location");
    }
  });

  elements.select.addEventListener("change", async (event) => {
    state.selectedLocationId = event.target.value;
    saveSelectedLocation();
    renderSelectedLocation();
    await fetchWeatherForSelected();
  });
}

bootstrap();
addLocationHandlers();
