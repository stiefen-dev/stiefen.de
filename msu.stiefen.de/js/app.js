// Entry-Point: bindet UI an Generator + Storage.

import { loadDaten } from "./data-loader.js";
import { generateParcours } from "./generator.js";
import { randomSeed } from "./rng.js";
import { renderSchilderGrid, renderSchilderListe } from "./renderer.js";
import {
  loadSchilderPool, saveSchilderPool,
  loadSettings, saveSettings,
  saveLastSeed,
} from "./storage.js";

const KLASSEN_LABELS = {
  beginner: "RO-Beginner",
  klasse1: "RO-1",
  klasse2: "RO-2",
  klasse3: "RO-3",
  senior: "RO-Senior",
};

const state = {
  daten: null,
  parcours: null,
};

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return [...document.querySelectorAll(sel)]; }

function getDefaultPool(klasse) {
  return state.daten.schilder.schilder
    .filter(s => (s.klassen || []).includes(klasse))
    .map(s => s.nummer);
}

function parseUrl() {
  const p = new URLSearchParams(location.search);
  return {
    klasse: p.get("klasse"),
    schwierigkeit: p.get("schwierigkeit"),
    seed: p.get("seed"),
    anzahl: p.get("anzahl"),
  };
}

function updateUrl(klasse, schwierigkeit, seed, anzahl) {
  const p = new URLSearchParams();
  p.set("klasse", klasse);
  p.set("schwierigkeit", schwierigkeit);
  p.set("seed", seed);
  if (anzahl) p.set("anzahl", anzahl);
  history.replaceState(null, "", `?${p}`);
}

function syncStationenRange() {
  const klasse = $("#klasse").value;
  const def = state.daten.klassen[klasse];
  const inp = $("#anzahl");
  inp.min = def.min_stationen;
  inp.max = def.max_stationen;
  inp.placeholder = `${def.min_stationen}–${def.max_stationen}`;
  $("#anzahl-range").textContent = `${def.min_stationen}–${def.max_stationen}`;
  const cur = parseInt(inp.value, 10);
  if (!cur || cur < def.min_stationen || cur > def.max_stationen) {
    inp.value = "";
  }
}

function renderUI() {
  const klasse = $("#klasse").value;
  const schwierigkeit = $$('input[name="schwierigkeit"]:checked')[0]?.value || "mittel";
  const seed = $("#seed").value.trim() || randomSeed();
  $("#seed").value = seed;
  const anzahlRaw = parseInt($("#anzahl").value, 10);
  const anzahl = Number.isFinite(anzahlRaw) ? anzahlRaw : null;

  const pool = loadSchilderPool(klasse, getDefaultPool(klasse));
  const ergebnis = generateParcours({
    klasse, schwierigkeit, seed, anzahl,
    schilderPool: pool,
    daten: state.daten,
  });
  state.parcours = ergebnis;

  $("#meta-klasse").textContent = KLASSEN_LABELS[klasse] || klasse;
  $("#meta-schwierigkeit").textContent = schwierigkeit;
  $("#meta-stationen").textContent = ergebnis.stationen.filter(s => s.kategorie !== "start" && s.kategorie !== "ziel").length;
  $("#meta-seed").textContent = seed;
  $("#meta-datum").textContent = new Date().toLocaleDateString("de-DE");

  $("#parcours-content").innerHTML = renderSchilderGrid(ergebnis.stationen);
  $("#schilderliste").innerHTML = renderSchilderListe(ergebnis.stationen);

  const warnBox = $("#warnungen");
  if (ergebnis.warnungen.length > 0) {
    warnBox.innerHTML = `<strong>Hinweise:</strong><ul>${ergebnis.warnungen.map(w => `<li>${escapeHtml(w)}</li>`).join("")}</ul>`;
    warnBox.style.display = "block";
  } else {
    warnBox.style.display = "none";
  }

  saveLastSeed(seed);
  saveSettings({ klasse, schwierigkeit });
  updateUrl(klasse, schwierigkeit, seed, anzahl);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function neuerSeed() {
  $("#seed").value = randomSeed();
  renderUI();
}

function neuGenerieren() {
  renderUI();
}

function druckenAlsPDF() {
  window.print();
}

// --- Settings-Modal ---
function openSettings() {
  const klasse = $("#klasse").value;
  const aktiv = loadSchilderPool(klasse, getDefaultPool(klasse));

  // Gruppiere Schilder nach Klassen-Präfix
  const gruppen = { Zusatzschilder: [], Beginner: [], "Klasse 1": [], "Klasse 2": [], "Klasse 3": [] };
  for (const s of state.daten.schilder.schilder) {
    if (!(s.klassen || []).includes(klasse)) continue;
    if (s.kategorie === "start" || s.kategorie === "ziel") continue;
    if (s.kategorie === "zusatz") gruppen.Zusatzschilder.push(s);
    else if (/^0/.test(s.nummer)) gruppen.Beginner.push(s);
    else if (/^1/.test(s.nummer)) gruppen["Klasse 1"].push(s);
    else if (/^2/.test(s.nummer)) gruppen["Klasse 2"].push(s);
    else if (/^3/.test(s.nummer)) gruppen["Klasse 3"].push(s);
  }

  const html = Object.entries(gruppen).filter(([, arr]) => arr.length).map(([titel, arr]) => `
    <section class="pool-section" data-section="${escapeHtml(titel)}">
      <div class="pool-section-head">
        <h3>${escapeHtml(titel)}</h3>
        <div>
          <button data-action="alle" data-sect="${escapeHtml(titel)}">Alle aus</button>
          <button data-action="keine" data-sect="${escapeHtml(titel)}">Alle an</button>
        </div>
      </div>
      <div class="pool-grid">
        ${arr.map(s => `
          <label class="pool-item">
            <input type="checkbox" data-nr="${escapeHtml(s.nummer)}" ${aktiv.has(s.nummer) ? "checked" : ""}>
            <span class="pool-nr">${escapeHtml(s.nummer)}</span>
            <span>${escapeHtml(s.name)}</span>
          </label>`).join("")}
      </div>
    </section>
  `).join("");

  $("#modal-body").innerHTML = html;
  $("#modal-title").textContent = `Schilder-Pool für ${KLASSEN_LABELS[klasse]}`;
  $("#modal").classList.add("open");

  // Handler für "Alle aus/an"
  $$("#modal-body button[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      const sect = btn.closest("[data-section]");
      sect.querySelectorAll("input[type=checkbox]").forEach(cb => {
        cb.checked = action === "keine";
      });
    });
  });
}

