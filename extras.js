// Stempelkarte, Kugeln und Herausforderung per Code. Gespeichert wird nur im eigenen Browser.
const Extras = (() => {
  const FELDER = 10, TINTE = "#1d2b57";
  const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem("pinball-" + k)) ?? sonst; } catch { return sonst; } };
  const sichere = (k, v) => { try { localStorage.setItem("pinball-" + k, JSON.stringify(v)); } catch {} };
  const ganz = n => Math.max(0, Math.floor(Number(n)) || 0);

  // ---------- Kugeln: zeichnen im Kreis mit Radius 1 um den Nullpunkt ----------
  const kreis = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); };
  const strich = (c, w, f, ...p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.lineWidth = w; c.strokeStyle = f; c.stroke(); };
  const vieleck = (c, n, r, r2, f) => { c.beginPath(); for (let i = 0; i < n; i++) { const w = i / n * 6.2832 - 1.5708, s = i % 2 ? r2 : r; c.lineTo(Math.cos(w) * s, Math.sin(w) * s); } c.closePath(); c.fillStyle = f; c.fill(); };
  const KUGELN = {
    stahl: ["Stahlkugel", c => kreis(c, 0, 0, 1, "#8f9ab3")],
    murmel: ["Murmel", c => { kreis(c, 0, 0, 1, "#58c7c0"); c.lineWidth = 0.34; c.strokeStyle = "#e85a7a"; c.beginPath(); c.arc(-0.5, 0, 0.75, -0.9, 0.9); c.stroke(); c.strokeStyle = "#fff"; c.beginPath(); c.arc(0.75, 0, 0.75, 2.2, 4.1); c.stroke(); }],
    fussball: ["Fußball", c => { kreis(c, 0, 0, 1, "#fff"); for (let i = 0; i < 5; i++) { const w = i / 5 * 6.2832 - 1.5708; strich(c, 0.13, TINTE, [Math.cos(w) * 0.4, Math.sin(w) * 0.4], [Math.cos(w), Math.sin(w)]); } vieleck(c, 5, 0.46, 0.46, TINTE); }],
    radierer: ["Radiergummi", c => { kreis(c, 0, 0, 1, "#f08a94"); c.beginPath(); c.arc(0, 0, 1, -1.2, 1.94); c.closePath(); c.fillStyle = "#5f93dd"; c.fill(); strich(c, 0.14, "#fff", [0.36, -0.93], [-0.36, 0.93]); }],
    smiley: ["Smiley", c => { kreis(c, 0, 0, 1, "#ffd83a"); kreis(c, -0.35, -0.22, 0.14, TINTE); kreis(c, 0.35, -0.22, 0.14, TINTE); c.beginPath(); c.arc(0, 0.05, 0.52, 0.3, 2.84); c.lineWidth = 0.17; c.strokeStyle = TINTE; c.stroke(); }],
    globus: ["Globus", c => { kreis(c, 0, 0, 1, "#4a9fe6"); c.save(); c.beginPath(); c.arc(0, 0, 1, 0, 7); c.clip(); kreis(c, -0.5, -0.4, 0.48, "#3fa35b"); kreis(c, -0.2, 0.05, 0.3, "#3fa35b"); kreis(c, 0.65, 0.35, 0.48, "#3fa35b"); kreis(c, 0.1, 0.95, 0.3, "#fff"); c.restore(); }],
    apfel: ["Pausenapfel", c => { kreis(c, 0, 0, 1, "#e0483f"); strich(c, 0.18, "#6d4119", [0, -0.35], [0.08, -0.85]); c.beginPath(); c.ellipse(0.42, -0.62, 0.32, 0.17, -0.5, 0, 7); c.fillStyle = "#7fd06a"; c.fill(); }],
    gold: ["Goldkugel", c => { kreis(c, 0, 0, 1, "#f2b01e"); vieleck(c, 10, 0.72, 0.32, "#fff3b0"); }],
  };
  function kugel(c, art, x, y, r, dreh = 0) {
    c.save(); c.translate(x, y); c.save(); c.scale(r, r); c.lineCap = "round"; c.rotate(art === "stahl" ? 0 : dreh); (KUGELN[art] || KUGELN.stahl)[1](c); c.restore();
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = r * 0.27; c.strokeStyle = TINTE; c.stroke();
    kreis(c, -r * 0.32, -r * 0.35, r * (art === "stahl" ? 0.31 : 0.18), "#fff"); c.restore();
  }

  // ---------- Stempelkarte ----------
  const roh = lies("stempel", {}) || {};
  const karte = { n: ganz(roh.n), frei: (Array.isArray(roh.frei) ? roh.frei : []).filter(k => k in KUGELN && k !== "stahl"), kugel: roh.kugel in KUGELN ? roh.kugel : "stahl" };
  if (karte.kugel !== "stahl" && !karte.frei.includes(karte.kugel)) karte.kugel = "stahl";
  let runde = [];                       // Gruende fuer die Stempel dieser Runde
  const volle = () => Math.floor(karte.n / FELDER);
  const wahl = () => Math.max(0, Math.min(volle(), Object.keys(KUGELN).length - 1) - karte.frei.length);
  function stempel(grund) { karte.n++; runde.push(grund); sichere("stempel", karte); }
  function waehle(art) {
    if (!(art in KUGELN)) return false;
    if (art !== "stahl" && !karte.frei.includes(art)) { if (!wahl()) return false; karte.frei.push(art); }
    karte.kugel = art; sichere("stempel", karte); return true;
  }
  // Fuer die Anzeige: Nach dem zehnten Stempel bleibt die volle Karte sichtbar, bis die Kugel ausgesucht ist
  function felder() { const rest = karte.n % FELDER; return rest === 0 && karte.n > 0 && (wahl() || runde.length) ? FELDER : rest; }

  // ---------- Herausforderung ----------
  const ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function pruefe(text) { let h = 7; for (const z of text) h = (h * 31 + z.codePointAt(0)) % 1021; return ZEICHEN[h >> 5] + ZEICHEN[h & 31]; }
  // Codes der Turnhalle tragen ein H vor der Punktzahl
  function code(name, punkte, tisch = "schule") {
    const n = (name || "").toUpperCase().replace(/[^A-ZÄÖÜ0-9]+/g, ".").replace(/^\.+/, "").slice(0, 12).replace(/\.+$/, "") || "GAST";
    const p = (tisch === "halle" ? "H" : "") + punkte; return n + "-" + p + "-" + pruefe(n + p);
  }
  function lesen(text) {               // findet den Code auch in einer ganzen eingefuegten Nachricht
    for (const m of String(text).toUpperCase().matchAll(/([A-ZÄÖÜ0-9.]{1,12})\s*-\s*(H?\d{1,9})\s*-\s*([A-Z0-9]{2})(?![A-Z0-9])/g)) {
      const n = m[1].replace(/^\.+/, ""), p = Number(m[2].replace("H", "")), w = (m[2][0] === "H" ? "H" : "") + p;
      if (p > 0 && pruefe(n + w) === m[3]) return { name: n, punkte: p, tisch: w[0] === "H" ? "halle" : "schule", code: n + "-" + w + "-" + m[3] };
    }
    return null;
  }
  const eigene = new Set([].concat(lies("eigene", []) || [])), gewonnen = new Set([].concat(lies("gewonnen", []) || []));
  let gegner = lesen(lies("gegner", "") || "");
  return {
    FELDER, KUGELN, kugel, karte, stempel, waehle, wahl, volle, felder, code, lesen,
    get runde() { return runde; }, neueRunde() { runde = []; },
    get gegner() { return gegner; },
    fordere(g) { gegner = g; sichere("gegner", g ? g.code : ""); },
    merkeEigenen(c) { eigene.add(c); sichere("eigene", [...eigene].slice(-60)); }, istEigener: c => eigene.has(c),
    gewinne() { const neu = !gewonnen.has(gegner.code); gewonnen.add(gegner.code); sichere("gewonnen", [...gewonnen].slice(-200)); return neu; },
  };
})();
if (typeof module !== "undefined") module.exports = Extras;
