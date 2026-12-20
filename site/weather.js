export const WEATHER_API_BASE_URL = "https://api.weatherapi.com/v1/current.json";
export const NETWORK_ERROR_MESSAGE = "Network error — could not reach the weather service.";

export const CHIP_CITIES = Object.freeze([
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Pune",
  "Ahmedabad",
  "New York",
  "London",
]);

const MOOD_DEFINITIONS = Object.freeze({
  scorching: Object.freeze({
    emoji: "🔥",
    label: "Scorching Mode",
    advice: "Blazing hot — hydrate and stay indoors.",
    tone: "hot",
  }),
  freeze: Object.freeze({
    emoji: "🥶",
    label: "Freeze Frame",
    advice: "Bone-chilling cold — bundle up tight.",
    tone: "cold",
  }),
  blissful: Object.freeze({
    emoji: "😎",
    label: "Blissful & Breezy",
    advice: "Textbook perfect weather — go outside.",
    tone: "bliss",
  }),
  sticky: Object.freeze({
    emoji: "💦",
    label: "Sticky Situation",
    advice: "Heavy, humid air — expect some sweat.",
    tone: "humid",
  }),
  windy: Object.freeze({
    emoji: "🌪️",
    label: "Wild & Windy",
    advice: "Strong gusts — hold onto your hat.",
    tone: "wind",
  }),
  warm: Object.freeze({
    emoji: "☀️",
    label: "Warm & Sunny",
    advice: "Pleasant warmth, light layers work.",
    tone: "warm",
  }),
  cool: Object.freeze({
    emoji: "🧥",
    label: "Cool & Crisp",
    advice: "A light jacket will serve you well.",
    tone: "cool",
  }),
  mild: Object.freeze({
    emoji: "🙂",
    label: "Mild Mood",
    advice: "Nothing extreme — a balanced day ahead.",
    tone: "mild",
  }),
});

export function getMood(tempC, humidity, windKph) {
  const temp = Number(tempC);
  const hum = Number(humidity);
  const wind = Number(windKph);

  if (temp >= 36) return MOOD_DEFINITIONS.scorching;
  if (temp <= 8) return MOOD_DEFINITIONS.freeze;
  if (temp >= 20 && temp <= 28 && hum < 60 && wind < 15) return MOOD_DEFINITIONS.blissful;
  if (hum >= 80) return MOOD_DEFINITIONS.sticky;
  if (wind >= 30) return MOOD_DEFINITIONS.windy;
  if (temp > 28) return MOOD_DEFINITIONS.warm;
  if (temp < 20) return MOOD_DEFINITIONS.cool;
  return MOOD_DEFINITIONS.mild;
}

export function buildApiUrl(apiKey, city, baseUrl = WEATHER_API_BASE_URL) {
  const key = String(apiKey ?? "").trim();
  const query = String(city ?? "").trim();
  if (!key) throw new Error("A WeatherAPI key is required.");
  if (!query) throw new Error("A city is required.");

  const base = String(baseUrl || WEATHER_API_BASE_URL).replace(/\/+$/, "");
  return `${base}?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}`;
}

export function formatRegion(region, country) {
  return [region, country]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

export function formatLocalTime(localtime) {
  const value = String(localtime ?? "").trim();
  return `Local time: ${value || "—"}`;
}

export function roundTemperature(tempC) {
  const value = Number(tempC);
  return Number.isFinite(value) ? Math.round(value) : "—";
}

export function formatTemperature(tempC) {
  return `${roundTemperature(tempC)}°C`;
}

export function formatFeelsLike(tempC) {
  return `Feels like ${formatTemperature(tempC)}`;
}

export function formatHumidity(humidity) {
  return `${String(humidity ?? "—")}%`;
}

export function formatWind(windKph) {
  return `${String(windKph ?? "—")} kph`;
}

export function formatUv(uv) {
  return String(uv ?? "—");
}

export function toHttpsUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("http://")) return `https://${raw.slice("http://".length)}`;
  return raw;
}

export function formatJson(data, pretty = true) {
  return JSON.stringify(data, null, pretty ? 2 : 0);
}

export function isWeatherData(data) {
  return Boolean(data && !data.error && data.location && data.current);
}

export function formatWeather(data) {
  const location = data?.location ?? {};
  const current = data?.current ?? {};
  const condition = current?.condition ?? {};
  const city = String(location.name ?? "").trim() || "Unknown location";

  return {
    city,
    regionLine: formatRegion(location.region, location.country),
    localTimeLine: formatLocalTime(location.localtime),
    temperature: formatTemperature(current.temp_c),
    temperatureValue: String(roundTemperature(current.temp_c)),
    feelsLike: formatFeelsLike(current.feelslike_c),
    condition: String(condition.text ?? "").trim(),
    iconUrl: toHttpsUrl(condition.icon),
    mood: getMood(current.temp_c, current.humidity, current.wind_kph),
    humidity: formatHumidity(current.humidity),
    wind: formatWind(current.wind_kph),
    uv: formatUv(current.uv),
  };
}

export class WeatherRequestError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = "WeatherRequestError";
    this.kind = kind;
  }
}

export async function requestWeather({
  apiKey,
  city,
  baseUrl = WEATHER_API_BASE_URL,
  fetchImpl = globalThis.fetch,
  signal,
} = {}) {
  const url = buildApiUrl(apiKey, city, baseUrl);
  const options = {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json" },
  };
  if (signal) options.signal = signal;

  let response;
  try {
    response = await fetchImpl(url, options);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new WeatherRequestError("network", NETWORK_ERROR_MESSAGE);
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new WeatherRequestError("network", NETWORK_ERROR_MESSAGE);
  }

  const apiMessage =
    typeof data?.error?.message === "string" ? data.error.message.trim() : "";

  if (!response.ok || data?.error) {
    throw new WeatherRequestError(
      "api",
      apiMessage || "Unable to fetch weather for this location."
    );
  }

  if (!isWeatherData(data)) {
    throw new WeatherRequestError("api", "Unexpected response from the weather service.");
  }

  return data;
}
