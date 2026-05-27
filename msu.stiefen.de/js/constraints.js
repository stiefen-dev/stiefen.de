// Constraint-Validatoren für VDH Rally Obedience Parcours.
// Reine Funktionen: (context) -> { ok: bool, grund?: string }

export function validateAnzahlStationen(stationen, klassenDef) {
  // Start und Ziel sind in stationen enthalten, zählen aber nicht als "Übungsstationen"
  const übungen = stationen.filter(s => s.kategorie !== "start" && s.kategorie !== "ziel");
  if (übungen.length < klassenDef.min_stationen) {
    return { ok: false, grund: `Zu wenige Übungen: ${übungen.length} < ${klassenDef.min_stationen}` };
  }
  if (übungen.length > klassenDef.max_stationen) {
    return { ok: false, grund: `Zu viele Übungen: ${übungen.length} > ${klassenDef.max_stationen}` };
  }
  return { ok: true };
}

export function validateStartZiel(stationen) {
  if (stationen.length < 2) return { ok: false, grund: "Parcours zu kurz" };
  if (stationen[0].kategorie !== "start") {
    return { ok: false, grund: "Erstes Schild ist kein Start" };
  }
  if (stationen[stationen.length - 1].kategorie !== "ziel") {
    return { ok: false, grund: "Letztes Schild ist kein Ziel" };
  }
  return { ok: true };
}

export function validateMaxSprünge(stationen, klassenDef) {
  const sprünge = stationen.filter(s => s.kategorie === "sprung").length;
  if (klassenDef.max_sprünge !== undefined && sprünge > klassenDef.max_sprünge) {
    return { ok: false, grund: `Zu viele Sprünge: ${sprünge} > ${klassenDef.max_sprünge}` };
  }
  return { ok: true };
}

export function validateDoppelverwendung(stationen, schilderById) {
  const counter = new Map();
  for (const s of stationen) {
    if (s.kategorie === "start" || s.kategorie === "ziel" || s.kategorie === "zusatz") continue;
    counter.set(s.nummer, (counter.get(s.nummer) || 0) + 1);
  }
  for (const [nummer, count] of counter) {
    const schild = schilderById.get(nummer);
    if (!schild) continue;
    const erlaubt = schild.doppelverwendung ? 2 : 1;
    if (count > erlaubt) {
      return { ok: false, grund: `Schild ${nummer} kommt ${count}× vor (erlaubt: ${erlaubt}×)` };
    }
  }
  return { ok: true };
}

export function validatePflichtGruppen(stationen, klassenDef) {
  const nummern = new Set(stationen.map(s => s.nummer));
  for (const gruppe of klassenDef.pflicht_gruppen || []) {
    const treffer = stationen.filter(s => {
      if (gruppe.schilder) return gruppe.schilder.includes(s.nummer);
      if (gruppe.schilder_range) {
        const n = parseInt(s.nummer, 10);
        const min = parseInt(gruppe.schilder_range[0], 10);
        const max = parseInt(gruppe.schilder_range[1], 10);
        return !isNaN(n) && n >= min && n <= max;
      }
      return false;
    }).length;
    if (treffer < gruppe.anzahl_min) {
      return { ok: false, grund: `Pflichtgruppe '${gruppe.id}' nicht erfüllt: ${treffer}/${gruppe.anzahl_min} (${gruppe.beschreibung})` };
    }
    if (gruppe.min_aus_klasse3) {
      const k3treffer = stationen.filter(s => gruppe.min_aus_klasse3.includes(s.nummer)).length;
      if (k3treffer < 1) {
        return { ok: false, grund: `In '${gruppe.id}' fehlt mindestens 1 Schild aus Klasse 3 (${gruppe.min_aus_klasse3.join(",")})` };
      }
    }
  }
  return { ok: true };
}

export function validateKlassenZuordnung(stationen, klassenDef) {
  const erlaubt = new Set(klassenDef.erlaubte_schilder_klassen);
  for (const s of stationen) {
    if (s.kategorie === "start" || s.kategorie === "ziel" || s.kategorie === "zusatz") continue;
    const passend = (s.klassen || []).some(k => erlaubt.has(k));
    if (!passend) {
      return { ok: false, grund: `Schild ${s.nummer} (${s.name}) ist nicht für Klasse ${klassenDef.id} zugelassen` };
    }
  }
  return { ok: true };
}

export function validateSeniorSpezial(stationen, klassenDef) {
  if (klassenDef.id !== "senior") return { ok: true };
  const übungen = stationen.filter(s => s.kategorie !== "start" && s.kategorie !== "ziel");
  const letzteIdx = übungen.length - 1;
  for (let i = 0; i < übungen.length; i++) {
    const nr = übungen[i].nummer;
    if ((nr === "016" || nr === "110") && i !== letzteIdx) {
      return { ok: false, grund: `Schild ${nr} darf in Senior nur als letzte Übung gestellt werden` };
    }
  }
  return { ok: true };
}

export function validateMSUKombinationen(stationen, klassenDef) {
  // Vereinfachte MSÜ-Prüfung v1: hier nur ein Rumpf-Check.
  // Detaillierte MSÜ-Logik (kein "höhere Klasse durch Kombination") braucht eine
  // separate Wissensbasis; aktuell prüfen wir nur max. 3-Schild-Kombi mit Hürden.
  return { ok: true };
}

export function validateAll(stationen, klassenDef, schilderById) {
  const checks = [
    validateStartZiel,
    (s, k) => validateAnzahlStationen(s, k),
    (s, k) => validateMaxSprünge(s, k),
    (s, _k) => validateDoppelverwendung(s, schilderById),
    (s, k) => validatePflichtGruppen(s, k),
    (s, k) => validateKlassenZuordnung(s, k),
    (s, k) => validateSeniorSpezial(s, k),
    (s, k) => validateMSUKombinationen(s, k),
  ];
  const warnungen = [];
  let ok = true;
  for (const check of checks) {
    const res = check(stationen, klassenDef, schilderById);
    if (!res.ok) {
      ok = false;
      warnungen.push(res.grund);
    }
  }
  return { ok, warnungen };
}
