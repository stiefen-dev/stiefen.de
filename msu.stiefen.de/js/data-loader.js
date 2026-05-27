// Lädt die JSON-Daten (Schilder, Klassen, Constraints) als ES-Module-Side-Effect.

export async function loadDaten(basePath = "/data") {
  const [schilder, klassen, constraints] = await Promise.all([
    fetch(`${basePath}/schilder.json`).then(r => r.json()),
    fetch(`${basePath}/klassen.json`).then(r => r.json()),
    fetch(`${basePath}/constraints.json`).then(r => r.json()),
  ]);
  return { schilder, klassen, constraints };
}
