// Wrapper für localStorage. Stille Failover, falls Browser localStorage blockiert.

const PREFIX = "msu:";

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (e) { /* ignore quota errors */ }
}

export function loadSchilderPool(klasse, defaultPool) {
  return new Set(readJSON(`pool:${klasse}`, defaultPool));
}

export function saveSchilderPool(klasse, set) {
  writeJSON(`pool:${klasse}`, [...set]);
}

export function loadLastSeed() {
  return readJSON("lastSeed", null);
}

export function saveLastSeed(seed) {
  writeJSON("lastSeed", seed);
}

export function loadSettings() {
  return readJSON("settings", { klasse: "beginner", schwierigkeit: "mittel" });
}

export function saveSettings(s) {
  writeJSON("settings", s);
}
