import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
const appFiles = ["index.html", "styles.css", "app.js", "weather.js", "favicon.svg"];

async function loadLocalEnv() {
  let contents = "";
  try {
    contents = await readFile(envPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  for (const line of contents.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;

    const [, name, rawValue] = match;
    if (Object.prototype.hasOwnProperty.call(process.env, name)) continue;

    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[name] = value;
  }
}

await loadLocalEnv();

const weatherApiKey = (process.env.WEATHERAPI_KEY ?? "").trim();
if (!weatherApiKey || weatherApiKey === "your_weatherapi_key_here") {
  console.error("WEATHERAPI_KEY is missing. Add it to .env or the Vercel project environment.");
  process.exit(1);
}

const distDirectory = path.join(root, "dist");
await rm(distDirectory, { recursive: true, force: true });
await mkdir(distDirectory, { recursive: true });

for (const file of appFiles) {
  await cp(path.join(root, "site", file), path.join(distDirectory, file));
}

const runtimeConfig = {
  weatherApiKey,
  apiBaseUrl: "https://api.weatherapi.com/v1/current.json",
};
const configSource = `window.SKYCRED_CONFIG = Object.freeze(${JSON.stringify(runtimeConfig, null, 2)});\n`;
await writeFile(path.join(distDirectory, "config.js"), configSource, "utf8");

console.log(`Built dist/ with ${appFiles.length} app files plus config.js.`);
