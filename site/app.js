import {
  CHIP_CITIES,
  NETWORK_ERROR_MESSAGE,
  WEATHER_API_BASE_URL,
  WeatherRequestError,
  formatJson,
  formatWeather,
  requestWeather,
} from "./weather.js";

const runtimeConfig = window.SKYCRED_CONFIG ?? {};
const apiKey =
  typeof runtimeConfig.weatherApiKey === "string" ? runtimeConfig.weatherApiKey.trim() : "";
const apiBaseUrl =
  typeof runtimeConfig.apiBaseUrl === "string" && runtimeConfig.apiBaseUrl.trim()
    ? runtimeConfig.apiBaseUrl.trim()
    : WEATHER_API_BASE_URL;

const byId = (id) => document.getElementById(id);
const elements = {
  form: byId("search-form"),
  input: byId("city-input"),
  chips: byId("city-chips"),
  loadingState: byId("loading-state"),
  loadingText: byId("loading-text"),
  errorState: byId("error-state"),
  errorText: byId("error-text"),
  card: byId("weather-card"),
  city: byId("card-city"),
  region: byId("card-region"),
  localTime: byId("card-local-time"),
  icon: byId("card-icon"),
  condition: byId("card-condition"),
  temperatureValue: byId("temperature-value"),
  feelsLike: byId("card-feels-like"),
  moodPill: byId("mood-pill"),
  moodEmoji: byId("mood-emoji"),
  moodLabel: byId("mood-label"),
  moodAdvice: byId("mood-advice"),
  humidity: byId("stat-humidity"),
  wind: byId("stat-wind"),
  uv: byId("stat-uv"),
  jsonSection: byId("json-section"),
  tabFormatted: byId("tab-formatted"),
  tabRaw: byId("tab-raw"),
  panelFormatted: byId("panel-formatted"),
  panelRaw: byId("panel-raw"),
  jsonFormatted: byId("json-formatted"),
  jsonRaw: byId("json-raw"),
  copyFormatted: byId("copy-formatted"),
  copyFormattedLabel: byId("copy-formatted-label"),
  copyRaw: byId("copy-raw"),
  copyRawLabel: byId("copy-raw-label"),
};

let activeController = null;
let latestRequestId = 0;
const copyTimers = new Map();

const copyTargets = [
  { button: elements.copyFormatted, label: elements.copyFormattedLabel },
  { button: elements.copyRaw, label: elements.copyRawLabel },
];

function setActiveChip(city) {
  for (const chip of elements.chips.querySelectorAll(".chip")) {
    const isActive = Boolean(city) && chip.dataset.city === city;
    chip.classList.toggle("is-active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  }
}

function renderChips() {
  const fragment = document.createDocumentFragment();

  for (const city of CHIP_CITIES) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.city = city;
    chip.textContent = city;
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      elements.input.value = city;
      setActiveChip(city);
      fetchWeather(city);
    });
    fragment.append(chip);
  }

  elements.chips.append(fragment);
}

function beginLoading(city) {
  elements.card.hidden = true;
  elements.jsonSection.hidden = true;
  elements.errorState.hidden = true;
  elements.card.classList.remove("is-entering");
  elements.jsonSection.classList.remove("is-entering");
  elements.loadingText.textContent = `Fetching weather for ${city}…`;
  elements.loadingState.hidden = false;
}

function showError(message) {
  elements.loadingState.hidden = true;
  elements.card.hidden = true;
  elements.jsonSection.hidden = true;
  elements.errorText.textContent = message;
  elements.errorState.hidden = false;
}

function playEntrance(element) {
  element.classList.remove("is-entering");
  void element.offsetWidth;
  element.classList.add("is-entering");
}

function showSuccess(data) {
  const view = formatWeather(data);

  elements.city.textContent = view.city;
  elements.region.textContent = view.regionLine;
  elements.region.hidden = !view.regionLine;
  elements.localTime.textContent = view.localTimeLine;
  elements.temperatureValue.textContent = view.temperatureValue;
  elements.feelsLike.textContent = view.feelsLike;
  elements.condition.textContent = view.condition;
  elements.condition.hidden = !view.condition;

  if (view.iconUrl) {
    elements.icon.src = view.iconUrl;
    elements.icon.alt = view.condition ? `${view.condition} icon` : "Current weather condition";
    elements.icon.hidden = false;
  } else {
    elements.icon.removeAttribute("src");
    elements.icon.alt = "";
    elements.icon.hidden = true;
  }

  elements.moodPill.dataset.tone = view.mood.tone;
  elements.moodEmoji.textContent = view.mood.emoji;
  elements.moodLabel.textContent = view.mood.label;
  elements.moodAdvice.textContent = view.mood.advice;

  elements.humidity.textContent = view.humidity;
  elements.wind.textContent = view.wind;
  elements.uv.textContent = view.uv;

  elements.jsonFormatted.textContent = formatJson(data, true);
  elements.jsonRaw.textContent = formatJson(data, false);
  resetCopyButtons();
  selectTab("formatted");

  elements.loadingState.hidden = true;
  elements.errorState.hidden = true;
  elements.card.hidden = false;
  elements.jsonSection.hidden = false;
  playEntrance(elements.card);
  playEntrance(elements.jsonSection);
}

