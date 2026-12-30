// Kern: Tischgeometrie, Physik und Spielregeln. Ohne Bild und Ton, daher auch in Node testbar.
// Koordinaten: 400 x 720, y zeigt nach unten.
const TIEF = 24;                   // So viel tiefer als in Version 7 liegt alles unterhalb der Tafel. Die Schusswinkel bleiben dadurch gleich
const R = 9;                       // Kugelradius
const G = 620;                     // Schwerkraft (Tischneigung)
const DT = 1 / 1000;               // Rechenschritt
const VMAX = 1500;

const PUNKTE = { bumper: 100, ziel: 500, rampe: 1000, fach: 2500, pause: 10000, bank: 100, klasse: 2500, feld: 100, huepfen: 2000,
  durchsage: 250, ansage: 2500, diktat: 1000, diktatFertig: 5000, suche: 300, schluessel: 2000, alarmFertig: 5000, sache: 500, sauber: 5000, stand: 2000, finale: 25000 };
const BANKZEIT = 5, HUEPFZEIT = 14, DOPPELZEIT = 20, BANKPAUSE = 8;   // Sekunden
const TREFFER_PRO_FACH = 3;
// Missionen: schultag, (grosse Pause), diktat oder alarm, aufraeumen, schulfest, (Finale), dann von vorn
const DIKTAT = { orte: ["mathe", "deutsch", "sport", "rampe", "baenke", "huepf"], woerter: 3, zeit: 20 };
const VERSTECKE = ["mathe", "deutsch", "sport", "baenke", "huepf", "bumper"];
const STAENDE = { bumper: 5, huepf: 3, rampe: 1, deutsch: 3, mathe: 2, sport: 3 };   // noetige Treffer je Stand
const SACHEN = [["heft", 210, 521], ["stift", 64, 498], ["apfel", 326, 500], ["schere", 316, 326], ["schuh", 252, 212], ["dose", 118, 212]]
  .map(([name, x, y], i) => ({ name, x, y, i }));
// Gefundener Schluessel: liegt vor der Rampe. r ist der Abstand, ab dem die Kugel ihn sichtbar beruehrt (Bild samt Wippen plus Kugelradius)
const SCHLUESSEL = { x: 106, y: 446 + TIEF, r: 30 };
// Hauspause: Mit dieser Wahrscheinlichkeit regnet es zu Beginn der grossen Pause, dann ist der Pausenhof erst so viele Sekunden gesperrt
const REGEN = { dauer: 10, anteil: 0.35 };
const KUGELN = 3;
const SCHUTZZEIT = 10;             // Sekunden

