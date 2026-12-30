// Zweiter Tisch, die Turnhalle: Geometrie, Physik und Regeln. Baut auf Spiel aus kern.js auf (Flipper, Stoss, Abschuss, Ruetteln).
// Koordinaten wie am ersten Tisch: 415 x 720, y zeigt nach unten.
const Halle = (() => {
  const K = typeof module !== "undefined" ? require("./kern.js") : { G, VMAX, KUGELN, SCHUTZZEIT, bezier, quad, versetzt, TIEF, FX, FO, Spiel, R, DT };
  const { G: SCHWER, R: RAD, DT: DTT, TIEF: T } = K;

  const PUNKTE = { trampolin: 100, korb: 1000, bank: 750, seil: 500, kasten: 250, gang: 2000, garage: 500, eck: 100, bereich: 500, figur: 1000, krone: 1500,
    ansage: 1000, geraet: 750, dachball: 2500, pfiff: 250, geschafft: 5000, finale: 25000 };
  const MITTE = ["basketball", "voelkerball", "elemente"];             // werden je Sportstunde neu gemischt
  const BEREICHE = ["trampolin", "bank", "seil", "matte", "kasten"];
  const WUERFE = 3, ANSAGE = 20, AUFRAEUMZEIT = 60, KRONENLEBEN = 3;   // Korbtreffer, Sekunden, Sekunden, Treffer
  const VORHANG = { x: 190, y0: 30, y1: 334, dauer: 10, anteil: 0.5 };   // Anteil der Spiele mit Trennvorhang

  const WAENDE = [];
  const wand = (p, opt = {}) => { for (let i = 0; i < p.length - 1; i++) WAENDE.push({ ax: p[i][0], ay: p[i][1], bx: p[i + 1][0], by: p[i + 1][1], r: 2.5, e: 0.4, ...opt }); };
  wand([[20, 740], [20, 20], [200, 20], ...K.quad([200, 20], [395, 20], [395, 170]).slice(1), [395, 740]]);
  wand([[358, 190], [358, 740]]);
  wand([[395, 128], [358, 190]], { klappe: true });
  for (const s of [1, -1]) {                                            // Fuehrungen und Schleudern genau wie am ersten Tisch
    const x = v => s === 1 ? v : 378 - v;
    wand([[x(K.FX), K.FO], [x(K.FX), 586 + T], [x(116), 628 + T]], { e: 0.2 });
    wand([[x(82), 516 + T], [x(82), 565 + T], [x(122), 594 + T]], { e: 0.3 });
    wand([[x(82), 516 + T], [x(122), 594 + T]], { e: 0.3, schleuder: s });
  }
  // Balken, an dem das Kletterseil haengt: lenkt Kugeln von der linken Wand weg, sie fielen sonst geradewegs in die Aussenbahn
  const BALKEN = [[20, 164], [76, 197]];
  wand(BALKEN, { e: 0.35 });
  // Garage: schraeges Dach bis zur Wand, damit nichts liegen bleibt. Das Tor ist die Unterkante
  const GARAGE = { x0: 270, x1: 358, y0: 404, y1: 454, dach: 386, halt: 1, ruhe: 5 };
  wand([[GARAGE.x0, GARAGE.y1], [GARAGE.x0, GARAGE.y0], [GARAGE.x1, GARAGE.dach]]);
  const TOR = { ax: GARAGE.x0, ay: GARAGE.y1, bx: GARAGE.x1, by: GARAGE.y1, r: 2.5 };
  const VORHANGWAND = { ax: VORHANG.x, ay: VORHANG.y0, bx: VORHANG.x, by: VORHANG.y1, r: 5 };

  const TRAMPOLINE = [[232, 239], [312, 239], [272, 306]].map(([x, y], i) => ({ x, y, r: 24, i }));
  const KOERBE = [[238, 112], [284, 92], [328, 122]].map(([x, y], i) => ({ x, y, w: 16, i }));
  const MATTE = { x0: 54, x1: 140, y0: 106, y1: 144 };
  const KASTEN = { x: 152, y: 354, h: 12, teile: [34, 39, 44, 49], neu: 25 };   // Breiten von oben nach unten; nach so vielen Sekunden steht er wieder
  const PFEIFE = { x: 186, y: 428, r: 24 };
  const DACHBALL = { x: 37, y: 37, r: 14, kraft: 260 };              // klemmt links oben in der Hallenecke
  const ECKEN = [[24, 1], [354, -1]].map(([x, s], i) => ({ x, s, i, y0: 468, ym: 487, y1: 512, b: 25 }));   // Dreiecke an der Wand, wirken wie Bumper
  const ECKTEMPO = 200;
  const FIGUREN = [[112, 190], [207, 318], [250, 376], [236, 474], [150, 478]].map(([x, y], i) => ({ x, y, r: 13, i }));
  const SCHIENEN = [[255, 335, 185], [218, 334, 364], [130, 250, 482]].map(([x0, x1, y]) => ({ x0, x1, y }));
  const GERAETE = [["ball", 112, 196], ["matte", 236, 474], ["hocker", 207, 330]].map(([name, x, y], i) => ({ name, x, y, i, r: 24 }));

  // Wege, auf denen die Kugel ueber oder hinter der Halle laeuft
  function weg(punkte) {
    const l = [0]; for (let i = 1; i < punkte.length; i++) l.push(l[i - 1] + Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]));
    return { punkte, laenge: l.at(-1), bei(s) {
      s = Math.max(0, Math.min(l.at(-1), s)); let i = 1; while (i < l.length - 1 && l[i] < s) i++;
      const a = punkte[i - 1], b = punkte[i], d = l[i] - l[i - 1], t = (s - l[i - 1]) / d;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d };
    } };
  }
  const WEGE = {
    bank: weg(K.bezier([98, 452], [78, 370], [88, 260], [222, 188], 24)),
    seil: weg([[44, 432], [44, 158]]),
    gang: weg(K.bezier([152, 384], [176, 470], [262, 470], [312, 430], 16)),   // hinter dem Kasten hinunter und im Geraeteraum wieder hinauf
  };
  const BANKSCHWERE = 0.62;            // auf der Langbank bremst die Neigung schwaecher als auf dem Tisch
  const SEILTEMPO = 210, GANGTEMPO = 190;

  class HallenSpiel extends K.Spiel {
    reset() {
      this.stunde = 1; this.kugelzahl = K.KUGELN; this.folge = []; this.folgeNr = 0; this.fertigeMissionen = 0;
      this.bumperRuhe = 0; this.korbRuhe = 0; this.eckRuhe = [0, 0]; this.pfeifRuhe = 0; this.seilRuhe = 0; this.matteRuhe = 0;
      this.kasten = KASTEN.teile.length; this.kastenRuhe = 0; this.kastenUhr = 0; this.garageRuhe = 0; this.dachballDa = true;
      this.vorhang = 0;
      super.reset();                   // ruft starteMission("schultag"), daraus wird hier das Aufwaermen
      this.kronenSchiene = Math.floor(this.rnd() * SCHIENEN.length);    // gilt fuer das ganze Spiel
      this.vorhangNach = this.rnd() < VORHANG.anteil ? (this.rnd() < 0.7 ? 1 : 2) : 0;   // nach der wievielten Mission er kommt, 0 = gar nicht
      this.werte = { koerbe: 0, baenke: 0, figuren: 0 };
    }
    // ---------- Missionen ----------
    starteMission(m) {
      if (m === "schultag") { m = "aufwaermen"; this.mische(); }
      this.mission = m; if (!m) return;
      this.weit = m; this.wartet = false;
      if (m === "aufwaermen") this.bereiche = Object.fromEntries(BEREICHE.map(b => [b, false]));
      if (m === "basketball") this.wuerfe = 0;
      if (m === "voelkerball") { this.stehen = FIGUREN.map(() => true); this.krone = 0; this.figurRuhe = 0; }
      if (m === "elemente") { this.ansagen = this.gemischt(["feuer", "wasser", "sturm"]); this.ansageNr = 0; this.ansageUhr = ANSAGE; }
      if (m === "aufraeumen") { this.geraete = GERAETE.map(() => false); this.uhrzeit = AUFRAEUMZEIT; this.rechtzeitig = true; }
      this.melde("mission", { m });
      if (m === "elemente") this.melde("ansage", { a: this.ansagen[0] });
    }
    gemischt(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    mische() { this.folge = ["aufwaermen", ...this.gemischt(MITTE), "aufraeumen"]; this.folgeNr = 0; }
    get naechste() { return this.folge[this.folgeNr]; }
    get ansage() { return this.mission === "elemente" ? this.ansagen[this.ansageNr] : null; }
    geschafft(p = PUNKTE.geschafft) {
      const m = this.mission; this.missionen++; this.folgeNr++; this.mission = null;
      this.melde("geschafft", { m, p: this.plus(p) });
      if (this.folgeNr >= this.folge.length) {
        this.melde("finale", { p: this.plus(PUNKTE.finale) }); this.weit = "finale"; this.finale = this.pause = true; this.vorhang = 0; this.kugelnRein(); return;
      }
      this.wartet = true; this.pfeifRuhe = 1.2;                         // die Trillerpfeife startet die naechste Mission
      if (++this.fertigeMissionen === this.vorhangNach) { this.vorhang = VORHANG.dauer; this.melde("vorhang"); }
    }
    // Jeder Treffer meldet hier, wo er war: trampolin, bank, seil, matte, kasten, korb, garage oder eck
    station(ort, x, y) {
      if (this.mission === "aufwaermen" && this.bereiche[ort] === false) {
        this.bereiche[ort] = true; this.melde("bereich", { ort, x, y, p: this.plus(PUNKTE.bereich) });
        if (BEREICHE.every(b => this.bereiche[b])) this.geschafft();
      } else if (this.mission === "basketball" && ort === "korb") {   // egal, welcher Korb
        if (++this.wuerfe >= WUERFE) this.geschafft();
      } else if (this.mission === "elemente") {
        const ziel = { feuer: ["eck"], wasser: ["bank", "seil", "korb"], sturm: ["garage"] }[this.ansage];
        if (!ziel.includes(ort)) return;
        const a = this.ansage, p = this.plus(PUNKTE.ansage + 100 * Math.ceil(Math.max(0, this.ansageUhr)));
        this.ansageNr++; this.ansageUhr = ANSAGE; this.melde("gerettet", { a, x, y, p });
        if (this.ansageNr >= this.ansagen.length) this.geschafft(); else this.melde("ansage", { a: this.ansage });
      } else if (this.mission === "aufraeumen" && ort === "garage" && this.geraete.every(Boolean)) {
        this.geschafft(PUNKTE.geschafft * (this.rechtzeitig ? 2 : 1));
      }
    }
    // Beim Aufraeumen bleibt das Tor zu, bis alle Geraete getroffen sind
    get torOffen() { return this.kugeln.some(q => q.weg?.art === "garage") || this.garageRuhe <= 0 && !(this.mission === "aufraeumen" && !this.geraete.every(Boolean)); }
    kronenort() { const s = SCHIENEN[this.kronenSchiene], t = 0.5 + 0.5 * Math.sin(this.zeit * 1.1); return { x: s.x0 + (s.x1 - s.x0) * t, y: s.y, r: 15 }; }

    schritt() {
      super.schritt();
      if (!this.laeuft) return;
      for (const r of ["korbRuhe", "pfeifRuhe", "seilRuhe", "matteRuhe", "kastenRuhe", "garageRuhe", "figurRuhe"]) this[r] -= DTT;
      this.eckRuhe[0] -= DTT; this.eckRuhe[1] -= DTT;
      if (!this.kugeln.some(k => !k.bahn)) return;                      // Uhren laufen nur, wenn eine Kugel im Spiel ist
      if (this.vorhang > 0 && (this.vorhang -= DTT) <= 0) { this.vorhang = 0; this.melde("vorhangauf"); }
      if (this.kasten === 0 && (this.kastenUhr -= DTT) <= 0 && !this.kugeln.some(k => Math.hypot(k.x - KASTEN.x, k.y - 378) < 50)) { this.kasten = KASTEN.teile.length; this.melde("kastensteht"); }
      if (this.mission === "elemente" && this.ansageUhr > 0) this.ansageUhr -= DTT;
      if (this.mission === "aufraeumen" && this.uhrzeit > 0 && (this.uhrzeit -= DTT) <= 0) { this.rechtzeitig = false; this.melde("klingel"); }
    }
    kreis(k, z, e) {                   // Stoss an einem runden Hindernis; gibt die Aufprallgeschwindigkeit oder null zurueck
      const dx = k.x - z.x, dy = k.y - z.y, d = Math.hypot(dx, dy);
      if (d >= z.r + RAD || d === 0) return null;
      return { nx: dx / d, ny: dy / d, v: this.stoss(k, dx / d, dy / d, z.r + RAD - d, e) };
    }
    folge_(k) {                        // Kugel ist auf Langbank, Kletterseil, im Geheimgang oder in der Garage
      const w = k.weg; k.still = 0;
      if (w.art === "garage") {
        k.x = GARAGE.x0 + 44; k.y = GARAGE.y0 + 26; k.vx = k.vy = 0;
        if ((w.t -= DTT) <= 0) { k.weg = null; k.y = GARAGE.y1 + RAD + 4; k.vx = -170 - this.rnd() * 60; k.vy = 70; this.garageRuhe = GARAGE.ruhe; this.melde("spuckt", { x: k.x, y: k.y }); }
        return;
      }
      const W = WEGE[w.art];
      if (w.art === "bank") { const p = W.bei(w.s); w.v += SCHWER * BANKSCHWERE * p.dy * DTT; } else w.v = w.art === "seil" ? SEILTEMPO : GANGTEMPO;
      w.s += w.v * DTT;
      const p = W.bei(w.s); k.x = p.x; k.y = p.y; k.vx = p.dx * w.v; k.vy = p.dy * w.v;
      if (w.s <= 0) { k.weg = null; k.y += 4; return; }                  // zu langsam: rollt vorne wieder herunter
      if (w.s < W.laenge) return;
      k.weg = null;
      if (w.art === "bank") {          // Sprung von der Bank: Das Tempo oben entscheidet, bei welchem Korb die Kugel landet
        k.vx = 8 + Math.min(1, w.v / 760) * 92; k.vy = -425; this.werte.baenke++; this.statistik.rampen++;
        this.melde("langbank", { x: k.x, y: k.y, p: this.plus(PUNKTE.bank) }); this.station("bank", k.x, k.y);
      } else if (w.art === "seil") {
        k.vx = 150; k.vy = -190; this.seilRuhe = 0.6; this.melde("seiloben", { x: k.x, y: k.y, p: this.plus(PUNKTE.seil) }); this.station("seil", k.x, k.y);
      } else {                         // Der Geheimgang endet im Geraeteraum, dort spuckt das Tor die Kugel aus
        this.kastenUhr = Math.min(this.kastenUhr, 2); k.weg = { art: "garage", t: 0.6 }; this.melde("gang", { x: k.x, y: k.y }); this.station("garage", 314, 440);
      }
    }
    bewege(k) {
      if (k.weg) return this.folge_(k);
      k.vy += SCHWER * DTT;
      const v = Math.hypot(k.vx, k.vy);
      if (v > K.VMAX) { k.vx *= K.VMAX / v; k.vy *= K.VMAX / v; }
      k.vx *= 0.99994; k.vy *= 0.99994;
      const yVor = k.y;
      k.x += k.vx * DTT; k.y += k.vy * DTT;
      if (k.bahn) {
        if (k.y > 640) { k.y = 640; if (k.vy > 0) k.vy = k.vy > 60 ? -k.vy * 0.25 : 0; }
        if (k.x < 350 || (k.x - 358) * 62 + (k.y - 190) * 37 < -560) {
          k.bahn = false; k.frisch = true; if (!this.pause && !this.schutzBenutzt) this.schutz = K.SCHUTZZEIT;
          this.melde("imspiel");
        }
      }
      for (const w of WAENDE) {
        if (w.klappe && k.bahn) continue;
        const c = this.kapsel(k, w); if (!c) continue;
        const auf = this.stoss(k, c.nx, c.ny, c.tief, w.e);
        if (w.schleuder && auf > 60 && c.nx * w.schleuder > 0 && c.t > 0.08 && c.t < 0.92) {
          k.vx += c.nx * 330; k.vy += c.ny * 330; this.melde("schleuder", { s: w.schleuder });
        } else if (auf > 180) this.melde("wand", { v: auf });
      }
      if (this.vorhang > 0) { const c = this.kapsel(k, VORHANGWAND); if (c && this.stoss(k, c.nx, c.ny, c.tief, 0.25) > 90) this.melde("vorhangtreffer", { x: c.px, y: c.py }); }
      // Garagentor: offen faengt es die Kugel, zu ist es eine Wand
      const g = this.kapsel(k, TOR);
      if (g && !k.bahn) {
        if (this.torOffen && !this.kugeln.some(q => q.weg?.art === "garage") && yVor > GARAGE.y1) {
          k.weg = { art: "garage", t: GARAGE.halt }; this.melde("garage", { x: 314, y: 440, p: this.plus(PUNKTE.garage) }); this.station("garage", 314, 440); return;
        }
        if (this.stoss(k, g.nx, g.ny, g.tief, 0.45) > 60) this.melde("torzu", { x: g.px, y: g.py });
      }
      for (const b of TRAMPOLINE) {
        const c = this.kreis(k, b, 0.5); if (!c) continue;
        const vn = k.vx * c.nx + k.vy * c.ny; if (vn < 430) { k.vx += (430 - vn) * c.nx; k.vy += (430 - vn) * c.ny; }
        const w = (this.rnd() - 0.5) * 40; k.vx += -c.ny * w; k.vy += c.nx * w;
        const s = this.statistik; s.serie = this.zeit - s.letzterBumper < 1.5 ? s.serie + 1 : 1; s.letzterBumper = this.zeit; s.besteSerie = Math.max(s.besteSerie, s.serie);
        this.melde("trampolin", { i: b.i, x: b.x, y: b.y, p: this.plus(PUNKTE.trampolin) }); this.station("trampolin", b.x, b.y);
      }
      // Der Ball klemmt in der Ecke. Frisch abgeschossene Kugeln prallen nur ab, herunter holt ihn ein kraeftiger Treffer aus dem Spiel
      if (this.dachballDa) { const c = this.kreis(k, DACHBALL, 0.5); if (c && !k.frisch && c.v > DACHBALL.kraft) {
        this.dachballDa = false; this.kugelzahl++; this.melde("dachball", { x: DACHBALL.x, y: DACHBALL.y, p: this.plus(PUNKTE.dachball) });
      } else if (c && c.v > 60) this.melde("klemmt", { x: DACHBALL.x, y: DACHBALL.y }); }
      for (const e of ECKEN) for (const [ay, by] of [[e.y0, e.ym], [e.ym, e.y1]]) {
        const oben = ay === e.y0, c = this.kapsel(k, { ax: oben ? e.x : e.x + e.s * e.b, ay, bx: oben ? e.x + e.s * e.b : e.x, by, r: 3 }); if (!c) continue;
        this.stoss(k, c.nx, c.ny, c.tief, 0.5);
        const vn = k.vx * c.nx + k.vy * c.ny; if (vn < 330) { k.vx += (330 - vn) * c.nx; k.vy += (330 - vn) * c.ny; }
        if (!oben) { k.vx = e.s * Math.max(ECKTEMPO, e.s * k.vx); k.vy = Math.min(k.vy, -40); }   // auch von unten zur Hallenmitte, nie in die Aussenbahn
        if (this.eckRuhe[e.i] > 0) continue;
        this.eckRuhe[e.i] = 0.25; this.melde("eck", { i: e.i, x: e.x + e.s * 22, y: e.ym, p: this.plus(PUNKTE.eck) }); this.station("eck", e.x + e.s * 22, e.ym);
      }
      // Sprungkasten: jeder Treffer nimmt das oberste Teil weg
      if (this.kasten > 0) {
        const n = KASTEN.teile.length, oben = KASTEN.y + (n - this.kasten) * KASTEN.h, unten = KASTEN.y + n * KASTEN.h, bo = KASTEN.teile[n - this.kasten] / 2, bu = KASTEN.teile[n - 1] / 2, x = KASTEN.x;
        for (const [ax, ay, bx, by] of [[x - bo, oben, x, oben - 5], [x, oben - 5, x + bo, oben], [x + bo, oben, x + bu, unten], [x + bu, unten, x - bu, unten], [x - bu, unten, x - bo, oben]]) {
          const c = this.kapsel(k, { ax, ay, bx, by, r: 2 }); if (!c) continue;
          if (this.stoss(k, c.nx, c.ny, c.tief, 0.45) > 60 && this.kastenRuhe <= 0) {
            this.kasten--; this.kastenRuhe = 0.35; if (!this.kasten) this.kastenUhr = KASTEN.neu;
            this.melde("kasten", { x, y: 340, rest: this.kasten, p: this.plus(PUNKTE.kasten * (this.kasten ? 1 : 4)) }); this.station("kasten", x, 378); break;
          }
        }
      } else if (!k.bahn && this.kastenRuhe <= 0 && k.vy < 0 && Math.hypot(k.x - KASTEN.x, k.y - 382) < 22) {
        k.weg = { art: "gang", s: 0, v: GANGTEMPO }; this.melde("gangein", { x: KASTEN.x, y: 384, p: this.plus(PUNKTE.gang) }); return;
      }
      if (this.mission === "voelkerball") {
        for (const f of FIGUREN) if (this.stehen[f.i] && this.kreis(k, f, 0.6)) {
          this.stehen[f.i] = false; this.werte.figuren++; this.melde("figur", { i: f.i, x: f.x, y: f.y, p: this.plus(PUNKTE.figur) });
          if (!this.stehen.some(Boolean)) { this.figurRuhe = 0.8; this.melde("krone"); }
        }
        if (!this.stehen.some(Boolean) && this.figurRuhe < 0.4) {
          const o = this.kronenort(), c = this.kreis(k, o, 0.7);
          if (c && this.figurRuhe <= 0) {
            this.figurRuhe = 0.4; this.krone++; this.melde("kronentreffer", { x: o.x, y: o.y, rest: KRONENLEBEN - this.krone, p: this.plus(PUNKTE.krone) });
            if (this.krone >= KRONENLEBEN) { this.werte.figuren++; this.geschafft(); }
          }
        }
      }
      for (const f of this.flipper) {
        const c = this.kapsel(k, { ax: f.x, ay: f.y, bx: f.x + Math.cos(f.w) * f.s * f.l, by: f.y + Math.sin(f.w) * f.l, r: f.r }); if (!c) continue;
        const om = f.om * f.s; this.stoss(k, c.nx, c.ny, c.tief, 0.25, -om * (c.py - f.y), om * (c.px - f.x));
      }
      if (k.y > 200 && !k.bahn) k.frisch = false;
      if (!k.bahn) this.beruehrt(k, yVor);
      const gehalten = this.flipper.some(f => f.an) && k.y > 560 + T;
      k.still = !k.bahn && !k.weg && !gehalten && Math.hypot(k.vx, k.vy) < 14 ? k.still + DTT : 0;
      if (k.still > 1.5) { k.vx += (this.rnd() - 0.5) * 260; k.vy -= 160; k.still = 0; this.melde("schubs", { x: k.x, y: k.y }); }
    }
    beruehrt(k, yVor) {                // alles, worueber die Kugel nur rollt oder faellt
      if (k.vy < -200 && yVor >= 456 && k.y < 456 && Math.abs(k.x - 97) < 17) { k.weg = { art: "bank", s: 0, v: Math.hypot(k.vx, k.vy) }; this.melde("bankein", { x: k.x, y: k.y }); return; }
      if (k.vy < -40 && this.seilRuhe <= 0 && k.x < 62 && k.y < 440 && k.y > 330 && !this.kugeln.some(q => q.weg?.art === "seil")) {
        k.weg = { art: "seil", s: Math.max(0, 432 - k.y), v: SEILTEMPO }; this.melde("seil", { x: k.x, y: k.y }); return;
      }
      if (k.x > MATTE.x0 && k.x < MATTE.x1 && k.y > MATTE.y0 && k.y < MATTE.y1) {
        const b = Math.exp(-7 * DTT); k.vx *= b; k.vy *= b;
        if (this.matteRuhe <= 0) { this.melde("matte", { x: k.x, y: k.y }); this.station("matte", k.x, k.y); }
        this.matteRuhe = 0.8;
      }
      for (const b of KOERBE) if (yVor < b.y && k.y >= b.y && Math.abs(k.x - b.x) < b.w && this.korbRuhe <= 0) {
        this.korbRuhe = 0.3; k.vx *= 0.25; k.vy *= 0.6; this.werte.koerbe++;
        this.melde("korb", { i: b.i, x: b.x, y: b.y, p: this.plus(PUNKTE.korb) }); this.station("korb", b.x, b.y);
      }
      if (this.wartet && this.vorhang <= 0 && this.pfeifRuhe <= 0 && Math.hypot(k.x - PFEIFE.x, k.y - PFEIFE.y) < PFEIFE.r) {
        this.melde("pfiff", { x: PFEIFE.x, y: PFEIFE.y, p: this.plus(PUNKTE.pfiff) }); this.starteMission(this.naechste);
      }
      if (this.mission === "aufraeumen") for (const s of GERAETE) if (!this.geraete[s.i] && Math.hypot(k.x - s.x, k.y - s.y) < s.r) {
        this.geraete[s.i] = true; this.melde("geraet", { i: s.i, x: s.x, y: s.y, p: this.plus(PUNKTE.geraet) }); if (this.geraete.every(Boolean)) this.melde("torauf");
      }
    }
    verloren() {
      const rest = this.kugeln.length + this.warteschlange;
      if (this.pause) {
        if (rest <= 1) { this.pause = this.finale = false; this.stunde++; this.dachballDa = true; this.melde("pausenende", { tag: this.stunde, fest: true }); this.starteMission("schultag"); }
        if (rest > 0) { this.melde("weg"); return; }
      }
      if (rest > 0) return;
      if (this.schutz > 0 && !this.schutzBenutzt) { this.schutzBenutzt = true; this.schutz = 0; this.melde("schutz"); this.neueKugel(); return; }
      this.melde("verloren");
      if (this.kugelNr >= this.kugelzahl) { this.laeuft = false; this.fertig = true; this.melde("ende"); return; }
      this.kugelNr++; this.schutzBenutzt = false; this.neueKugel();
    }
    ruettle() { const alt = this.kugeln; this.kugeln = alt.filter(k => !k.weg); const ja = super.ruettle(); this.kugeln = alt; return ja; }
    urkunde() {
      const s = this.statistik, pro = s.spielzeit / this.kugelzahl, mal = (n, ein, viele) => n === 1 ? "1 " + ein : n + " " + viele, stufe = this.punkte >= STUFEN[1] ? 2 : this.punkte >= STUFEN[0] ? 1 : 0;
      return { stufe, titel: ["Teilnehmerurkunde", "Siegerurkunde", "Ehrenurkunde"][stufe], bis: STUFEN[stufe] || 0, zeilen: [
        { fach: "Korbwurf", text: mal(this.werte.koerbe, "Korb", "Körbe") },
        { fach: "Bankturnen", text: this.werte.baenke + "-mal über die Langbank" },
        { fach: "Völkerball", text: mal(this.werte.figuren, "Figur abgeworfen", "Figuren abgeworfen") },
        { fach: "Ausdauer", text: Math.floor(pro / 60) + ":" + String(Math.floor(pro % 60)).padStart(2, "0") + " Minuten pro Kugel" },
        { fach: "Fairness", text: s.geruettelt + "-mal gerüttelt" }] };
    }
  }
  const STUFEN = [40000, 100000];       // Punkte fuer Sieger- und Ehrenurkunde
  return { Spiel: HallenSpiel, STUFEN, WAENDE, GARAGE, TOR, VORHANG, TRAMPOLINE, KOERBE, MATTE, KASTEN, PFEIFE, DACHBALL, ECKEN, FIGUREN, SCHIENEN, GERAETE, BALKEN, WEGE, BEREICHE, WUERFE, ANSAGE, AUFRAEUMZEIT, KRONENLEBEN, PUNKTE };
})();
if (typeof module !== "undefined") module.exports = Halle;