function closeSettings() { $("#modal").classList.remove("open"); }

function saveSettingsModal() {
  const klasse = $("#klasse").value;
  const aktiv = new Set();
  $$("#modal-body input[type=checkbox]").forEach(cb => {
    if (cb.checked) aktiv.add(cb.dataset.nr);
  });
  saveSchilderPool(klasse, aktiv);
  closeSettings();
  renderUI();
}

// --- Tastatur-Shortcuts ---
function setupShortcuts() {
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === "g" || e.key === "G") { neuGenerieren(); e.preventDefault(); }
    if (e.key === "r" || e.key === "R") { neuerSeed(); e.preventDefault(); }
    if (e.key === "p" || e.key === "P") { druckenAlsPDF(); e.preventDefault(); }
    if (e.key === "Escape" && $("#modal").classList.contains("open")) closeSettings();
  });
}

async function init() {
  state.daten = await loadDaten("/data");

  const url = parseUrl();
  const saved = loadSettings();
  $("#klasse").value = url.klasse || saved.klasse || "beginner";

  const schwierigkeit = url.schwierigkeit || saved.schwierigkeit || "mittel";
  const radio = document.querySelector(`input[name="schwierigkeit"][value="${schwierigkeit}"]`);
  if (radio) radio.checked = true;

  $("#seed").value = url.seed || randomSeed();

  syncStationenRange();
  if (url.anzahl) $("#anzahl").value = url.anzahl;

  $("#btn-generieren").addEventListener("click", neuGenerieren);
  $("#btn-würfeln").addEventListener("click", neuerSeed);
  $("#btn-drucken").addEventListener("click", druckenAlsPDF);
  $("#btn-settings").addEventListener("click", openSettings);
  $("#btn-modal-close").addEventListener("click", closeSettings);
  $("#btn-modal-save").addEventListener("click", saveSettingsModal);
  $("#modal").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeSettings(); });

  $("#klasse").addEventListener("change", () => { syncStationenRange(); renderUI(); });
  $$("input[name=schwierigkeit]").forEach(r => r.addEventListener("change", renderUI));
  $("#seed").addEventListener("change", renderUI);
  $("#anzahl").addEventListener("change", renderUI);

  setupShortcuts();
  renderUI();
}

init().catch(err => {
  console.error(err);
  document.body.innerHTML = `<pre style="padding:2rem;color:#900">Fehler beim Laden: ${err.stack}</pre>`;
});
