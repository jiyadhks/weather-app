import test from "node:test";
import assert from "node:assert/strict";
import {
  CHIP_CITIES,
  NETWORK_ERROR_MESSAGE,
  WeatherRequestError,
  buildApiUrl,
  formatFeelsLike,
  formatJson,
  formatLocalTime,
  formatRegion,
  formatTemperature,
  formatWeather,
  getMood,
  requestWeather,
  toHttpsUrl,
} from "../site/weather.js";

const samplePayload = {
  location: {
    name: "Mumbai",
    region: "Maharashtra",
    country: "India",
    localtime: "2026-12-20 14:14",
  },
  current: {
    temp_c: 31.9,
    feelslike_c: 33.2,
    humidity: 34,
    wind_kph: 11.2,
    uv: 6,
    condition: {
      text: "Smoky haze",
      icon: "//cdn.weatherapi.com/weather/64x64/day/113.png",
    },
  },
};

test("all eight mood rules return the exact copy", () => {
  const cases = [
    [36, 50, 10, "🔥", "Scorching Mode", "Blazing hot — hydrate and stay indoors."],
    [8, 50, 10, "🥶", "Freeze Frame", "Bone-chilling cold — bundle up tight."],
    [24, 50, 10, "😎", "Blissful & Breezy", "Textbook perfect weather — go outside."],
    [24, 85, 10, "💦", "Sticky Situation", "Heavy, humid air — expect some sweat."],
    [24, 50, 30, "🌪️", "Wild & Windy", "Strong gusts — hold onto your hat."],
    [30, 50, 10, "☀️", "Warm & Sunny", "Pleasant warmth, light layers work."],
    [15, 50, 10, "🧥", "Cool & Crisp", "A light jacket will serve you well."],
    [25, 70, 20, "🙂", "Mild Mood", "Nothing extreme — a balanced day ahead."],
  ];

  for (const [temp, humidity, wind, emoji, label, advice] of cases) {
    const mood = getMood(temp, humidity, wind);
    assert.equal(mood.emoji, emoji);
    assert.equal(mood.label, label);
    assert.equal(mood.advice, advice);
  }
});

test("mood rules are checked top to bottom", () => {
  const cases = [
    [39, 90, 45, "Scorching Mode"],
    [7, 90, 45, "Freeze Frame"],
    [24, 90, 45, "Sticky Situation"],
    [24, 50, 45, "Wild & Windy"],
    [30, 85, 45, "Sticky Situation"],
    [30, 50, 45, "Wild & Windy"],
    [15, 85, 45, "Sticky Situation"],
    [15, 50, 45, "Wild & Windy"],
  ];

  for (const [temp, humidity, wind, expected] of cases) {
    assert.equal(getMood(temp, humidity, wind).label, expected);
  }
});

test("mood thresholds use the specified inclusive and exclusive bounds", () => {
  const cases = [
    [36, 50, 10, "Scorching Mode"],
    [35.9, 50, 10, "Warm & Sunny"],
    [8, 50, 10, "Freeze Frame"],
    [8.1, 50, 10, "Cool & Crisp"],
    [20, 50, 10, "Blissful & Breezy"],
    [28, 50, 10, "Blissful & Breezy"],
    [28.1, 50, 10, "Warm & Sunny"],
    [24, 59.9, 14.9, "Blissful & Breezy"],
    [24, 60, 10, "Mild Mood"],
    [24, 50, 15, "Mild Mood"],
    [24, 79.9, 10, "Mild Mood"],
    [24, 80, 10, "Sticky Situation"],
    [24, 50, 29.9, "Mild Mood"],
    [24, 50, 30, "Wild & Windy"],
    [19.9, 50, 10, "Cool & Crisp"],
    [20.1, 60, 10, "Mild Mood"],
  ];

  for (const [temp, humidity, wind, expected] of cases) {
    assert.equal(getMood(temp, humidity, wind).label, expected);
  }
});

test("mood uses unrounded values while the card shows rounded values", () => {
  assert.equal(getMood(35.6, 50, 10).label, "Warm & Sunny");
  assert.equal(formatTemperature(35.6), "36°C");

  assert.equal(getMood(8.4, 50, 10).label, "Cool & Crisp");
  assert.equal(formatTemperature(8.4), "8°C");

  assert.equal(getMood(19.6, 50, 10).label, "Cool & Crisp");
  assert.equal(formatTemperature(19.6), "20°C");
});

