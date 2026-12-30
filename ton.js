// Alle Geraeusche entstehen im Browser per Web Audio, es gibt keine Tondateien.
const Ton = (() => {
  let ac = null, aus = null, rausch = null, laerm = null, stumm = false;
  const letzte = {};
  function start() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        aus = ac.createGain(); aus.gain.value = stumm ? 0 : 0.7;
        const komp = ac.createDynamicsCompressor(); aus.connect(komp); komp.connect(ac.destination);
        rausch = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        raum(inHalle);
      }
      if (ac.state === "suspended") ac.resume();
    } catch { ac = null; }
  }
  function huelle(t, laut, dauer, an = 0.003) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + an);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dauer, an + 0.01));
    return g;
  }
  function klang(typ, f0, f1, dauer, laut, wann = 0, an) {
    const t = ac.currentTime + wann, o = ac.createOscillator(), g = huelle(t, laut, dauer, an);
    o.type = typ; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    o.connect(g); g.connect(aus); o.start(t); o.stop(t + dauer + 0.05);
    return o;
  }
  function zisch(freq, q, dauer, laut, wann = 0, typ = "bandpass", an, ziel = aus) {
    const t = ac.currentTime + wann, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = huelle(t, laut, dauer, an);
    s.buffer = rausch; f.type = typ; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(g); g.connect(ziel); s.start(t, Math.random()); s.stop(t + dauer + 0.05);
  }
  function glocke(f, wann, laut) {
    for (const [m, l, d] of [[1, 1, 2.4], [2.01, 0.5, 1.6], [2.99, 0.3, 1.1], [4.2, 0.15, 0.6]]) klang("sine", f * m, f * m * 0.999, d, laut * l, wann);
  }
  // Turnhalle: Alle Geraeusche bekommen Hall, dazu mischen wir sie ueber einen Faltungshall bei
  let hall = null, inHalle = false;
  function raum(an) {
    inHalle = an; if (!ac) return;
    if (!hall && an) {
      const l = ac.sampleRate * 1.3, b = ac.createBuffer(2, l, ac.sampleRate), f = ac.createConvolver();
      for (const k of [0, 1]) { const d = b.getChannelData(k); for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 3.2); }
      f.buffer = b; hall = ac.createGain(); aus.connect(f); f.connect(hall); hall.connect(ac.destination);
    }
    if (hall) hall.gain.value = an ? 0.16 : 0;
  }
  const quietsch = (f, laut, wann = 0) => { klang("sawtooth", f, f * 1.35, 0.07, laut * 0.25, wann, 0.01); zisch(f * 1.6, 9, 0.08, laut, wann, "bandpass", 0.01); };   // Turnschuh auf Hallenboden
  const jubel = (n, dauer, laut, wann = 0) => { for (let i = 0; i < n; i++) { const w = Math.random() * dauer; zisch(1000 + Math.random() * 900, 1.2, 0.03, laut * (1 - w / dauer * 0.8), wann + w); } zisch(850, 0.6, dauer, laut * 0.45, wann, "bandpass", dauer * 0.25); };
  const trillern = (dauer, laut, wann = 0) => { const t = ac.currentTime + wann, o = klang("sine", 2850, 2780, dauer, laut, wann, 0.015), m = ac.createOscillator(), mg = ac.createGain(); m.frequency.value = 34; mg.gain.value = 210; m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + dauer + 0.05); };
  const HALLENTON = {
    h_flipper() { quietsch(1250 + Math.random() * 350, 0.3); zisch(300, 1, 0.04, 0.4); },
    h_schleuder() { quietsch(900, 0.35); klang("triangle", 190, 380, 0.09, 0.3); },
    h_trampolin({ i = 0 }) { const f = 150 + i * 50; klang("sine", f, f * 2.1, 0.13, 0.6); klang("sine", f * 2, f * 1.1, 0.22, 0.35, 0.12); zisch(420, 3, 0.09, 0.25); },
    h_korb() { for (let i = 0; i < 5; i++) zisch(2600 + i * 500, 1.5, 0.06, 0.3, i * 0.035, "bandpass", 0.01); jubel(26, 0.7, 0.16, 0.2); },
    h_bank() { for (let i = 0; i < 9; i++) zisch(260 + i * 22, 4, 0.05, 0.5, i * 0.06); },
    h_gang() { klang("sine", 520, 130, 0.5, 0.35, 0, 0.02); for (let i = 0; i < 7; i++) zisch(240, 3, 0.05, 0.5, 0.25 + i * 0.11); },
    h_seil() { for (let i = 0; i < 6; i++) klang("sawtooth", 150 + i * 38, 185 + i * 42, 0.1, 0.07, i * 0.2, 0.03); },
    h_matte() { zisch(320, 0.6, 0.3, 0.6, 0, "lowpass", 0.02); zisch(1300, 0.5, 0.28, 0.1, 0.04, "bandpass", 0.05); },
    h_kasten({ rest = 1 }) { klang("triangle", 210, 130, 0.09, 0.6); zisch(700, 3, 0.05, 0.4); if (!rest) for (let i = 1; i < 5; i++) { klang("triangle", 170 - i * 15, 90, 0.1, 0.5, i * 0.09); zisch(500, 2, 0.06, 0.4, i * 0.09); } },
    h_tor() { for (let i = 0; i < 12; i++) zisch(i % 2 ? 1100 : 800, 3, 0.03, 0.35, i * 0.045); },
    h_torzu() { klang("triangle", 140, 100, 0.14, 0.35); zisch(900, 5, 0.12, 0.35); },
    h_plopp() { klang("sine", 220, 700, 0.09, 0.6); zisch(1200, 1, 0.03, 0.2); },
    h_eck() { klang("sine", 330, 130, 0.12, 0.55); for (let i = 0; i < 5; i++) zisch(2400 + Math.random() * 2000, 2, 0.015, 0.3, i * 0.025); },
    h_ball() { zisch(1500, 0.8, 0.05, 0.6); klang("sine", 260, 110, 0.12, 0.6); },
    h_fanfare() { [[523, 0], [523, 0.12], [523, 0.24], [784, 0.36]].forEach(([f, w], i) => { klang("sawtooth", f, f, i === 3 ? 0.4 : 0.1, 0.1, w, 0.01); klang("square", f * 1.005, f, i === 3 ? 0.4 : 0.1, 0.05, w, 0.01); }); },
    h_feuer() { for (let i = 0; i < 45; i++) zisch(1800 + Math.random() * 3000, 2, 0.012, 0.35, Math.random() * 1.3); zisch(300, 0.5, 1.3, 0.25, 0, "lowpass", 0.2); },
    h_wasser() { for (let i = 0; i < 14; i++) { const f = 500 + Math.random() * 900; klang("sine", f, f * 1.7, 0.06, 0.2, i * 0.08 + Math.random() * 0.04); } zisch(1600, 0.5, 1.2, 0.07, 0, "bandpass", 0.2); },
    h_sturm() { for (const [w, f] of [[0, 420], [0.35, 640], [0.8, 480]]) zisch(f, 6, 0.8, 0.8, w, "bandpass", 0.35); },
    h_motor() { klang("sawtooth", 95, 105, 1.6, 0.07, 0, 0.15); klang("square", 190, 208, 1.6, 0.025, 0, 0.15); zisch(700, 2, 1.6, 0.06, 0, "bandpass", 0.2); },
    h_pfiff() { trillern(0.38, 0.17); },
    h_start() { zisch(900, 0.4, 0.28, 1, 0, "lowpass"); zisch(2600, 0.6, 0.12, 0.6); jubel(110, 2.4, 0.22, 0.35); },
    h_jubel() { jubel(50, 1.2, 0.2, 0.15); },
    h_verloren() { const o = 0.9; klang("sine", 2500, 1500, o, 0.12, 0, 0.05); klang("sine", 2530, 1490, o, 0.05, 0, 0.05); },
  };
  const K = {
    ...HALLENTON,
    abschuss({ kraft = 0.6 }) {            // Lineal an der Tischkante
      for (let i = 0; i < 9; i++) klang("triangle", 95 + i * 14 + kraft * 40, 80 + i * 14, 0.05, 0.4 * Math.pow(0.8, i), i * 0.042);
      zisch(1800, 1, 0.04, 0.3);
    },
    flipper() { zisch(900, 2, 0.04, 0.45); klang("square", 190, 90, 0.035, 0.08); },              // Federmaeppchen
    bumper({ i = 0 }) { klang("sine", 230 + i * 45, 85, 0.17, 0.75); zisch(700, 1, 0.03, 0.25); }, // Pausenball
    mathe() { for (let i = 0; i < 3; i++) { klang("square", 1500 + i * 180, 1200, 0.025, 0.12, i * 0.06); zisch(3200, 4, 0.02, 0.3, i * 0.06); } }, // Rechenschieber
    deutsch() { for (let i = 0; i < 7; i++) zisch(3600 + Math.random() * 1400, 5, 0.035, 0.45, i * 0.028); },   // Kreide
    sport() {                              // Trillerpfeife
      const t = ac.currentTime, o = klang("sine", 2750, 2700, 0.34, 0.16, 0, 0.015), m = ac.createOscillator(), mg = ac.createGain();
      m.frequency.value = 38; mg.gain.value = 190; m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + 0.4);
    },
    bank({ i = 0 }) { klang("triangle", 300 + i * 60, 210 + i * 50, 0.09, 0.4); zisch(900, 2, 0.03, 0.3); },     // Klopfen auf Holz
    feld({ i = 0 }) { klang("sine", [523, 587, 659, 784, 880][i], [523, 587, 659, 784, 880][i], 0.16, 0.28); },    // Huepfer
    diktat() { for (let i = 0; i < 12; i++) zisch(3400 + Math.random() * 1600, 5, 0.04, 0.45, i * 0.055 + (i > 6 ? 0.12 : 0)); },   // Kreide schreibt
    alarm() { for (let i = 0; i < 9; i++) klang("triangle", 2300 + Math.random() * 1900, 2200, 0.12, 0.14, i * 0.06 + Math.random() * 0.03); },   // Schluesselbund
    aufraeumen() { for (let i = 0; i < 4; i++) { zisch(1900, 0.8, 0.13, 0.35, i * 0.19, "bandpass", 0.05); } },          // Besen
    schulfest() { klang("sawtooth", 300, 480, 0.32, 0.13, 0, 0.03); klang("square", 304, 486, 0.32, 0.05, 0, 0.03); },   // Troete
    rakete() { klang("sine", 700, 1900, 0.22, 0.05, 0, 0.05); zisch(320, 0.5, 0.35, 0.55, 0.24, "lowpass"); for (let i = 0; i < 6; i++) zisch(3500, 1, 0.02, 0.18, 0.34 + Math.random() * 0.3); },
    rampe() { for (let i = 0; i < 6; i++) { klang("sine", 150 + i * 28, 80 + i * 20, 0.06, 0.55, i * 0.075); zisch(1200, 1, 0.025, 0.2, i * 0.075); } }, // Treppe
    fach() { klang("sine", 130, 45, 0.16, 0.9, 0.12); zisch(500, 0.7, 0.07, 0.6, 0.12); zisch(2500, 1, 0.05, 0.15, 0.3); }, // Stempel
    pause() { [659, 523, 587, 392].forEach((f, i) => glocke(f, i * 0.5, 0.28)); },                 // Schulgong
    ruetteln() { for (let i = 0; i < 2; i++) { klang("sawtooth", 260 + i * 60, 170, 0.12, 0.12, i * 0.13, 0.02); zisch(420, 3, 0.12, 0.5, i * 0.13, "bandpass", 0.02); } }, // Stuhl
    verloren() { for (let i = 0; i < 6; i++) zisch(i % 2 ? 1500 : 1100, 1.5, 0.09, 0.4, i * 0.11, "bandpass", 0.03); klang("sine", 330, 150, 0.5, 0.18, 0.65); }, // Radiergummi
    schutz() { klang("sine", 520, 780, 0.16, 0.25); klang("sine", 780, 1040, 0.2, 0.22, 0.14); },
    schleuder() { klang("triangle", 210, 420, 0.09, 0.4); },
    wand() { zisch(500, 1, 0.025, 0.12); },
    regen() { for (let i = 0; i < 90; i++) { const w = Math.random() * 2.6; zisch(2600 + Math.random() * 3200, 3, 0.02, 0.16 * (1 - w / 3.2), w); } zisch(900, 0.4, 2.8, 0.1, 0, "bandpass", 0.5); klang("sine", 85, 45, 0.9, 0.5, 0.15, 0.08); },   // Donner und Tropfen
    regenende() { klang("sine", 660, 880, 0.18, 0.2); klang("sine", 880, 1175, 0.24, 0.18, 0.15); },
    durchsage({ n = 1 }) {                 // Lautsprecher: Gong, jede dritte Durchsage mit blecherner Stimme
      klang("sine", 230, 95, 0.12, 0.5); glocke(784, 0, 0.12); if (n < 3) return;
      glocke(1047, 0, 0.2); glocke(784, 0.32, 0.2);
      for (let i = 0; i < 11; i++) klang("sawtooth", 170 + Math.random() * 90, 150 + Math.random() * 60, 0.09, 0.09, 0.85 + i * 0.12 + (i > 5 ? 0.1 : 0), 0.02);
      zisch(1500, 1.5, 1.5, 0.08, 0.8, "bandpass", 0.1);
    },
    tor() { klang("triangle", 170, 120, 0.1, 0.4); zisch(600, 2, 0.05, 0.3); },
    ende() {                               // Papier, dann Applaus
      for (let i = 0; i < 5; i++) zisch(4200, 0.8, 0.07, 0.28, i * 0.09 + Math.random() * 0.03, "highpass", 0.02);
      for (let i = 0; i < 130; i++) { const w = 0.7 + Math.random() * 2.3; zisch(1000 + Math.random() * 900, 1.2, 0.025, 0.24 * (1 - (w - 0.7) / 2.8), w); }
    },
  };
  function spiele(name, d = {}) {
    if (!ac || ac.state !== "running" || stumm || !K[name]) return;   // sonst staut sich alles bis zum Einschalten
    const abstand = name === "wand" ? 0.07 : 0.03;
    if (ac.currentTime - (letzte[name] ?? -9) < abstand) return;
    letzte[name] = ac.currentTime; K[name](d);
  }
  function kindRuft() {
    if (!laerm || !ac) return;
    if (ac.state !== "running") return void setTimeout(kindRuft, 300);   // angehalten: sonst rufen beim Weiterspielen alle auf einmal
    const f = 420 + Math.random() * 420, t = ac.currentTime, o = ac.createOscillator(), b = ac.createBiquadFilter(), g = huelle(t, 0.05, 0.35, 0.06);
    o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1.1 + Math.random() * 0.4), t + 0.14); o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.35);
    b.type = "bandpass"; b.frequency.value = 900 + Math.random() * 1400; b.Q.value = 3;
    o.connect(b); b.connect(g); g.connect(laerm); o.start(t); o.stop(t + 0.4);
    setTimeout(kindRuft, 60 + Math.random() * 190);
  }
  function pausenlaerm(an) {
    if (!ac) return;
    if (an && !laerm) {
      laerm = ac.createGain(); laerm.gain.value = 0; laerm.gain.linearRampToValueAtTime(1, ac.currentTime + 2.2); laerm.connect(aus);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = rausch; s.loop = true; f.type = "bandpass"; f.frequency.value = 750; f.Q.value = 0.8; g.gain.value = 0.05;
      s.connect(f); f.connect(g); g.connect(laerm); s.start(); laerm.quelle = s;
      kindRuft();
    } else if (!an && laerm) {
      const l = laerm; laerm = null;
      l.gain.cancelScheduledValues(ac.currentTime); l.gain.setTargetAtTime(0, ac.currentTime, 0.25);
      setTimeout(() => { try { l.quelle.stop(); l.disconnect(); } catch {} }, 1500);
    }
  }
  return { start, spiele, raum, get laeuft() { return ac?.state === "running"; }, pausenlaerm, namen: Object.keys(K),
    halt(an) { if (ac) an ? ac.suspend() : ac.resume(); },
    stumm(an) { stumm = an; if (aus) aus.gain.value = an ? 0 : 0.7; } };
})();
