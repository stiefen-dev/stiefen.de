# stiefen.de

Quellcode-Sicherung und Dokumentation der Web-Umgebung **stiefen.de** und der
Subdomain **msu.stiefen.de**. Beide sind statische Websites (reines HTML / CSS /
JavaScript, kein Build-Schritt, kein Server-Code).

Dieses Repository ist eine versionierte Kopie der Live-Doc-Roots auf dem Server
(`/var/www/stiefen.de` und `/var/www/msu.stiefen.de`).

---

## Inhalt

```
.
├── stiefen.de/                 # Hauptdomain  →  https://stiefen.de
│   ├── index.html              #   Landingpage
│   └── hundesportverein/       #   Projekt "PfotenSprint" (Hundesportverein)
│       ├── index.html
│       ├── styles.css
│       └── script.js
│
└── msu.stiefen.de/             # Subdomain  →  https://msu.stiefen.de
    ├── index.html              #   MSÜ-Generator (Rally Obedience)
    ├── css/                    #   main.css, print.css (Druckansicht)
    ├── js/                     #   ES-Module (siehe unten)
    └── assets/schilder/        #   Schilder-Grafiken (.webp), RO-Klassen 0–3
```

---

## Die Seiten

### stiefen.de — Hauptseite
Statische Landingpage. Unterverzeichnis `hundesportverein/` enthält die Seite
**PfotenSprint** („Hundesport mit Herz, Tempo und Struktur") als eigenständige
HTML/CSS/JS-Seite. Kontakt erfolgt per `mailto:` (keine Formular-Backends, keine
externen Dienste).

### msu.stiefen.de — MSÜ-Generator
Browser-App zum Generieren von **Rally-Obedience-Parcours** (MSÜ = Musterstationen-
übung) für die Klassen RO-Beginner, RO-1, RO-2, RO-3 und RO-Senior. Läuft komplett
im Browser, keine Daten verlassen das Gerät (Einstellungen/Seeds werden im
`localStorage` gehalten).

Aufbau der ES-Module unter `js/`:

| Datei             | Aufgabe |
|-------------------|---------|
| `app.js`          | Entry-Point: bindet UI an Generator + Storage |
| `data-loader.js`  | Lädt die Schilder-/Stationsdaten |
| `generator.js`    | Erzeugt den Parcours aus dem Schilderpool |
| `constraints.js`  | Regeln/Bedingungen für gültige Abfolgen |
| `rng.js`          | Seed-basierter Zufallsgenerator (reproduzierbar) |
| `renderer.js`     | Rendert Schilder-Grid und -Liste |
| `storage.js`      | Persistenz über `localStorage` (Pool, Settings, letzter Seed) |

---

## Lokal ansehen

Da die App ES-Module per `import` lädt, funktioniert ein simples Öffnen der
`index.html` per `file://` nicht (CORS). Stattdessen einen lokalen Server starten:

```bash
# im jeweiligen Site-Ordner
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

`stiefen.de/` ist reines HTML und lässt sich auch direkt im Browser öffnen.

---

## Deployment

Die Seiten werden statisch vom Webserver aus den Doc-Roots ausgeliefert:

| Domain               | Doc-Root auf dem Server          |
|----------------------|----------------------------------|
| `stiefen.de`         | `/var/www/stiefen.de`            |
| `msu.stiefen.de`     | `/var/www/msu.stiefen.de`        |

Es gibt keinen Build-Schritt — die Dateien im Repo entsprechen 1:1 dem, was
ausgeliefert wird.

### Repo und Live-Stand synchron halten
Dieses Repo ist eine **Kopie** der Live-Verzeichnisse. Änderungen am Live-Stand
zurück ins Repo holen bzw. umgekehrt:

```bash
# Live  ->  Repo (Änderungen vom Server einsammeln)
rsync -a --exclude='*.bak*' /var/www/stiefen.de/     <repo>/stiefen.de/
rsync -a                    /var/www/msu.stiefen.de/ <repo>/msu.stiefen.de/

# Repo  ->  Live (Stand aus dem Repo ausrollen)
rsync -a <repo>/stiefen.de/     /var/www/stiefen.de/
rsync -a <repo>/msu.stiefen.de/ /var/www/msu.stiefen.de/
```

> Hinweis: `msu.stiefen.de` gehört auf dem Server dem Benutzer `lenny`;
> beim Zurückspielen ggf. Dateirechte beachten.

---

## Technik
- Reines HTML5 / CSS3 / Vanilla-JavaScript (ES-Module), keine Frameworks.
- Kein Build, keine Abhängigkeiten, kein Server-Code.
- Backup-Dateien (`*.bak*`) werden über `.gitignore` ausgeschlossen — die
  Versionshistorie übernimmt Git.