test("card fields are formatted from the WeatherAPI payload", () => {
  const view = formatWeather(samplePayload);

  assert.equal(view.city, "Mumbai");
  assert.equal(view.regionLine, "Maharashtra, India");
  assert.equal(view.localTimeLine, "Local time: 2026-12-20 14:14");
  assert.equal(view.temperature, "32°C");
  assert.equal(view.temperatureValue, "32");
  assert.equal(view.feelsLike, "Feels like 33°C");
  assert.equal(view.condition, "Smoky haze");
  assert.equal(view.mood.label, "Warm & Sunny");
  assert.equal(view.humidity, "34%");
  assert.equal(view.wind, "11.2 kph");
  assert.equal(view.uv, "6");
  assert.equal(view.iconUrl, "https://cdn.weatherapi.com/weather/64x64/day/113.png");
});

test("location parts skip blank values", () => {
  assert.equal(formatRegion("", "United Kingdom"), "United Kingdom");
  assert.equal(formatRegion("Maharashtra", ""), "Maharashtra");
  assert.equal(formatRegion("  Maharashtra ", " India "), "Maharashtra, India");
  assert.equal(formatRegion("  ", ""), "");
  assert.equal(formatLocalTime("2026-12-20 14:14"), "Local time: 2026-12-20 14:14");
});

test("temperature and icon helpers handle API values", () => {
  assert.equal(formatTemperature(31.9), "32°C");
  assert.equal(formatFeelsLike(33.2), "Feels like 33°C");
  assert.equal(toHttpsUrl("//cdn.weatherapi.com/a.png"), "https://cdn.weatherapi.com/a.png");
  assert.equal(toHttpsUrl("http://cdn.weatherapi.com/a.png"), "https://cdn.weatherapi.com/a.png");
});

test("the API URL trims and encodes the city", () => {
  assert.equal(
    buildApiUrl("test-key", "  New York  "),
    "https://api.weatherapi.com/v1/current.json?key=test-key&q=New%20York"
  );
  assert.throws(() => buildApiUrl("test-key", "   "), /city is required/i);
  assert.throws(() => buildApiUrl("", "Mumbai"), /key is required/i);
});

test("JSON is formatted with two spaces and minified on request", () => {
  const payload = { a: 1, b: [2, 3] };
  assert.equal(formatJson(payload, true), '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');
  assert.equal(formatJson(payload, false), '{"a":1,"b":[2,3]}');
  assert.doesNotMatch(formatJson(payload, false), /\s/);
});

test("chip cities are rendered in the specified order", () => {
  assert.deepEqual([...CHIP_CITIES], [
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
});

test("requestWeather performs a fresh GET and returns a valid payload", async () => {
  let captured;
  const controller = new AbortController();

  const data = await requestWeather({
    apiKey: "test-key",
    city: "Mumbai",
    signal: controller.signal,
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return { ok: true, json: async () => samplePayload };
    },
  });

  assert.equal(data, samplePayload);
  assert.equal(captured.url, "https://api.weatherapi.com/v1/current.json?key=test-key&q=Mumbai");
  assert.equal(captured.options.method, "GET");
  assert.equal(captured.options.cache, "no-store");
  assert.equal(captured.options.headers.Accept, "application/json");
  assert.equal(captured.options.signal, controller.signal);
});

test("requestWeather exposes the API's own error message", async () => {
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Atlantis",
      fetchImpl: async () => ({
        ok: false,
        json: async () => ({ error: { message: "No matching location found." } }),
      }),
    }),
    (error) =>
      error instanceof WeatherRequestError &&
      error.kind === "api" &&
      error.message === "No matching location found."
  );
});

test("requestWeather treats an error object on a 2xx response as an API error", async () => {
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Atlantis",
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ error: { message: "No matching location found." } }),
      }),
    }),
    (error) => error.kind === "api" && error.message === "No matching location found."
  );
});

test("requestWeather maps network failures to the exact network message", async () => {
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Mumbai",
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    }),
    (error) => error.kind === "network" && error.message === NETWORK_ERROR_MESSAGE
  );
});

test("requestWeather maps non-JSON responses to the network message", async () => {
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Mumbai",
      fetchImpl: async () => ({
        ok: true,
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      }),
    }),
    (error) => error.kind === "network" && error.message === NETWORK_ERROR_MESSAGE
  );
});

test("requestWeather preserves abort errors so stale requests can be ignored", async () => {
  const abortError = new DOMException("Aborted", "AbortError");
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Mumbai",
      fetchImpl: async () => {
        throw abortError;
      },
    }),
    (error) => error.name === "AbortError"
  );
});

test("requestWeather reports unexpected JSON payloads as API errors", async () => {
  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Mumbai",
      fetchImpl: async () => ({ ok: true, json: async () => ({ hello: "world" }) }),
    }),
    (error) => error.kind === "api" && error.message === "Unexpected response from the weather service."
  );

  await assert.rejects(
    requestWeather({
      apiKey: "test-key",
      city: "Mumbai",
      fetchImpl: async () => ({ ok: false, json: async () => ({}) }),
    }),
    (error) => error.kind === "api" && error.message === "Unable to fetch weather for this location."
  );
});