async function fetchWeather(city) {
  const query = String(city ?? "").trim();
  if (!query) return;

  if (activeController) activeController.abort();

  const controller = new AbortController();
  activeController = controller;
  const requestId = ++latestRequestId;
  beginLoading(query);

  if (!apiKey) {
    showError("Weather service is not configured. Add a WeatherAPI key during the build.");
    activeController = null;
    return;
  }

  try {
    const data = await requestWeather({
      apiKey,
      city: query,
      baseUrl: apiBaseUrl,
      signal: controller.signal,
    });
    if (requestId !== latestRequestId) return;
    showSuccess(data);
  } catch (error) {
    if (error?.name === "AbortError" || requestId !== latestRequestId) return;
    if (error instanceof WeatherRequestError) showError(error.message);
    else showError(NETWORK_ERROR_MESSAGE);
  } finally {
    if (activeController === controller) activeController = null;
  }
}

function resetCopyButtons() {
  for (const { button, label } of copyTargets) {
    const timer = copyTimers.get(button);
    if (timer) clearTimeout(timer);
    copyTimers.delete(button);
    button.classList.remove("is-copied", "is-error");
    label.textContent = "Copy";
  }
}

function legacyCopy(text) {
  const helper = document.createElement("textarea");
  helper.className = "clipboard-fallback";
  helper.value = text;
  helper.setAttribute("readonly", "");
  document.body.append(helper);

  try {
    helper.select();
    return document.execCommand("copy");
  } finally {
    helper.remove();
  }
}

async function flashCopy(button, label, text) {
  if (!text) return;

  let copied = false;
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      copied = true;
    } else {
      copied = legacyCopy(text);
    }
  } catch {
    try {
      copied = legacyCopy(text);
    } catch {
      copied = false;
    }
  }

  const previousTimer = copyTimers.get(button);
  if (previousTimer) clearTimeout(previousTimer);

  button.classList.remove("is-copied", "is-error");
  button.classList.add(copied ? "is-copied" : "is-error");
  label.textContent = copied ? "Copied!" : "Copy failed";

  const timer = setTimeout(() => {
    button.classList.remove("is-copied", "is-error");
    label.textContent = "Copy";
    copyTimers.delete(button);
  }, 1200);
  copyTimers.set(button, timer);
}

const tabs = [
  { key: "formatted", button: elements.tabFormatted, panel: elements.panelFormatted },
  { key: "raw", button: elements.tabRaw, panel: elements.panelRaw },
];

function selectTab(key, { focus = false } = {}) {
  for (const tab of tabs) {
    const selected = tab.key === key;
    tab.button.setAttribute("aria-selected", String(selected));
    tab.button.tabIndex = selected ? 0 : -1;
    tab.panel.hidden = !selected;
    if (selected && focus) tab.button.focus();
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.button.addEventListener("click", () => selectTab(tab.key));
  tab.button.addEventListener("keydown", (event) => {
    let nextIndex = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      selectTab(tabs[nextIndex].key, { focus: true });
    }
  });
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = elements.input.value.trim();
  if (!query) return;

  elements.input.value = query;
  setActiveChip(null);
  fetchWeather(query);
});

elements.input.addEventListener("input", () => setActiveChip(null));

elements.copyFormatted.addEventListener("click", () => {
  flashCopy(elements.copyFormatted, elements.copyFormattedLabel, elements.jsonFormatted.textContent ?? "");
});

elements.copyRaw.addEventListener("click", () => {
  flashCopy(elements.copyRaw, elements.copyRawLabel, elements.jsonRaw.textContent ?? "");
});

renderChips();
selectTab("formatted");
setActiveChip("Mumbai");
fetchWeather("Mumbai");
