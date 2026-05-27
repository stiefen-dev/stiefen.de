// Parcours-Generator: erzeugt regelkonforme zufällige Parcours pro Klasse.
//
// API:
//   generateParcours({ klasse, schwierigkeit, seed, schilderPool, daten })
//     -> { stationen, seed, klasse, schwierigkeit, warnungen }
//
// daten = { schilder, klassen, constraints }  — die JSON-Inhalte
// schilderPool = Set von Schildnummern, die der User aktiviert hat (optional)

import { createRng } from "./rng.js";
import { validateAll } from "./constraints.js";

const SCHWIERIGKEIT_GEWICHTE = {
  leicht: { sprung: 0.3, drehung: 0.5, distanz: 0.4, abruf: 0.5, default: 1.0, einfach: 1.5 },
  mittel: { sprung: 1.0, drehung: 1.0, distanz: 1.0, abruf: 1.0, default: 1.0, einfach: 1.0 },
  schwer: { sprung: 1.8, drehung: 1.3, distanz: 1.5, abruf: 1.6, default: 1.0, einfach: 0.5 },
};

const EINFACHE_KATEGORIEN = new Set(["halt", "tempo", "wendung"]);

function gewichtFür(schild, schwierigkeit) {
  const tabelle = SCHWIERIGKEIT_GEWICHTE[schwierigkeit] || SCHWIERIGKEIT_GEWICHTE.mittel;
  if (EINFACHE_KATEGORIEN.has(schild.kategorie)) return tabelle.einfach;
  return tabelle[schild.kategorie] ?? tabelle.default;
}

function indexieren(daten) {
  const schilderById = new Map();
  for (const s of daten.schilder.schilder) {
    schilderById.set(s.nummer, s);
  }
  return schilderById;
}

function filterPool(daten, klassenDef, schilderPool) {
  const erlaubt = new Set(klassenDef.erlaubte_schilder_klassen);
  return daten.schilder.schilder.filter(s => {
    if (s.kategorie === "start" || s.kategorie === "ziel" || s.kategorie === "zusatz") return false;
    if (!(s.klassen || []).some(k => erlaubt.has(k))) return false;
    if (schilderPool && !schilderPool.has(s.nummer)) return false;
    return true;
  });
}

function pickZielanzahl(klassenDef, rng, override) {
  if (override != null) {
    const min = klassenDef.min_stationen;
    const max = klassenDef.max_stationen;
    return Math.max(min, Math.min(max, override));
  }
  const span = klassenDef.max_stationen - klassenDef.min_stationen + 1;
  return klassenDef.min_stationen + rng.nextInt(span);
}

function pflichtPicks(klassenDef, pool, rng) {
  // Sammelt aus jeder Pflichtgruppe ihre Mindestanzahl an Schildern.
  // Achtet auf das globale max_sprünge-Limit der Klasse.
  const ausgewählt = [];
  const verwendet = new Set();
  const warnungen = [];
  const maxSprünge = klassenDef.max_sprünge ?? 99;
  const sprüngeBisher = () => ausgewählt.filter(s => s.kategorie === "sprung").length;

  function darfNoch(schild) {
    if (verwendet.has(schild.nummer)) return false;
    if (schild.kategorie === "sprung" && sprüngeBisher() >= maxSprünge) return false;
    return true;
  }

  for (const gruppe of klassenDef.pflicht_gruppen || []) {
    const istSprungGruppe = gruppe.id?.includes("sprung") || gruppe.id?.includes("sprünge");
    const kandidaten = pool.filter(s => {
      if (gruppe.schilder) return gruppe.schilder.includes(s.nummer);
      if (gruppe.schilder_range) {
        const n = parseInt(s.nummer, 10);
        const min = parseInt(gruppe.schilder_range[0], 10);
        const max = parseInt(gruppe.schilder_range[1], 10);
        return !isNaN(n) && n >= min && n <= max;
      }
      return false;
    });

    let benötigt = gruppe.anzahl_min;

    if (gruppe.min_aus_klasse3) {
      const k3 = kandidaten.filter(s => gruppe.min_aus_klasse3.includes(s.nummer) && darfNoch(s));
      if (k3.length === 0) {
        warnungen.push(`Pflichtgruppe '${gruppe.id}': kein Klasse-3-Sprung im Pool aktiviert.`);
      } else {
        const pick = rng.pick(k3);
        ausgewählt.push(pick);
        verwendet.add(pick.nummer);
        benötigt--;
      }
    }

    for (let i = 0; i < benötigt; i++) {
      // Für allgemeine "beliebig"-Gruppen: Sprung-Schilder nur wählen, wenn explizit Sprung-Pflichtgruppe
      const verfügbar = kandidaten.filter(s => {
        if (!darfNoch(s)) return false;
        if (!istSprungGruppe && s.kategorie === "sprung" && sprüngeBisher() >= maxSprünge) return false;
        return true;
      });
      if (verfügbar.length === 0) {
        warnungen.push(`Pflichtgruppe '${gruppe.id}': nicht genug aktivierte Schilder (benötigt: ${gruppe.anzahl_min}).`);
        break;
      }
      const pick = rng.pick(verfügbar);
      ausgewählt.push(pick);
      verwendet.add(pick.nummer);
    }
  }
  return { ausgewählt, warnungen };
}

