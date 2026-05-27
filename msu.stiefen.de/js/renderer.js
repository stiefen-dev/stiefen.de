// Renderer: Schilder als Bilder-Grid (statt SVG-Karte).
// Bilder liegen unter /assets/schilder/<nummer>.webp.

const IMG_BASE = "assets/schilder";

function escape(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function imgFor(station) {
  if (station.kategorie === "start") return `${IMG_BASE}/start.webp`;
  if (station.kategorie === "ziel")  return `${IMG_BASE}/ziel.webp`;
  return `${IMG_BASE}/${station.nummer}.webp`;
}

// Stationen-Grid als Hauptdarstellung
export function renderSchilderGrid(stationen) {
  let nr = 0;
  const cards = stationen.map(s => {
    const isStart = s.kategorie === "start";
    const isZiel = s.kategorie === "ziel";
    let label;
    if (isStart) label = "Start";
    else if (isZiel) label = "Ziel";
    else { nr++; label = String(nr); }

    const klass = ["schild-card"];
    if (isStart) klass.push("schild-card--start");
    if (isZiel)  klass.push("schild-card--ziel");

    const meta = (!isStart && !isZiel)
      ? `<div class="schild-meta"><span class="schild-id">${escape(s.nummer)}</span></div>`
      : "";

    const hint = (s.hinweise && s.hinweise.length)
      ? `<span class="schild-hint" title="${escape(s.hinweise.join(' · '))}">⚠</span>`
      : "";

    return `<article class="${klass.join(' ')}">
      <header class="schild-head">
        <span class="schild-num">${escape(label)}</span>
        ${hint}
      </header>
      <div class="schild-img-wrap">
        <img class="schild-img" src="${imgFor(s)}" alt="${escape(s.name)}" loading="lazy">
      </div>
      <footer class="schild-foot">
        <h3 class="schild-name">${escape(s.name)}</h3>
        ${meta}
      </footer>
    </article>`;
  });
  return `<div class="schilder-grid">${cards.join("")}</div>`;
}

// Kompakte Druck-Liste (textuell, für Helfer/Richter)
export function renderSchilderListe(stationen) {
  let nr = 0;
  const zeilen = stationen.map(s => {
    if (s.kategorie === "start") return `<li class="list-row list-start"><span class="list-num">▶</span><span class="list-name">${escape(s.name)}</span></li>`;
    if (s.kategorie === "ziel") return `<li class="list-row list-ziel"><span class="list-num">★</span><span class="list-name">${escape(s.name)}</span></li>`;
    nr++;
    const cat = s.kategorie ? `<span class="list-cat">${escape(s.kategorie)}</span>` : "";
    const hint = (s.hinweise && s.hinweise.length) ? `<span class="list-hint" title="${escape(s.hinweise.join(' · '))}">⚠</span>` : "";
    return `<li class="list-row"><span class="list-num">${nr}</span><span class="list-id">${escape(s.nummer)}</span><span class="list-name">${escape(s.name)}</span>${cat}${hint}</li>`;
  });
  return `<ol class="schilderliste">${zeilen.join("")}</ol>`;
}