function bezier(p0, p1, p2, p3, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([0, 1].map(k => u*u*u*p0[k] + 3*u*u*t*p1[k] + 3*u*t*t*p2[k] + t*t*t*p3[k]));
  }
  return out;
}
function quad(p0, p1, p2, n = 18) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([0, 1].map(k => u*u*p0[k] + 2*u*t*p1[k] + t*t*p2[k]));
  }
  return out;
}
const RAMPE = bezier([106, 425 + TIEF], [80, 372 + TIEF], [70, 322], [79, 236]);
function versetzt(linie, d) {
  return linie.map((p, i) => {
    const a = linie[Math.max(0, i - 1)], b = linie[Math.min(linie.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d];
  });
}

const FX = 44, FO = 522 + TIEF;            // Fuehrung zum Flipper: Abstand zur Wand = Breite der Aussenbahn
const GX = 200, GY = 222;          // hoechster Punkt des Pausenhofbodens
const WAENDE = [];
function wand(punkte, opt = {}) {
  for (let i = 0; i < punkte.length - 1; i++) {
    const [ax, ay] = punkte[i], [bx, by] = punkte[i + 1];
    WAENDE.push({ ax, ay, bx, by, r: 2.5, e: 0.4, ...opt });
  }
}
// Aussenwand mit Bogen
wand([[20, 740], [20, 170], ...quad([20, 170], [20, 20], [200, 20]).slice(1),
      ...quad([200, 20], [395, 20], [395, 170]).slice(1), [395, 740]]);
wand([[358, 190], [358, 740]]);                       // Wand zur Abschussbahn
wand([[395, 128], [358, 190]], { klappe: true });     // Klappe: nur hinaus, nicht zurueck
// Boden des Pausenhofs, leicht geneigt, damit nichts liegen bleibt
wand([[20, 218], [60, 234]]);
const HOF = [[98, 240], [GX, GY], [296, 248]];        // Buckel in der Mitte: eine Haelfte rollt zur Rampe, eine nach rechts
wand(HOF);
wand([[338, 252], [358, 240]]);
// Rampe
const rl = versetzt(RAMPE, -19), rr = versetzt(RAMPE, 19);
wand(rl); wand(rr);
wand([rl.at(-1), [60, 234]]); wand([rr.at(-1), [98, 240]]);
// Tore zum Pausenhof, nur waehrend der Hauspause zu: Rampenmund und rechter Abgang
const TORE = [[rl[0], rr[0]], [[296, 248], [338, 252]]].map(([[ax, ay], [bx, by]]) => ({ ax, ay, bx, by, r: 3, e: 0.5 }));
// Tafel (geschlossen bis zum Pausenhofboden)
const TAFEL = { x0: 146, x1: 274, y0: 246, y1: 328 };
wand([[TAFEL.x0, 230], [TAFEL.x0, TAFEL.y1], [TAFEL.x1, TAFEL.y1], [TAFEL.x1, 240]]);
// Fuehrungen zu den Flippern
for (const s of [1, -1]) {
  const x = v => s === 1 ? v : 378 - v;
  wand([[x(FX), FO], [x(FX), 586 + TIEF], [x(116), 628 + TIEF]], { e: 0.2 });
  wand([[x(82), 516 + TIEF], [x(82), 565 + TIEF], [x(122), 594 + TIEF]], { e: 0.3 });
  wand([[x(82), 516 + TIEF], [x(122), 594 + TIEF]], { e: 0.3, schleuder: s });
}

const BUMPER = [[125, 130], [255, 130], [190, 168]].map(([x, y], i) => ({ x, y, r: 25, i }));
const LAUTSPRECHER = { x: 39, y: 260, r: 14 };   // Durchsage-Bumper am oberen Ende des Gangs zwischen Wand und Rampe, jeder dritte Treffer gibt eine Durchsage

const ZIELE = [];
for (const [fach, x, y, dx, dy] of [["mathe", 27, 432 + TIEF, 0, 27], ["deutsch", 210, 338, 27, 0], ["sport", 351, 420 + TIEF, 0, 27]])
  for (let i = -1; i <= 1; i++) {
    const cx = x + dx * i, cy = y + dy * i;
    ZIELE.push({ fach, i: i + 1, x: cx, y: cy, ax: cx - Math.sign(dx) * 9, ay: cy - Math.sign(dy) * 9,
                 bx: cx + Math.sign(dx) * 9, by: cy + Math.sign(dy) * 9, r: 7, e: 0.45, ruhe: 0 });
  }

// Bodenfelder: die Kugel rollt darueber und schaltet sie ein
const BAENKE = [[165, 404 + TIEF], [255, 404 + TIEF], [165, 458 + TIEF], [255, 458 + TIEF]].map(([x, y], i) => ({ x, y, w: 21, h: 12, i }));
const HUEPF = [[316, 216], [316, 192], [304, 168], [328, 168], [316, 144]].map(([x, y], i) => ({ x, y, w: 14, h: 13, i }));

const RUHE = 0.48, OBEN = -0.52;   // Flipperwinkel
function neueFlipper() {
  return [
    { x: 122, y: 634 + TIEF, s: 1, l: 54, r: 8, w: RUHE, om: 0, an: false },
    { x: 256, y: 634 + TIEF, s: -1, l: 54, r: 8, w: RUHE, om: 0, an: false },
  ];
}

class Spiel {
  constructor(rnd = Math.random) { this.rnd = rnd; this.ereignisse = []; this.flipper = neueFlipper(); this.reset(); this.laeuft = false; }
  melde(typ, d = {}) { this.ereignisse.push({ typ, ...d }); }
  reset() {
    this.punkte = 0; this.kugelNr = 1; this.schultag = 1; this.pause = false; this.warteschlange = 0; this.wartezeit = 0;
    this.fach = { mathe: 0, deutsch: 0, sport: 0 };
    this.finale = false; this.missionen = 0; this.weit = "schultag";
    this.starteMission("schultag");
    this.kugeln = []; this.zeit = 0; this.schutz = 0; this.schutzBenutzt = false; this.imSpielSeit = 0;
    this.statistik = { ziele: 0, rampen: 0, serie: 0, besteSerie: 0, letzterBumper: -9, spielzeit: 0, geruettelt: 0 };
    this.ruettelRuhe = 0;
    this.baenke = [0, 0, 0, 0]; this.bankUhr = 0; this.bankRuhe = 0; this.huepf = [0, 0, 0, 0, 0]; this.huepfUhr = 0; this.doppelt = 0; this.laeuft = true; this.fertig = false;
    this.regen = 0; this.durchsagen = 0; this.durchsageRuhe = 0;
    this.neueKugel();
  }
  neueKugel(vy = 0) { this.kugeln.push({ x: 376.5, y: 640, vx: 0, vy, bahn: true, still: 0, rampe: false }); }
  plus(n) { const p = n * this.faktor(); this.punkte += p; return p; }
  faktor() { return (this.pause ? (this.finale ? 3 : 2) : 1) * (this.doppelt > 0 ? 2 : 1); }
  flippe(seite, an) {
    const f = this.flipper[seite];
    if (an && !f.an) this.melde("flipper");
    f.an = an;
  }
  bereit() { return this.laeuft && !this.pause && this.kugeln.some(k => k.bahn && k.y > 630 && Math.abs(k.vy) < 30); }
  abschuss(kraft) {
    if (!this.bereit()) return false;
    kraft = Math.min(1, Math.max(0.05, kraft));
    for (const k of this.kugeln) if (k.bahn && k.y > 630) k.vy = -(500 + 750 * kraft);
    this.melde("abschuss", { kraft });
    return true;
  }
  ruettle() {
    if (!this.laeuft || this.ruettelRuhe > 0 || !this.kugeln.some(k => !k.bahn)) return false;
    this.ruettelRuhe = 0.3; this.statistik.geruettelt++;
    const r = (this.rnd() < 0.5 ? -1 : 1) * (70 + this.rnd() * 60);
    for (const k of this.kugeln) if (!k.bahn) { k.vx += r; k.vy -= 110 + this.rnd() * 50; }
    this.melde("ruetteln", { r });
    return true;
  }
  treffer(z) {
    if (z.ruhe > 0) return;
    z.ruhe = 0.3; this.statistik.ziele++;
    const p = this.plus(PUNKTE.ziel);
    this.melde("ziel", { fach: z.fach, i: z.i, x: z.x, y: z.y, p });
    this.station(z.fach, z.x, z.y);
    if (this.mission !== "schultag" || this.fach[z.fach] >= TREFFER_PRO_FACH) return;
    if (++this.fach[z.fach] === TREFFER_PRO_FACH) {
      this.melde("fach", { fach: z.fach, x: z.x, y: z.y, p: this.plus(PUNKTE.fach) });
      if (Object.values(this.fach).every(n => n === TREFFER_PRO_FACH)) {
        const haus = this.rnd() < REGEN.anteil;
        this.melde("pause", { p: this.plus(PUNKTE.pause), haus }); this.multiball(haus);
      }
    }
  }
  regenEnde() { this.regen = 0; this.melde("regenende"); this.kugelnRein(); }
  multiball(haus = false) {
    this.mission = null; this.pause = true;
    if (haus) { this.regen = REGEN.dauer; this.huepf.fill(0); this.huepfUhr = 0; this.melde("regen"); } else this.kugelnRein();
  }
  kugelnRein() { this.warteschlange = 3 - this.kugeln.length; this.wartezeit = 1.2; }
  // ---------- Missionen ----------
  starteMission(m) {
    this.mission = m;
    if (m) this.weit = m;
    if (m === "schultag") this.fach = { mathe: 0, deutsch: 0, sport: 0 };
    if (m === "diktat") { this.diktat = { richtig: 0, wort: null, uhr: 0 }; this.neuesWort(); }
    if (m === "alarm") this.alarm = { ort: VERSTECKE[Math.floor(this.rnd() * VERSTECKE.length)], durchsucht: [], gefunden: false };
    if (m === "aufraeumen") this.sachen = SACHEN.map(() => false);
    if (m === "schulfest") this.staende = Object.fromEntries(Object.keys(STAENDE).map(k => [k, 0]));
    if (m) this.melde("mission", { m });
  }
  geschafft(naechste, p) { this.missionen++; this.melde("geschafft", { m: this.mission, p: this.plus(p) }); this.starteMission(naechste); }
  neuesWort() {
    const wahl = DIKTAT.orte.filter(o => o !== this.diktat.wort);
    this.diktat.wort = wahl[Math.floor(this.rnd() * wahl.length)]; this.diktat.uhr = DIKTAT.zeit;
  }
  // Wird bei jedem Treffer gerufen. ort: mathe, deutsch, sport, rampe, baenke, huepf oder bumper
  station(ort, x, y) {
    if (this.mission === "diktat" && this.diktat.wort === ort) {
      const p = this.plus(PUNKTE.diktat + 50 * Math.ceil(this.diktat.uhr));
      this.diktat.richtig++; this.melde("wort", { ort, x, y, p, n: this.diktat.richtig });
      if (this.diktat.richtig >= DIKTAT.woerter) this.geschafft("aufraeumen", PUNKTE.diktatFertig); else this.neuesWort();
    } else if (this.mission === "alarm") {
      const a = this.alarm;
      if (a.gefunden) { if (ort === "rampe") this.geschafft("aufraeumen", PUNKTE.alarmFertig); return; }
      if (!VERSTECKE.includes(ort) || a.durchsucht.includes(ort)) return;
      if (a.ort === ort && !a.durchsucht.length) {      // nie gleich beim ersten Versuch
        const rest = VERSTECKE.filter(v => v !== ort); a.ort = rest[Math.floor(this.rnd() * rest.length)];
      }
      if (a.ort === ort) { a.gefunden = true; this.melde("schluessel", { ort, x, y, p: this.plus(PUNKTE.schluessel) }); }
      else { a.durchsucht.push(ort); this.melde("leer", { ort, x, y, p: this.plus(PUNKTE.suche) }); }
    } else if (this.mission === "schulfest" && ort in STAENDE && this.staende[ort] < STAENDE[ort]) {
      if (++this.staende[ort] < STAENDE[ort]) return;
      this.melde("stand", { ort, x, y, p: this.plus(PUNKTE.stand) });
      if (Object.keys(STAENDE).every(k => this.staende[k] >= STAENDE[k])) {
        this.missionen++; this.melde("finale", { p: this.plus(PUNKTE.finale) }); this.finale = true; this.multiball();
      }
    }
  }
  // Gefundener Schluessel: Beruehren genuegt, egal aus welcher Richtung. Eine geschaffte Rampe zaehlt ebenso (station)
  hole(k) {
    if (this.alarm.gefunden && Math.hypot(k.x - SCHLUESSEL.x, k.y - SCHLUESSEL.y) < SCHLUESSEL.r) this.geschafft("aufraeumen", PUNKTE.alarmFertig);
  }
  // Schulsachen: einmal darueberrollen genuegt
  sammle(k) {
    for (const s of SACHEN) if (!this.sachen[s.i] && Math.hypot(k.x - s.x, k.y - s.y) < 19) {
      this.sachen[s.i] = true; this.melde("sache", { i: s.i, x: s.x, y: s.y, p: this.plus(PUNKTE.sache) });
      if (this.sachen.every(Boolean)) return this.geschafft("schulfest", PUNKTE.sauber);
    }
  }
  // Bodenfelder: alle Baenke oder alle Huepffelder innerhalb der Zeit geben einen Bonus
  felder(k) {
    const drauf = f => Math.abs(k.x - f.x) < f.w && Math.abs(k.y - f.y) < f.h;
    if (this.bankRuhe <= 0) for (const f of BAENKE) if (!this.baenke[f.i] && drauf(f)) {
      this.baenke[f.i] = 1; if (this.bankUhr <= 0) this.bankUhr = BANKZEIT;
      this.melde("bank", { i: f.i, x: f.x, y: f.y, p: this.plus(PUNKTE.bank) }); this.station("baenke", f.x, f.y);
      if (this.baenke.every(Boolean)) { this.baenke.fill(0); this.bankUhr = 0; this.bankRuhe = BANKPAUSE; this.melde("klasse", { p: this.plus(PUNKTE.klasse) }); }
    }
    for (const f of HUEPF) if (!this.huepf[f.i] && drauf(f)) {
      this.huepf[f.i] = 1; if (this.huepfUhr <= 0) this.huepfUhr = HUEPFZEIT;
      this.melde("feld", { i: f.i, x: f.x, y: f.y, p: this.plus(PUNKTE.feld) }); this.station("huepf", f.x, f.y);
      if (this.huepf.every(Boolean)) { this.huepf.fill(0); this.huepfUhr = 0; const p = this.plus(PUNKTE.huepfen); this.doppelt = DOPPELZEIT; this.melde("huepfen", { p }); }
    }
  }
  // Loest eine Kugel aus einer Flaeche und spiegelt ihre Geschwindigkeit. Gibt die Aufprallgeschwindigkeit zurueck.
  stoss(k, nx, ny, tiefe, e, wvx = 0, wvy = 0) {
    k.x += nx * tiefe; k.y += ny * tiefe;
    const vn = (k.vx - wvx) * nx + (k.vy - wvy) * ny;
    if (vn >= 0) return 0;
    const ee = -vn < 40 ? 0 : e;
    k.vx -= (1 + ee) * vn * nx; k.vy -= (1 + ee) * vn * ny;
    return -vn;
  }
  kapsel(k, w) {
    const g = R + w.r;               // schneller Vorabtest
    if (k.x < Math.min(w.ax, w.bx) - g || k.x > Math.max(w.ax, w.bx) + g ||
        k.y < Math.min(w.ay, w.by) - g || k.y > Math.max(w.ay, w.by) + g) return null;
    const dx = w.bx - w.ax, dy = w.by - w.ay;
    const t = Math.max(0, Math.min(1, ((k.x - w.ax) * dx + (k.y - w.ay) * dy) / (dx * dx + dy * dy)));
    const px = w.ax + t * dx, py = w.ay + t * dy;
    let nx = k.x - px, ny = k.y - py; const d = Math.hypot(nx, ny), tief = R + w.r - d;
    if (tief <= 0 || d === 0) return null;
    return { nx: nx / d, ny: ny / d, tief, px, py, t };
  }
  schritt() {
    this.zeit += DT;
    this.ruettelRuhe -= DT; this.durchsageRuhe -= DT;
    for (const z of ZIELE) z.ruhe -= DT;
    for (const f of this.flipper) {
      const ziel = f.an ? OBEN : RUHE, vor = f.w, tempo = f.an ? 21 : 13;
      f.w += Math.max(-tempo * DT, Math.min(tempo * DT, ziel - f.w));
      f.om = (f.w - vor) / DT;
    }
    if (!this.laeuft) return;
    if (this.warteschlange > 0 && (this.wartezeit -= DT) <= 0 && !this.kugeln.some(k => k.bahn)) {
      this.warteschlange--; this.wartezeit = 0.8; this.neueKugel(-1080 - this.rnd() * 120); this.melde("abschuss", { kraft: 0.8 });
    }
    // In der Pause schiesst niemand von Hand ab: Rollt eine Kugel in die Bahn zurueck, geht es von selbst noch einmal los
    if (this.pause) for (const k of this.kugeln) if (k.bahn && k.y > 630 && Math.abs(k.vy) < 5) { k.vy = -1080 - this.rnd() * 120; this.melde("abschuss", { kraft: 0.8 }); }
    if (this.kugeln.some(k => !k.bahn)) { this.statistik.spielzeit += DT; this.schutz -= DT; this.doppelt -= DT; this.bankRuhe -= DT; if (this.regen > 0 && (this.regen -= DT) <= 0) this.regenEnde();
      if (this.bankUhr > 0 && (this.bankUhr -= DT) <= 0) this.baenke.fill(0);
      if (this.mission === "diktat" && (this.diktat.uhr -= DT) <= 0) { this.melde("fehler", { ort: this.diktat.wort }); this.neuesWort(); }
      if (this.huepfUhr > 0 && (this.huepfUhr -= DT) <= 0) this.huepf.fill(0); }
    for (const k of this.kugeln) this.bewege(k);
    for (let i = 0; i < this.kugeln.length; i++) for (let j = i + 1; j < this.kugeln.length; j++) {
      const a = this.kugeln[i], b = this.kugeln[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 2 * R || d === 0 || a.weg || b.weg) continue;              // Auf der Langbank, im Gang oder in der Garage gibt es keinen Zusammenstoss
      const nx = dx / d, ny = dy / d, t = (2 * R - d) / 2;
      a.x -= nx * t; a.y -= ny * t; b.x += nx * t; b.y += ny * t;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { const m = vn * 0.95; a.vx += m * nx; a.vy += m * ny; b.vx -= m * nx; b.vy -= m * ny; }
    }
    const weg = this.kugeln.filter(k => k.y > 735);
    if (weg.length) { for (const k of weg) this.melde('raus', { x: k.x }); this.kugeln = this.kugeln.filter(k => k.y <= 735); this.verloren(); }
  }
  bewege(k) {
    k.vy += G * DT;
    const v = Math.hypot(k.vx, k.vy);
    if (v > VMAX) { k.vx *= VMAX / v; k.vy *= VMAX / v; }
    k.vx *= 0.99994; k.vy *= 0.99994;
    const yVor = k.y;
    k.x += k.vx * DT; k.y += k.vy * DT;
    if (k.bahn) {
      if (k.y > 640) { k.y = 640; if (k.vy > 0) k.vy = k.vy > 60 ? -k.vy * 0.25 : 0; }
      if (k.x < 350 || (k.x - 358) * 62 + (k.y - 190) * 37 < -560) {
        k.bahn = false;
        if (!this.pause && !this.schutzBenutzt) this.schutz = SCHUTZZEIT;
        this.melde("imspiel");
      }
    }
    for (const w of WAENDE) {
      if (w.klappe && k.bahn) continue;
      const c = this.kapsel(k, w);
      if (!c) continue;
      const auf = this.stoss(k, c.nx, c.ny, c.tief, w.e);
      if (w.schleuder && auf > 60 && c.nx * w.schleuder > 0 && c.t > 0.08 && c.t < 0.92) {
        k.vx += c.nx * 330; k.vy += c.ny * 330; this.melde("schleuder", { s: w.schleuder });
      } else if (auf > 180) this.melde("wand", { v: auf });
    }
    if (this.regen > 0) for (const w of TORE) {
      const c = this.kapsel(k, w);
      if (c && this.stoss(k, c.nx, c.ny, c.tief, w.e) > 60) this.melde("tor", { x: c.px, y: c.py });
    }
    for (const z of ZIELE) {
      const c = this.kapsel(k, z);
      if (c && this.stoss(k, c.nx, c.ny, c.tief, z.e) > 25) this.treffer(z);
    }
    for (const b of BUMPER) {
      const dx = k.x - b.x, dy = k.y - b.y, d = Math.hypot(dx, dy);
      if (d >= b.r + R || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      this.stoss(k, nx, ny, b.r + R - d, 0.5);
      const vn = k.vx * nx + k.vy * ny;
      if (vn < 430) { k.vx += (430 - vn) * nx; k.vy += (430 - vn) * ny; }
      const w = (this.rnd() - 0.5) * 40; k.vx += -ny * w; k.vy += nx * w;
      const s = this.statistik;
      s.serie = this.zeit - s.letzterBumper < 1.5 ? s.serie + 1 : 1; s.letzterBumper = this.zeit;
      s.besteSerie = Math.max(s.besteSerie, s.serie);
      this.melde("bumper", { i: b.i, x: b.x, y: b.y, p: this.plus(PUNKTE.bumper) }); this.station("bumper", b.x, b.y);
    }
    const l = LAUTSPRECHER, lx = k.x - l.x, ly = k.y - l.y, ld = Math.hypot(lx, ly);
    if (ld < l.r + R && ld > 0) {
      const nx = lx / ld, ny = ly / ld; this.stoss(k, nx, ny, l.r + R - ld, 0.5);
      const vn = k.vx * nx + k.vy * ny; if (vn < 240) { k.vx += (240 - vn) * nx; k.vy += (240 - vn) * ny; }
      if (this.durchsageRuhe <= 0) {
        const n = this.durchsagen++ % 3 + 1; this.durchsageRuhe = 0.3;
        this.melde("durchsage", { x: l.x, y: l.y, n, p: this.plus(n === 3 ? PUNKTE.ansage : PUNKTE.durchsage) });
      }
    }
    for (const f of this.flipper) {
      const c0 = Math.cos(f.w) * f.s, s0 = Math.sin(f.w);
      const c = this.kapsel(k, { ax: f.x, ay: f.y, bx: f.x + c0 * f.l, by: f.y + s0 * f.l, r: f.r });
      if (!c) continue;
      const om = f.om * f.s;
      this.stoss(k, c.nx, c.ny, c.tief, 0.25, -om * (c.py - f.y), om * (c.px - f.x));
    }
    if (!k.bahn) { this.felder(k); if (this.mission === "aufraeumen") this.sammle(k); else if (this.mission === "alarm") this.hole(k); }
    // Rampe: gezaehlt wird, wer unten hinein- und oben herauskommt
    if (k.x < 140 && k.x > 50) {
      if (k.y > 400 + TIEF && k.y < 425 + TIEF && k.vy < 0) k.rampe = true;
      if (k.rampe && yVor >= 226 && k.y < 226) {
        k.rampe = false; this.statistik.rampen++;
        this.melde("rampe", { x: 80, y: 226, p: this.plus(PUNKTE.rampe) }); this.station("rampe", 80, 226);
      }
    }
    if (k.y > 430 + TIEF) k.rampe = false;
    // Haengt eine Kugel fest, hilft ein kleiner Schubs
    const gehalten = this.flipper.some(f => f.an) && k.y > 560 + TIEF;
    k.still = !k.bahn && !gehalten && Math.hypot(k.vx, k.vy) < 14 ? k.still + DT : 0;
    if (k.still > 1.5) { k.vx += (this.rnd() - 0.5) * 260; k.vy -= 160; k.still = 0; this.melde("schubs", { x: k.x, y: k.y }); }
  }
  verloren() {
    if (this.regen > 0 && !this.kugeln.length) this.regenEnde();   // Kugel in der Hauspause verloren: Die grosse Pause beginnt sofort
    const rest = this.kugeln.length + this.warteschlange;
    if (this.pause) {
      if (rest <= 1) {
        const fest = this.finale;
        this.pause = this.finale = false; if (fest) this.schultag++;
        this.melde("pausenende", { tag: this.schultag, fest });
        this.starteMission(fest ? "schultag" : this.rnd() < 0.5 ? "diktat" : "alarm");
      }
      if (rest > 0) { this.melde("weg"); return; }
    }
    if (rest > 0) return;
    if (this.schutz > 0 && !this.schutzBenutzt) {
      this.schutzBenutzt = true; this.schutz = 0; this.melde("schutz"); this.neueKugel(); return;
    }
    this.melde("verloren"); this.doppelt = 0;
    if (this.kugelNr >= KUGELN) { this.laeuft = false; this.fertig = true; this.melde("ende"); return; }
    this.kugelNr++; this.schutzBenutzt = false; this.neueKugel();
  }
  zeugnis() {
    const s = this.statistik, proKugel = s.spielzeit / KUGELN;
    const note = (wert, grenzen) => { const i = grenzen.findIndex(g => wert >= g); return i < 0 ? 6 : i + 1; };
    const m = Math.floor(proKugel / 60), sek = String(Math.floor(proKugel % 60)).padStart(2, "0");
    const mal = (n, ein, viele) => n === 1 ? "1 " + ein : n + " " + viele;
    return [
      { fach: "Zielkunde", note: note(s.ziele, [30, 20, 12, 6, 2]), text: mal(s.ziele, "Ziel getroffen", "Ziele getroffen") },
      { fach: "Rampenturnen", note: note(s.rampen, [10, 6, 4, 2, 1]), text: mal(s.rampen, "Rampe geschafft", "Rampen geschafft") },
      { fach: "Bumpermusik", note: note(s.besteSerie, [16, 11, 7, 4, 2]), text: s.besteSerie + " Treffer in Folge" },
      { fach: "Kugelrettung", note: note(proKugel, [90, 60, 40, 25, 12]), text: m + ":" + sek + " Minuten pro Kugel" },
      { fach: "Betragen", note: note(-s.geruettelt, [-3, -8, -15, -25, -40]), text: s.geruettelt + "-mal gerüttelt" },
    ];
  }
}
if (typeof module !== "undefined") module.exports = { G, VMAX, KUGELN, SCHUTZZEIT, bezier, quad, versetzt, TIEF, LAUTSPRECHER, REGEN, TORE, STAENDE, SACHEN, SCHLUESSEL, DIKTAT, VERSTECKE, BAENKE, HUEPF, TAFEL, HOF, FX, FO, Spiel, WAENDE, BUMPER, ZIELE, RAMPE, R, DT, rl, rr };