function füllAuf(stationen, pool, zielanzahl, schwierigkeit, klassenDef, rng) {
  const counter = new Map();
  for (const s of stationen) counter.set(s.nummer, (counter.get(s.nummer) || 0) + 1);
  const sprünge = () => stationen.filter(s => s.kategorie === "sprung").length;
  const maxSprünge = klassenDef.max_sprünge ?? 99;

  while (stationen.length < zielanzahl) {
    const verfügbar = pool.filter(s => {
      const max = s.doppelverwendung ? 2 : 1;
      if ((counter.get(s.nummer) || 0) >= max) return false;
      if (s.kategorie === "sprung" && sprünge() >= maxSprünge) return false;
      return true;
    });
    if (verfügbar.length === 0) break;
    const pick = rng.weightedPick(verfügbar, s => gewichtFür(s, schwierigkeit));
    stationen.push(pick);
    counter.set(pick.nummer, (counter.get(pick.nummer) || 0) + 1);
  }
}

function reihenfolgePlatzieren(pflichtschilder, restschilder, rng, klassenDef) {
  // Mischt Pflicht + Rest, achtet darauf, dass Senior-Sonderschilder (016/110) ggf.
  // ans Ende verschoben werden.
  const alle = rng.shuffle([...pflichtschilder, ...restschilder]);
  if (klassenDef.id === "senior") {
    const seniorLast = alle.filter(s => s.nummer === "016" || s.nummer === "110");
    const rest = alle.filter(s => !(s.nummer === "016" || s.nummer === "110"));
    return [...rest, ...seniorLast];
  }
  return alle;
}

export function generateParcours({ klasse, schwierigkeit = "mittel", seed, schilderPool, daten, anzahl }) {
  if (!daten || !daten.schilder || !daten.klassen) {
    throw new Error("daten.schilder und daten.klassen müssen geladen sein");
  }
  const klassenDef = daten.klassen[klasse];
  if (!klassenDef) throw new Error(`Unbekannte Klasse: ${klasse}`);

  const rng = createRng(seed);
  const schilderById = indexieren(daten);
  const pool = filterPool(daten, klassenDef, schilderPool);

  if (pool.length === 0) {
    return {
      stationen: [],
      seed,
      klasse,
      schwierigkeit,
      warnungen: ["Schilder-Pool ist leer — bitte Settings prüfen."],
    };
  }

  const startSchild = daten.schilder.schilder.find(s => s.kategorie === "start");
  const zielSchild = daten.schilder.schilder.find(s => s.kategorie === "ziel");

  const zielanzahl = pickZielanzahl(klassenDef, rng, anzahl);

  const warnungen = [];
  const { ausgewählt: pflicht, warnungen: pflichtWarn } = pflichtPicks(klassenDef, pool, rng);
  warnungen.push(...pflichtWarn);

  // Pflicht-Übungen bilden den Grundstock; restliche Plätze auffüllen
  const grundstock = [...pflicht];
  füllAuf(grundstock, pool, zielanzahl, schwierigkeit, klassenDef, rng);

  const übungen = reihenfolgePlatzieren([], grundstock, rng, klassenDef);
  const stationen = [startSchild, ...übungen, zielSchild];

  const validation = validateAll(stationen, klassenDef, schilderById);
  if (!validation.ok) {
    warnungen.push(...validation.warnungen);
  }

  return { stationen, seed, klasse, schwierigkeit, warnungen };
}
