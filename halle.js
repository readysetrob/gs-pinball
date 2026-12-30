// Anzeige der Turnhalle: Bild, Meldungen und Hinweise. Die Regeln stehen in halle-kern.js, der gemeinsame Rahmen in spiel.js.
// w ist der Werkzeugkasten aus spiel.js (Zeichenflaeche, Schrift, Leuchten, Meldungen).
const Turnhalle = w => {
  const { c, spiel, uhr, ruhig, leuchte, rahmen, schrift, text, sage, zettelchen, hinweise, stempel, konfetti, zahl, TINTE } = w;
  const H = Halle, GRUEN = "#2b8a48", ROT = "#d9382f";
  const MISSION = {
    aufwaermen: ["Aufwärmen", "Triff Trampolin, Langbank, Seil, Matte und Sprungkasten."],
    basketball: ["Basketball", "Triff dreimal in einen Korb, egal in welchen."],
    voelkerball: ["Völkerball", "Wirf alle Figuren ab, zuletzt die mit der Krone."],
    elemente: ["Feuer, Wasser, Sturm", "Hör auf die Ansage und bring die Kugel schnell in Sicherheit."],
    aufraeumen: ["Aufräumen", "Triff alle drei Geräte, dann ab durchs Garagentor."],
    finale: ["Bundesjugendspiele", "Drei Kugeln, alle Punkte zählen dreifach!"],
  };
  const ORT = { trampolin: "Trampolin", bank: "Langbank", seil: "Seil", matte: "Matte", kasten: "Kasten" };
  const ANSAGE = { feuer: ["Feuer!", "Schnell in ein Eck!", 5, ROT], wasser: ["Wasser!", "Hoch auf Bank, Seil oder Korb!", 6, "#2f6fd6"], sturm: ["Sturm!", "Ab in den Geräteraum!", 7, "#51649b"] };
  const ZIEL = { feuer: ["eck"], wasser: ["bank", "seil", "korb"], sturm: ["garage"] };
  const lade = n => { const b = new Image(); b.src = "halle-" + n + ".webp"; return b; };
  const boden = lade("boden"), elemente = lade("elemente"), teile = lade("teile"), oben = lade("oben"), figuren = lade("figuren");
  const huepf = [0, 0, 0], netz = [0, 0, 0], ecke = [0, 0];
  let tor = 1, vorhang = 0, kastenRuck = 0, matteDruck = 0, pfiff = 0, kroneRuck = 0;   // Bewegungen, 0 bis 1

  function neu() { huepf.fill(0); netz.fill(0); ecke.fill(0); tor = 1; vorhang = kastenRuck = matteDruck = pfiff = kroneRuck = 0; }
  // Gibt true zurueck, wenn das Ereignis hier erledigt ist
  function verarbeite(e) {
    const plus = (dy = -24, farbe = TINTE, gross = 19) => zettelchen(Math.max(48, Math.min(330, e.x)), e.y + dy, "+" + zahl(e.p), farbe, gross), ton = (n, d) => Ton.spiele("h_" + n, d);
    switch (e.typ) {
      case "flipper": case "schleuder": ton(e.typ); return true;
      case "trampolin": huepf[e.i] = 1; plus(-28, TINTE, 17); ton("trampolin", e); return true;
      case "korb": netz[e.i] = 1; if (spiel.mission === "basketball") zettelchen(e.x, e.y - 34, "Korb " + (spiel.wuerfe + 1) + "!", "#c9501f", 28); else plus(-34, "#c9501f", 24); ton("korb"); return true;
      case "bankein": ton("bank"); return true;
      case "langbank": plus(30, "#8a5a22", 20); return true;
      case "seil": ton("seil"); return true;
      case "seiloben": plus(40, "#8a5a22", 20); return true;
      case "matte": matteDruck = 1; ton("matte"); return true;
      case "kasten": kastenRuck = 1; plus(-6, "#8a5a22", e.rest ? 18 : 24); if (!e.rest) sage("Geheimgang offen!", "Schieß die Kugel hinein", 2); ton("kasten", e); return true;
      case "kastensteht": ton("kasten", { rest: 1 }); return true;
      case "gangein": sage("Geheimgang!", "Weiter zum Geräteraum", 2); zettelchen(e.x, e.y - 20, "+" + zahl(e.p), "#6b3fb0", 28); ton("gang"); return true;
      case "gang": ton("tor"); return true;
      case "garage": plus(34, TINTE, 20); ton("tor"); return true;
      case "spuckt": ton("plopp"); return true;
      case "torzu": ton("torzu"); return true;
      case "torauf": sage("Tor auf!", "Ab in den Geräteraum!", 2.4); ton("tor"); return true;
      case "eck": ecke[e.i] = 1; plus(-30, "#c9501f", 17); ton("eck"); return true;
      case "klemmt": zettelchen(e.x + 34, e.y + 34, "Klemmt noch!", "#51649b", 17); ton("eck"); return true;
      case "dachball": sage("Extrakugel!", "Der Ball ist wieder frei", 3); zettelchen(e.x + 34, e.y + 60, "Extrakugel!", ROT, 28); konfetti(); ton("jubel"); return true;
      case "bereich": zettelchen(189, 500, ORT[e.ort] + " ✓", GRUEN, 26); return true;
      case "figur": zettelchen(e.x, e.y - 26, "Raus! +" + zahl(e.p), ROT, 21); ton("ball"); return true;
      case "krone": sage("Jetzt die Krone!", "Dreimal treffen", 2.6); ton("fanfare"); return true;
      case "kronentreffer": kroneRuck = 1; zettelchen(e.x, e.y - 42, e.rest ? "Noch " + e.rest + "!" : "Abgeworfen!", "#a86a00", 26); ton("ball"); if (!e.rest) ton("fanfare"); return true;
      case "ansage": w.ohneHinweis(); sage(ANSAGE[e.a][0], ANSAGE[e.a][1], 2); setTimeout(() => ton(e.a), spiel.ansageNr ? 500 : 900); return true;
      case "gerettet": zettelchen(189, 500, "Sicher! +" + zahl(e.p), GRUEN, 28); Ton.spiele("schutz"); return true;
      case "geraet": plus(-20, GRUEN, 23); ton("ball"); return true;
      case "klingel": sage("Es klingelt!", "Räum trotzdem fertig auf", 2.6); Ton.spiele("pause"); return true;
      case "pfiff": pfiff = 1; plus(-24, "#a86a00", 20); ton("pfiff"); return true;
      case "vorhang": sage("Umbaupause!", "Der Trennvorhang kommt", 2.6); ton("motor"); return true;
      case "vorhangauf": ton("motor"); return true;
      case "vorhangtreffer": ton("matte"); return true;
      case "mission": w.zeigeMission(e.m); if (e.m !== "aufwaermen" || spiel.stunde > 1) sage(MISSION[e.m][0] + "!", "Los geht’s", 1.6); return true;
      case "geschafft": stempel(MISSION[e.m][0]); zettelchen(189, 470, "Geschafft! +" + zahl(e.p), GRUEN, 32); Ton.spiele("fach"); ton("jubel"); konfetti(); w.warte(); return true;
      case "finale": stempel("Bundesjugendspiele"); w.zeigeMission("finale"); sage("Bundesjugendspiele!", "Alles zählt dreifach", 3); ton("start"); Ton.pausenlaerm(true); konfetti(); return true;
      case "pausenende": Ton.pausenlaerm(false); sage("Neue Sportstunde!", "Stunde " + e.tag + " beginnt", 2.6); return true;
      case "verloren": sage("Oh nein!", spiel.kugelNr < spiel.kugelzahl || spiel.laeuft ? "Kugel " + spiel.kugelNr + " von " + spiel.kugelzahl : ""); ton("verloren"); return true;
    }
    return false;
  }

  // ---------- Zeichnen ----------
  const da = b => b.naturalWidth > 0;
  function stueck(b, x, y, br, h, dx = 0, dy = 0, m = 1) {            // Ausschnitt einer Ebene an derselben Stelle zeichnen, auf Wunsch verschoben oder vergroessert
    if (!da(b) || br <= 0 || h <= 0) return;
    const k = b.naturalWidth / 415; c.drawImage(b, x * k, y * k, br * k, h * k, x + dx - br * (m - 1) / 2, y + dy - h * (m - 1) / 2, br * m, h * m);
  }
  function figur(nr, x, y, m = 1, dreh = 0) {                           // x, y = Mitte
    if (!da(figuren)) return;
    const k = figuren.naturalWidth / 400; c.save(); c.translate(x, y); c.rotate(dreh); c.drawImage(figuren, nr * 50 * k, 0, 50 * k, 76 * k, -25 * m, -36 * m, 50 * m, 76 * m); c.restore();
  }
  function wichtig(ort) {                                        // 1 = gerade gesucht, 0.6 = gibt Punkte, 0.2 = im Moment nebensaechlich
    switch (spiel.mission) {
      case "aufwaermen": return spiel.bereiche[ort] === false ? 1 : 0.25;
      case "basketball": return ort === "korb" ? 1 : 0.2;
      case "voelkerball": return 0.2;
      case "elemente": return ZIEL[spiel.ansage]?.includes(ort) ? 1 : 0.15;
      case "aufraeumen": return ort === "garage" && spiel.geraete.every(Boolean) ? 1 : 0.2;
      default: return spiel.finale ? 1 : 0.5;
    }
  }
  const linie = p => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); };
  const bankKanten = [versetzt(H.WEGE.bank.punkte, -16), versetzt(H.WEGE.bank.punkte, 16)];
  function lichter() {
    const eilig = o => spiel.mission === "elemente" && wichtig(o) === 1 ? 6.5 : 3.2, W = o => wichtig(o);
    for (const b of H.TRAMPOLINE) leuchte(() => { c.beginPath(); c.arc(b.x, b.y, 26, 0, 7); }, W("trampolin"), b.i * 2.1);
    for (const b of H.KOERBE) leuchte(() => { c.beginPath(); c.ellipse(b.x, b.y, 17, 8, 0, 0, 7); }, wichtig("korb"), b.i, eilig("korb"));
    leuchte(() => rahmen(97, 125, 43, 19, 6), W("matte"));
    leuchte(() => linie([[44, 215], [44, 432]]), W("seil"), 0, eilig("seil"));
    if (spiel.kasten) leuchte(() => rahmen(152, 402 - spiel.kasten * 6, 23, spiel.kasten * 6, 4), W("kasten")); else leuchte(() => { c.beginPath(); c.ellipse(152, 386, 20, 14, 0, 0, 7); }, 1, 0, 6);
    if (spiel.torOffen) leuchte(() => linie([[H.GARAGE.x0 + 6, 455], [H.GARAGE.x1 - 6, 455]]), Math.max(0.35, W("garage")), 0, eilig("garage"));
    for (const e of H.ECKEN) leuchte(() => { linie([[e.x, e.y0], [e.x + e.s * e.b, e.ym], [e.x, e.y1]]); c.closePath(); }, W("eck"), e.i, eilig("eck"));
    if (spiel.dachballDa) leuchte(() => { c.beginPath(); c.arc(H.DACHBALL.x, H.DACHBALL.y, 15, -0.5, 2.1); }, 0.6, 1);
    if (spiel.wartet && spiel.vorhang <= 0) leuchte(() => { c.beginPath(); c.arc(190, 428, 19, 0, 7); }, 1, 0, 6);
  }
  const haken = (x, y) => schrift("✓", x, y, 26, GRUEN);
  function unten(dt) {
    const naehern = (a, z, v) => a + Math.max(-v * dt, Math.min(v * dt, z - a));
    tor = naehern(tor, spiel.torOffen ? 1 : 0, 3); vorhang = naehern(vorhang, spiel.vorhang > 0 ? 1 : 0, 1.6);
    kastenRuck = Math.max(0, kastenRuck - dt * 5); matteDruck = Math.max(0, matteDruck - dt * 3); pfiff = Math.max(0, pfiff - dt * 2); kroneRuck = Math.max(0, kroneRuck - dt * 3);
    if (da(boden)) c.drawImage(boden, 0, 0, 415, 720);
    // Garagentor faehrt nach oben unters Dach
    const G = H.GARAGE, hoehe = (G.y1 - G.y0 + 4) * (1 - tor);
    if (hoehe > 0.5) stueck(teile, G.x0, G.y1 + 3 - hoehe, G.x1 - G.x0, hoehe, 0, -(G.y1 - G.y0 + 4) * tor);
    if (tor > 0.9) text("↑ Geräteraum", 314, 440, 14, "#cfd8ee");
    lichter();
    if (da(elemente)) {
      c.drawImage(elemente, 0, 0, 415, 720);
      for (const b of H.TRAMPOLINE) if (huepf[b.i] > 0) { huepf[b.i] = Math.max(0, huepf[b.i] - dt * 6); const m = 1 + 0.2 * huepf[b.i]; c.save(); c.beginPath(); c.arc(b.x, b.y, 28 * m, 0, 7); c.clip(); stueck(elemente, b.x - 29, b.y - 29, 58, 58, 0, 0, m); c.restore(); }
      for (const b of H.KOERBE) if (netz[b.i] > 0) { netz[b.i] = Math.max(0, netz[b.i] - dt * 2.5); c.beginPath(); c.ellipse(b.x, b.y, 17 + 16 * (1 - netz[b.i]), 8 + 9 * (1 - netz[b.i]), 0, 0, 7); c.lineWidth = 4; c.strokeStyle = `rgba(232,96,44,${netz[b.i]})`; c.stroke(); }
    }
    for (const e of H.ECKEN) if (ecke[e.i] > 0) {                       // Feuerecke zuckt wie ein Bumper
      ecke[e.i] = Math.max(0, ecke[e.i] - dt * 6); const m = 1 + 0.25 * ecke[e.i], x = e.s > 0 ? e.x - 3 : e.x - e.b - 3; c.save(); c.beginPath(); c.rect(24, 440, 331, 100); c.clip(); stueck(elemente, x, e.y0 - 4, e.b + 6, e.y1 - e.y0 + 8, 0, 0, m); c.restore();
    }
    // Trillerpfeife: blass wie Deko, solange sie nichts startet
    { const an = pfiff > 0 || (spiel.wartet && spiel.vorhang <= 0); c.globalAlpha = an ? 1 : 0.2; stueck(teile, 164, 408, 56, 44, 0, 0, an && !ruhig ? 1.05 + 0.06 * Math.sin(uhr() * 9) : 1); c.globalAlpha = 1; }
    if (matteDruck > 0) { c.fillStyle = `rgba(255,255,255,${matteDruck * 0.45})`; rahmen(97, 125, 40, 16, 6); c.fill(); }
    if (pfiff > 0 || (spiel.wartet && spiel.vorhang <= 0)) for (const a of [-0.5, 0, 0.5]) { const r = 6 + (ruhig ? 2 : 3 * Math.sin(uhr() * 9)) + 8 * pfiff; c.beginPath(); c.moveTo(218 + 4 * Math.cos(a), 418 + 4 * Math.sin(a) * 2); c.lineTo(218 + (4 + r) * Math.cos(a), 418 + (4 + r) * Math.sin(a) * 1.6); c.lineWidth = 3; c.strokeStyle = "#e39a12"; c.stroke(); }
    // Sprungkasten aus so vielen Teilen, wie noch stehen; sonst der Geheimgang
    const K = H.KASTEN, weg = K.teile.length - spiel.kasten;
    if (spiel.kasten) stueck(teile, 62, K.y + weg * K.h - (weg ? 1 : 4), 60, spiel.kasten * K.h + 5, 60 + (ruhig ? 0 : Math.sin(uhr() * 60) * 3 * kastenRuck), 0);
    else { c.beginPath(); c.ellipse(152, 386, 18, 12, 0, 0, 7); c.fillStyle = "#2c3650"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTE; c.stroke(); text("↑", 152, 392, 20, "#ffe58a"); }
    if (!spiel.kasten || spiel.kugeln.some(k => k.weg?.art === "gang")) { linie(H.WEGE.gang.punkte); c.setLineDash([2, 9]); c.lineWidth = 4; c.strokeStyle = "rgba(107,63,176,.55)"; c.stroke(); c.setLineDash([]); }
    // Trennvorhang: aufgerollt haengt nur ein Stueck herunter
    const V = H.VORHANG, l = 50 + (V.y1 + 6 - V.y0 - 50) * vorhang; stueck(teile, V.x - 13, V.y1 + 6 - l, 26, l, 0, V.y0 - (V.y1 + 6 - l));
    if (spiel.dachballDa) stueck(teile, H.DACHBALL.x - 21, H.DACHBALL.y - 21, 40, 40);
    missionsbild(); zeile();
  }
  function missionsbild() {
    const t = uhr(), wipp = ruhig ? 0 : Math.sin(t * 5);
    if (spiel.mission === "aufwaermen") for (const [o, x, y] of [["trampolin", 274, 266], ["seil", 44, 454], ["matte", 97, 134], ["kasten", 152, 350]]) if (spiel.bereiche[o]) haken(x, y);
    if (spiel.mission === "voelkerball") {
      for (const f of H.FIGUREN) if (spiel.stehen[f.i]) { leuchte(() => { c.beginPath(); c.arc(f.x, f.y, 14, 0, 7); }, 1, f.i, 4); figur(0, f.x, f.y - (ruhig ? 0 : Math.abs(Math.sin(t * 5 + f.i * 1.3)) * 4), 0.72); }
      const s = H.SCHIENEN[spiel.kronenSchiene]; linie([[s.x0, s.y + 15], [s.x1, s.y + 15]]); c.setLineDash([1, 8]); c.lineWidth = 3.5; c.strokeStyle = "#d39a00"; c.stroke(); c.setLineDash([]);
      if (!spiel.stehen.some(Boolean)) {
        const o = spiel.kronenort(); leuchte(() => { c.beginPath(); c.arc(o.x, o.y, 17, 0, 7); }, 1, 0, 6); figur(1, o.x, o.y - 2, 0.82 * (1 + 0.25 * kroneRuck), wipp * 0.12);
        for (let i = 0; i < H.KRONENLEBEN; i++) { c.beginPath(); c.arc(o.x - 10 + i * 10, o.y + 28, 3.6, 0, 7); c.fillStyle = i < H.KRONENLEBEN - spiel.krone ? ROT : "#fffef9"; c.fill(); c.lineWidth = 1.8; c.strokeStyle = TINTE; c.stroke(); }
      }
    }
    if (spiel.mission === "elemente") {
      const nr = ANSAGE[spiel.ansage][2], y = wipp * 3;
      for (const [x, y0] of { feuer: [[70, 486], [308, 486]], wasser: [[98, 480], [72, 400], [238, 68], [284, 48], [328, 78]], sturm: [[314, 480]] }[spiel.ansage]) figur(nr, x, y0 + y, 0.66);
    }
    if (spiel.mission === "aufraeumen") for (const s of H.GERAETE) if (!spiel.geraete[s.i]) {
      leuchte(() => { c.beginPath(); c.arc(s.x, s.y, 17, 0, 7); }, 1, s.i, 5); c.fillStyle = "#fffef9"; c.beginPath(); c.arc(s.x, s.y, 18, 0, 7); c.fill(); figur(2 + s.i, s.x, s.y, 0.72, wipp * 0.15);
    }
  }
  // Zwei Zeilen auf dem Hallenboden zwischen den Schleudern: Meldung, sonst Stand der Mission
  function stand() {
    const n = x => Math.max(0, Math.ceil(x)), sek = x => n(x) === 1 ? "noch 1 Sekunde" : "noch " + n(x) + " Sekunden";
    if (spiel.finale) return ["Bundesjugendspiele!", "Alles zählt dreifach"];
    if (spiel.bereit() && uhr() % 5 > 2.5) return ["Kugel " + spiel.kugelNr + " von " + spiel.kugelzahl, w.abschusshilfe()];
    if (spiel.wartet) return spiel.vorhang > 0 ? ["Umbaupause", sek(spiel.vorhang)] : ["Triff die Pfeife!", "Dann: " + MISSION[spiel.naechste][0]];
    switch (spiel.mission) {
      case "aufwaermen": { const r = H.BEREICHE.filter(b => !spiel.bereiche[b]).map(b => ORT[b]); return ["Aufwärmen " + (5 - r.length) + "/5", r.length > 2 ? "Triff alle Bereiche" : "Fehlt: " + r.join(", ")]; }
      case "basketball": return ["Basketball " + spiel.wuerfe + "/" + H.WUERFE, "Triff irgendeinen Korb"];
      case "voelkerball": { const r = spiel.stehen.filter(Boolean).length; return r ? ["Völkerball " + (5 - r) + "/5", "Wirf alle Figuren ab"] : ["Triff die Krone!", "Noch " + (H.KRONENLEBEN - spiel.krone) + "-mal"]; }
      case "elemente": return [ANSAGE[spiel.ansage][0] + (spiel.ansageUhr > 0 ? " " + n(spiel.ansageUhr) : ""), ANSAGE[spiel.ansage][1]];
      case "aufraeumen": { const r = spiel.geraete.filter(g => !g).length; return ["Aufräumen" + (spiel.uhrzeit > 0 ? " " + n(spiel.uhrzeit) : ""), r ? "Noch " + r + (r === 1 ? " Gerät" : " Geräte") : "Ab in den Geräteraum!"]; }
    }
    return ["", ""];
  }
  function passend(s, y, z, farbe, breit) { c.font = z + "px " + w.SCHRIFT; const b = c.measureText(s).width; schrift(s, 189, y, b > breit ? z * breit / b : z, farbe); }
  function zeile() {
    const m = w.meldung(); if (!spiel.laeuft && !m) return;
    if (!m && hinweise()) return;                                       // spiel.js zeigt dort gerade die Aufgabe
    const [a, b] = m ? [m.oben, m.unten] : stand();
    passend(a, 572, 25, m ? ROT : spiel.mission === "elemente" ? ANSAGE[spiel.ansage][3] : TINTE, 156); if (b) passend(b, 594, 18, m ? TINTE : "#51649b", 138);
  }
  function darueber() {                                                 // Langbank liegt ueber der Kugel; Pfeile laufen nach oben
    const s = wichtig("bank"); if (s >= 0.5) for (const k of bankKanten) leuchte(() => linie(k), s * 0.8, 0, spiel.mission === "elemente" ? 6.5 : 3.2);
    if (da(oben)) c.drawImage(oben, 0, 0, 415, 720);
    [40, 110, 180, 250].forEach((l, i) => { const p = H.WEGE.bank.bei(l), an = ruhig || Math.floor(uhr() * 5) % 5 === i; c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.dy, p.dx)); linie([[-5, -8], [5, 0], [-5, 8]]); c.lineWidth = an ? 8 : 4; c.strokeStyle = an ? "#8a5a22" : "#fffef9"; c.stroke(); if (an) { c.lineWidth = 4.5; c.strokeStyle = "#ffe14d"; c.stroke(); } c.restore(); });
    if (spiel.mission === "aufwaermen" && spiel.bereiche.bank) haken(98, 446);
  }

  const LOB = ["Dabei sein ist alles, und du warst wirklich dabei.", "Die Sportlehrkraft hat anerkennend genickt.", "Die Sportlehrkraft hat vor Rührung in die Pfeife geblasen."];
  function bemerkung(u, name) {
    const wer = name ? name + ", das war stark! " : "";
    return (u.stufe ? wer : "") + LOB[u.stufe] + (u.bis ? " Ab " + zahl(u.bis) + " Punkten gibt es die " + ["Siegerurkunde", "Ehrenurkunde"][u.stufe] + "." : "");
  }
  return { MISSION, neu, verarbeite, unten, darueber, bemerkung };
};
