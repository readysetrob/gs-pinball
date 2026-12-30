// Controller ueber die Gamepad-API des Browsers: Knoepfe abfragen und vibrieren. Was die Knoepfe ausloesen, steht in spiel.js.
const Pad = (() => {
  // Knopfnummern der Standardbelegung (Xbox-Namen): 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 9 Menue, 12 bis 15 Steuerkreuz
  // Flipper nur auf LT und RT: Schultertasten koennen ausleiern und lassen den Flipper dann zucken
  const BELEGUNG = { links: [6], rechts: [7], schuss: [0], zurueck: [1], ruetteln: [2, 3, 12], pause: [9] };
  // Vibration je Ereignis: [Dauer in ms, starker Motor, schwacher Motor, Vorrang]. Ein neuer Stoss loest nur einen mit hoechstens gleichem Vorrang ab.
  const STOSS = {
    flipper: [40, 0, 0.35, 1], bank: [50, 0, 0.45, 1], feld: [50, 0, 0.45, 1], leer: [60, 0.2, 0.2, 1],
    ziel: [90, 0.3, 0.6, 2], bumper: [90, 0.5, 0.7, 2], schleuder: [90, 0.6, 0.4, 2], sache: [120, 0.2, 0.7, 2], schutz: [150, 0.3, 0.5, 2],
    rampe: [220, 0.2, 0.6, 3], durchsage: [100, 0.5, 0.6, 2], tor: [70, 0.4, 0.2, 2], regen: [350, 0.3, 0.5, 4], wort: [200, 0.4, 0.7, 3], stand: [200, 0.4, 0.7, 3], ruetteln: [240, 1, 1, 3], fehler: [250, 0.5, 0, 3],
    fach: [250, 0.7, 0.5, 4], klasse: [300, 0.6, 0.8, 4], huepfen: [300, 0.6, 0.8, 4], schluessel: [300, 0.6, 0.8, 4], geschafft: [400, 0.8, 0.8, 5], verloren: [450, 0.9, 0.2, 5],
    // Turnhalle
    trampolin: [90, 0.5, 0.7, 2], korb: [160, 0.3, 0.8, 3], kasten: [100, 0.7, 0.3, 2], matte: [120, 0.25, 0.1, 1], seil: [300, 0.1, 0.3, 1], bankein: [250, 0.15, 0.35, 1], garage: [150, 0.5, 0.3, 2], spuckt: [160, 0.7, 0.6, 3], torzu: [70, 0.4, 0.2, 2],
    eck: [90, 0.5, 0.7, 2], gangein: [250, 0.3, 0.7, 3],
    figur: [160, 0.6, 0.7, 3], kronentreffer: [220, 0.8, 0.7, 3], gerettet: [220, 0.4, 0.8, 3], geraet: [120, 0.3, 0.7, 2], pfiff: [200, 0.2, 0.9, 3], dachball: [500, 0.8, 1, 5], gang: [200, 0.4, 0.7, 3], klingel: [300, 0.5, 0.3, 3], vorhang: [400, 0.3, 0.3, 2],
    pause: [700, 0.8, 0.8, 6], finale: [900, 1, 1, 6], test: [300, 0.7, 0.7, 6],
  };
  let aktiv = null, gesperrt = false, vibriert = true, defekt = false, bis = 0, vorrang = 0, alt = {}, zuletzt = {}, benutzt = -9999;
  const PRELLZEIT = 45;    // ms: So lange muss ein Knopf los sein, damit es zaehlt. Kurze Aussetzer lassen den Flipper sonst zucken

  const XBOX = { schuss: "A", flipper: "LT RT", ruetteln: "X Y", pause: "Menü" };
  function namen(p) {   // Beschriftung der Knoepfe je Hersteller
    if (/054c|sony|dualsense|dualshock|playstation/i.test(p.id)) return { schuss: "✕", flipper: "L2 R2", ruetteln: "□ △", pause: "Options" };
    if (/057e|nintendo|joy-con|switch/i.test(p.id)) return { schuss: "B", flipper: "ZL ZR", ruetteln: "Y X", pause: "+" };
    return XBOX;
  }
  const gedrueckt = (p, nr, gehalten) => { const b = p.buttons[nr]; return !!b && (b.pressed || b.value > (gehalten ? 0.2 : 0.35)); };   // zwei Schwellen gegen Flattern am Trigger
  // Einmal je Bild aufrufen. Gibt den Stand zurueck: neu = eben gedrueckt, los = eben losgelassen, zug und rollen = Sticks
  function lies() {
    let pads = [];
    if (!gesperrt) try { pads = [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected); } catch { gesperrt = true; }
    const vorher = aktiv?.index;
    // Manche Controller melden sich doppelt an. Deshalb wechseln wir erst, wenn der bisherige eine Weile still war
    const t = performance.now(), druck = p => p.buttons.some((_, i) => gedrueckt(p, i)), bisher = pads.find(p => p.index === vorher);
    if (bisher && druck(bisher)) benutzt = t;
    aktiv = bisher && t - benutzt < 1500 ? bisher : pads.find(p => p !== bisher && druck(p)) || bisher || pads[0] || null;
    const gewechselt = aktiv?.index !== vorher; if (gewechselt) { defekt = false; bis = 0; benutzt = t; zuletzt = {}; }
    const jetzt = {}, neu = {}, los = {};
    for (const [k, nummern] of Object.entries(BELEGUNG)) {
      jetzt[k] = !!aktiv && nummern.some(n => gedrueckt(aktiv, n, alt[k]));
      if (jetzt[k]) zuletzt[k] = t; else if (aktiv && alt[k] && t - zuletzt[k] < PRELLZEIT) jetzt[k] = true;
      neu[k] = jetzt[k] && !alt[k]; los[k] = !jetzt[k] && !!alt[k];
    }
    alt = jetzt;
    const achse = n => aktiv?.mapping === "standard" ? aktiv.axes[n] || 0 : 0;   // ohne Standardbelegung ist unklar, was die Achsen bedeuten
    return { da: !!aktiv, gewechselt, weg: gewechselt && !aktiv, neu, los, zug: Math.max(0, (achse(3) - 0.2) / 0.75), rollen: Math.abs(achse(1)) > 0.25 ? achse(1) : 0 };
  }
  const kann = () => !defekt && typeof aktiv?.vibrationActuator?.playEffect === "function";
  function stoss(dauer, stark, schwach, rang) {
    const t = performance.now();
    if (!vibriert || !kann() || (t < bis && rang < vorrang)) return;
    bis = t + dauer; vorrang = rang;
    try {
      aktiv.vibrationActuator.playEffect("dual-rumble", { startDelay: 0, duration: dauer, strongMagnitude: Math.min(1, stark), weakMagnitude: Math.min(1, schwach) })
        ?.catch?.(e => { if (e?.name === "NotSupportedError") defekt = true; });
    } catch { defekt = true; }
  }
  return {
    lies, kann,
    get da() { return !!aktiv; }, get gesperrt() { return gesperrt; }, get namen() { return aktiv ? namen(aktiv) : XBOX; },
    vibration(an) { vibriert = an; if (!an) this.ruhe(); },
    fuehle(e) {      // Ereignis aus kern.js
      if (e.typ === "abschuss") return stoss(160, 0.4 + 0.6 * (e.kraft || 0.5), 0.4, 3);
      if (e.typ === "wand") { if (e.v > 450) stoss(35, 0, Math.min(0.5, e.v / 2400), 0); return; }
      if (STOSS[e.typ]) stoss(...STOSS[e.typ]);
    },
    spanne(kraft) { if (performance.now() >= bis) stoss(90, kraft * 0.25, 0.1 + kraft * 0.4, 0); },   // Abschuss wird gespannt
    ruhe() { bis = 0; try { aktiv?.vibrationActuator?.reset?.()?.catch?.(() => {}); } catch {} },
  };
})();
