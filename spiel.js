// Anzeige, Eingabe und Ablauf. Die Regeln stehen in kern.js, die Geraeusche in ton.js.
{
const $ = id => document.getElementById(id);
const leinwand = $("tisch"), c = leinwand.getContext("2d");
const TINTE = "#2b3f7a", SCHRIFT = "Patrick Hand, Comic Sans MS, cursive";
const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ORTE = { mathe: "Mathe", deutsch: "Deutsch", sport: "Sport", rampe: "die Rampe", baenke: "eine Bank", huepf: "das Hüpfspiel", bumper: "einen Bumper" };
const STANDNAME = { bumper: "Dosenwerfen", huepf: "Hüpfburg", rampe: "Rutsche", deutsch: "Lesezelt", mathe: "Tombola", sport: "Torwand" };
const SCHILD = { bumper: [190, 116], huepf: [320, 114], rampe: [104, 476], deutsch: [210, 366], mathe: [66, 424], sport: [314, 410] };   // Beschriftung am Element
const MISSION = {   // Titel und ein Satz Erklaerung
  schultag: ["Schultag", "Triff Mathe, Deutsch und Sport je dreimal."],
  pause: ["Große Pause", "Drei Kugeln, alle Punkte zählen doppelt."],
  diktat: ["Diktat", "Triff schnell, was die Tafel ansagt."],
  alarm: ["Hausmeister-Alarm", "Der Schlüssel ist weg! Such überall, wo es gelb leuchtet."],
  aufraeumen: ["Aufräumen", "Roll über alle sechs Schulsachen."],
  schulfest: ["Schulfest", "Besuch alle sechs Stände, bis sie abgehakt sind."],
  finale: ["Feuerwerk", "Drei Kugeln, alle Punkte zählen dreifach!"],
};
const DURCHSAGEN = [["Achtung, Achtung!", "Bitte nicht rennen"], ["Fundbüro:", "Eine Socke, Größe 28"], ["Wer hat die", "Kreide versteckt?"], ["Heute Mensa:", "Nudeln. Schon wieder"], ["Das Sekretariat", "sucht das Sekretariat"], ["Der rote Roller", "parkt im Lehrerzimmer"], ["Achtung, Test!", "Eins, zwei, drei"], ["Bitte die Kugel", "nicht füttern"]];
let naechsteDurchsage = Math.floor(Math.random() * DURCHSAGEN.length);
const NAMEN = { mathe: "Mathe", deutsch: "Deutsch", sport: "Sport" };
const zahl = n => n.toLocaleString("de-DE");
const merke = (k, v) => { try { localStorage.setItem("pinball-" + k, v); } catch {} };
const hole = k => { try { return localStorage.getItem("pinball-" + k); } catch { return null; } };

// Zwei Tische: das Klassenzimmer (kern.js, hier gezeichnet) und die Turnhalle (halle-kern.js, halle.js)
const SPIELE = { schule: new Spiel(), halle: new Halle.Spiel() };
let tisch = hole("tisch") === "halle" ? "halle" : "schule", spiel = SPIELE[tisch];
const inHalle = () => tisch === "halle", info = m => (inHalle() ? halle.MISSION : MISSION)[m];
const leseRekord = () => Math.max(0, parseInt(hole(inHalle() ? "rekord-halle" : "rekord"), 10) || 0);
const gegner = () => Extras.gegner?.tisch === tisch ? Extras.gegner : null;   // Herausforderungen gelten nur an ihrem Tisch
let zustand = "start";             // start, spiel, halt, zeugnis
let rekord = leseRekord();
let stumm = hole("stumm") === "1";
let laden = 0, laedt = false;      // Spannung des Abschusses, 0 bis 1
let ueberholt = false, hinweis = null, funken = [], naechsteRakete = 0, meldung = null, zettel = [], schnipsel = [], wackel = 0, glockeBis = 0, uhr = 0;
let lautAn = 0;                    // Lautsprecher huepft nach einem Treffer
const huepf = [0, 0, 0], gelb = "255,212,0", blitz = new Map();

const bild = new Image(), elemente = new Image(), figuren = new Image(), sachen = new Image();   // Tisch, alles mit Punkten, Figuren
bild.src = "tisch.webp"; elemente.src = "elemente.webp"; figuren.src = "figuren.webp"; sachen.src = "sachen.webp";

function passeAn() {
  const b = leinwand.clientWidth, d = Math.min(3, window.devicePixelRatio || 1);
  leinwand.width = Math.round(b * d); leinwand.height = Math.round(b * d * 720 / 415);
}
const groesse = new ResizeObserver(passeAn); groesse.observe(leinwand);

// ---------- Ablauf ----------
function starte() {
  Ton.start(); Ton.raum(inHalle()); Ton.stumm(stumm); Ton.halt(false); Ton.pausenlaerm(false);
  spiel.reset(); spiel.flippe(0, false); spiel.flippe(1, false); spiel.ereignisse.length = 0; halle.neu(); meldung = null; stempelBild = null; zeigeMission(inHalle() ? "aufwaermen" : "schultag");
  zettel = []; schnipsel = []; funken = []; laden = 0; laedt = false; zustand = "spiel";
  for (const id of ["start", "zeugnis", "halt", "karte", "duell"]) $(id).hidden = true;
  Extras.neueRunde(); ueberholt = false;
  if (inHalle()) { sage("Sportstunde!", "Alle in die Halle"); Ton.spiele("h_pfiff"); } else sage("Guten Morgen!", "Ein neuer Schultag"); leinwand.focus({ preventScroll: true });
}
function halte(an) {
  if (an && zustand === "spiel") { zustand = "halt"; $("halt").hidden = false; Ton.halt(true); Pad.ruhe(); loslassen(); $("weiter").focus(); }
  else if (!an && zustand === "halt") { zustand = "spiel"; $("halt").hidden = true; Ton.halt(false); leinwand.focus({ preventScroll: true }); }
}
function sage(oben, unten = "", dauer = 2) { meldung = { oben, unten, bis: uhr + dauer }; }
function zettelchen(x, y, text, farbe = "#d9382f", gross = 20) { zettel.push({ x, y, text, farbe, gross, t: 0 }); if (zettel.length > 14) zettel.shift(); }

const FARBE = { mathe: "#2f6fd6", deutsch: "#d9382f", sport: "#2b8a48" };
const KREIDE = { mathe: "#9fd0ff", deutsch: "#ffa396", sport: "#a5f27c" };   // dieselben Fachfarben als helle Kreide, lesbar auf der gruenen Tafel
function stempel(grund, x = 66, y = 681) { Extras.stempel(grund); stempelBild = { t: 0, x, y }; }
let stempelBild = null;
function verarbeite(e) {
  Pad.fuehle(e);
  if (inHalle() && halle.verarbeite(e)) return;
  switch (e.typ) {
    case "bumper": huepf[e.i] = 1; zettelchen(e.x, e.y - 28, "+" + e.p, TINTE, 17); Ton.spiele("bumper", e); break;
    case "ziel": blitz.set(e.fach + e.i, 1); zettelchen(e.fach === "mathe" ? 62 : e.fach === "sport" ? 316 : e.x, e.y + (e.fach === "deutsch" ? 28 : 0), "+" + e.p, FARBE[e.fach]); Ton.spiele(e.fach); break;
    case "fach": sage(NAMEN[e.fach] + " geschafft!", "+" + zahl(e.p), 1.8); Ton.spiele("fach"); break;
    case "bank": zettelchen(e.x, e.y - 14, "+" + e.p, TINTE, 17); Ton.spiele("bank", e); break;
    case "klasse": sage("Klasse!", "Alle Bänke: +" + zahl(e.p)); zettelchen(210, 460, "+" + zahl(e.p), "#d9382f", 30); Ton.spiele("fach"); break;
    case "feld": Ton.spiele("feld", e); break;
    case "huepfen": sage("Hüpfmeister!", "Punkte mal 2"); zettelchen(300, 128, "Punkte x2", "#c2305c", 26); Ton.spiele("schutz"); break;
    case "rampe": zettelchen(e.x + 25, e.y - 22, "+" + zahl(e.p), "#6b3fb0", 22); Ton.spiele("rampe"); break;
    case "pause": stempel("Schultag"); if (!e.haus) sage("Große Pause!", "Alles zählt doppelt", 3); glockeBis = uhr + 2.4; Ton.spiele("pause"); if (!e.haus) Ton.pausenlaerm(true); konfetti(); zeigeMission("pause"); break;
    case "pausenende": Ton.pausenlaerm(false); if (e.fest) sage("Gute Nacht!", "Schultag " + e.tag + " beginnt", 2.6); break;
    case "mission": zeigeMission(e.m); if (e.m !== "schultag") { sage(MISSION[e.m][0] + "!", "Neue Mission", 2.4); setTimeout(() => Ton.spiele(e.m), 500); } break;
    case "geschafft": stempel(MISSION[e.m][0]); zettelchen(189, 500, "Geschafft! +" + zahl(e.p), "#2b8a48", 32); Ton.spiele("fach"); konfetti(); break;
    case "wort": zettelchen(189, 470, "Richtig! +" + zahl(e.p), "#2b8a48", 26); Ton.spiele("schutz"); break;
    case "fehler": zettelchen(189, 470, "Zu langsam!", "#d9382f", 24); Ton.spiele("verloren"); break;
    case "leer": zettelchen(Math.max(70, Math.min(310, e.x)), e.y + 34, "Hier nicht!", "#51649b", 20); break;
    case "schluessel": sage("Da ist er!", "Hol den Schlüssel"); zettelchen(189, 470, "Schlüssel! +" + zahl(e.p), "#2b8a48", 28); hinweis = { text: "Roll über den Schlüssel vor der Rampe.", bis: uhr + 6 }; $("aufgabe").textContent = hinweis.text; Ton.spiele("alarm"); break;
    case "sache": zettelchen(e.x, e.y - 18, "+" + e.p, "#2b8a48", 22); Ton.spiele("feld", { i: 4 }); break;
    case "stand": zettelchen(189, 470, STANDNAME[e.ort] + "! +" + zahl(e.p), "#c2305c", 26); Ton.spiele("schulfest"); break;
    case "finale": stempel("Schulfest"); stempel("Feuerwerk"); sage("Feuerwerk!", "Alles zählt dreifach", 3); zettelchen(189, 500, "+" + zahl(e.p), "#d9382f", 36); zeigeMission("finale"); Ton.spiele("schulfest"); Ton.pausenlaerm(true); konfetti(); break;
    case "regen": sage("Hauspause!", "Alle bleiben drin", 2.6); hinweis = { text: "Erst Hauspause, dann drei Kugeln!", bis: uhr + 5 }; $("aufgabe").textContent = "Der Pausenhof ist kurz gesperrt. Dann kommen drei Kugeln, und alles zählt doppelt."; setTimeout(() => Ton.spiele("regen"), 700); break;
    case "regenende": sage("Große Pause!", "Raus auf den Hof", 2.6); zeigeMission("pause"); Ton.spiele("regenende"); Ton.pausenlaerm(true); break;
    case "durchsage": lautAn = 1; zettelchen(e.x + 34, e.y + 34, "+" + zahl(e.p), "#0f7f7a", e.n === 3 ? 26 : 18); if (e.n === 3) { sage(...DURCHSAGEN[naechsteDurchsage++ % DURCHSAGEN.length], 3); } Ton.spiele("durchsage", e); break;
    case "tor": zettelchen(Math.min(300, e.x), e.y + 26, "Gesperrt!", "#d9382f", 19); Ton.spiele("tor"); break;
    case "schutz": sage("Noch mal!", "Die Kugel kommt zurück"); Ton.spiele("schutz"); break;
    case "verloren": sage("Oh nein!", spiel.kugelNr <= 3 && spiel.laeuft ? "Kugel " + spiel.kugelNr + " von 3" : ""); Ton.spiele("verloren"); break;
    case "ruetteln": wackel = 1; Ton.spiele("ruetteln"); break;
    case "ende": Ton.pausenlaerm(false); setTimeout(zeigeZeugnis, 900); break;
    default: Ton.spiele(e.typ, e);
  }
}
function aktuell() { return spiel.mission || (spiel.finale ? "finale" : "pause"); }
function zeigeMission(m) {
  hinweis = { text: info(m)[1], bis: uhr + (inHalle() ? 5 : 6) };
  $("mission").textContent = info(m)[0]; $("aufgabe").textContent = info(m)[1];
  for (const li of $(inHalle() ? "ablauf-halle" : "ablauf").children) li.className = li.dataset.m.split(" ").includes(m) ? "jetzt" : "";
}
function konfetti() {
  if (ruhig) return;
  for (let i = 0; i < 70; i++) schnipsel.push({ x: 40 + Math.random() * 300, y: -Math.random() * 160, vx: Math.random() * 40 - 20, vy: 90 + Math.random() * 90, w: Math.random() * 6, f: ["#e85a7a", "#ffc928", "#3f9fe0", "#3fa35b", "#a987dd"][i % 5] });
}

const LOB = { Zielkunde: "trifft mit großer Sicherheit", Rampenturnen: "turnt sicher über jede Rampe", Bumpermusik: "hat Rhythmus im Blut", Kugelrettung: "gibt keine Kugel verloren", Betragen: "geht vorbildlich mit dem Tisch um" };
const TADEL = { Zielkunde: "Beim Zielen darf ruhig hingeschaut werden.", Rampenturnen: "Die Rampe wartet noch auf Besuch.", Bumpermusik: "An den Bumpern fehlt noch der Takt.", Kugelrettung: "Die Kugeln machen zu früh Feierabend.", Betragen: "Der Tisch bittet jedoch um etwas Ruhe." };
function bemerkung(n, name) {
  const best = n.reduce((a, b) => b.note < a.note ? b : a), schlecht = n.reduce((a, b) => b.note >= a.note ? b : a);
  const wer = name || "Das Kind am Flipper";
  if (best.note >= 5) return wer + " war körperlich anwesend. Das ist ein Anfang.";
  if (schlecht.note <= 2) return wer + " " + LOB[best.fach] + ". Die Lehrkraft ist sprachlos.";
  return wer + " " + LOB[best.fach] + ". " + TADEL[schlecht.fach];
}
let noten = [], urkunde = null;
const bemerke = () => { const n = $("name").value.trim(); $("bemerkung").textContent = urkunde ? halle.bemerkung(urkunde, n) : bemerkung(noten, n); };
function zeigeZeugnis() {
  if (zustand === "halt") { $("halt").hidden = true; Ton.halt(false); }   // gerade noch angehalten, die Runde ist aber schon zu Ende
  zustand = "zeugnis"; urkunde = inHalle() ? spiel.urkunde() : null; noten = urkunde ? urkunde.zeilen : spiel.zeugnis();
  $("zeugnis").classList.toggle("urkunde", !!urkunde); $("zeugnis").dataset.stufe = urkunde ? urkunde.stufe : "";
  $("ztitel").textContent = urkunde ? urkunde.titel : "Zeugnis"; $("zschule").textContent = urkunde ? "Bundesjugendspiele am Flippertisch" : "Grundschule am Flippertisch";
  const neu = spiel.punkte > rekord, g = gegner();
  if (neu && rekord > 0) Extras.stempel("Rekord");
  if (urkunde ? urkunde.stufe === 2 : noten.filter(n => n.note === 1).length >= 2) Extras.stempel(urkunde ? "Ehrenurkunde" : "zwei Einsen");
  $("ergebnis").hidden = !g;
  if (g) {
    const d = spiel.punkte - g.punkte;
    if (d > 0) { const zaehlt = Extras.gewinne(); if (zaehlt) Extras.stempel("Herausforderung"); $("ergebnis").textContent = "Gewonnen! Du hast " + g.name + " um " + zahl(d) + " Punkte geschlagen." + (zaehlt ? "" : " Den Stempel dafür hast du schon."); Extras.fordere(null); }
    else $("ergebnis").textContent = d === 0 ? "Gleichstand mit " + g.name + "! Ein Punkt mehr, und du gewinnst." : g.name + " führt noch mit " + zahl(-d) + " Punkten. Versuch es gleich noch mal!";
  }
  if (neu) { rekord = spiel.punkte; merke(inHalle() ? "rekord-halle" : "rekord", rekord); }
  $("zpunkte").textContent = zahl(spiel.punkte) + " Punkte";
  $("stempel").textContent = neu ? "Rekord!" : "gesehen";
  $("noten").replaceChildren(...noten.map(n => {
    const li = document.createElement("li"), d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span"), g = document.createElement("strong");
    b.textContent = n.fach; s.textContent = n.text; g.textContent = n.note; g.className = n.note === 1 ? "gut" : n.note >= 5 ? "schlecht" : "";
    d.append(b, s); li.append(d); if (!urkunde) li.append(g); return li;
  }));
  bemerke();
  $("gekommen").textContent = (urkunde ? "Sportstunde " + spiel.stunde : "Schultag " + spiel.schultag) + ", gekommen bis: " + info(spiel.weit)[0];
  zeigeCode(); zeigeKarte();
  $("zeugnis").hidden = false; $("zeugnis").scrollTop = 0; Ton.spiele("ende");
  $("nochmal").disabled = true; setTimeout(() => { $("nochmal").disabled = false; }, 700);
}
$("name").value = hole("name") || "";
$("name").addEventListener("input", () => { const n = $("name").value.trim(); merke("name", n); if (noten.length) { bemerke(); zeigeCode(); } });

// ---------- Stempelkarte und Herausforderung ----------
const SEITE = location.origin + location.pathname;
function zeigeCode() {
  const da = spiel.punkte > 0; $("kopieren").disabled = !da;
  $("meincode").value = da ? Extras.code($("name").value.trim(), spiel.punkte, tisch) : "Dafür brauchst du Punkte";
  $("kopieren").textContent = "Nachricht kopieren";
}
$("meincode").onfocus = () => { $("meincode").select(); if (spiel.punkte > 0) Extras.merkeEigenen($("meincode").value); };
$("kopieren").onclick = async () => {
  const code = $("meincode").value; Extras.merkeEigenen(code);
  try { await navigator.clipboard.writeText("Ich habe " + zahl(spiel.punkte) + " Punkte im Grundschul-Pinball" + (inHalle() ? " in der Turnhalle" : "") + "! Schlag mich mit dem Code " + code + "\n" + SEITE); $("kopieren").textContent = "Kopiert!"; }
  catch { $("meincode").focus(); $("kopieren").textContent = "Code markiert, bitte selbst kopieren"; }
};
function male(liste, nurNeu) {
  const n = Extras.felder(), neu = nurNeu ? Math.min(n, Extras.runde.length) : 0;
  liste.replaceChildren(...Array.from({ length: Extras.FELDER }, (_, i) => {
    const li = document.createElement("li"), da = i < n; li.textContent = da ? "★" : i + 1; li.style.setProperty("--i", (i * 3) % 5); li.style.setProperty("--k", i - n + neu);
    li.className = da ? (i >= n - neu ? "da neu" : "da") : ""; li.setAttribute("aria-label", "Feld " + (i + 1) + (da ? ", gestempelt" : ", leer")); return li;
  }));
}
function zeigeKarte() {
  const w = Extras.wahl(), r = Extras.runde, alle = Extras.karte.frei.length === Object.keys(Extras.KUGELN).length - 1;
  male($("stempelkurz"), true); male($("stempelgross"), false);
  $("stempelneu").textContent = r.length ? (r.length === 1 ? "1 neuer Stempel: " : r.length + " neue Stempel: ") + r.join(", ") : "In dieser Runde gab es keinen Stempel.";
  $("zurkarte").textContent = w ? "Neue Kugel aussuchen!" : "Stempelkarte"; $("zurkarte").className = w ? "gross" : "";
  $("kartenstand").textContent = w ? (w === 1 ? "Karte voll! Such dir unten eine neue Kugel aus." : "Du darfst dir " + w + " neue Kugeln aussuchen!") : alle ? "Du hast alle Kugeln. Volle Karten: " + Extras.volle() : "Noch " + (Extras.FELDER - Extras.karte.n % Extras.FELDER) + " Stempel bis zur nächsten Kugel.";
  $("kugeln").replaceChildren(...Object.entries(Extras.KUGELN).map(([art, [name]]) => {
    const b = document.createElement("button"), l = document.createElement("canvas"), s = document.createElement("span"), hat = art === "stahl" || Extras.karte.frei.includes(art);
    b.type = "button"; b.dataset.art = art; l.width = l.height = 120; Extras.kugel(l.getContext("2d"), art, 60, 60, 48); s.textContent = name; b.append(l, s);
    b.setAttribute("aria-pressed", Extras.karte.kugel === art); b.disabled = !hat && !w; b.className = hat ? "" : w ? "waehlbar" : "zu";
    b.onclick = () => { Extras.waehle(art); zeigeKarte(); $("kugeln").querySelector(`[data-art=${art}]`).focus(); }; return b;
  }));
}
function zeigeDuell() {
  const g = Extras.gegner; $("absagen").hidden = !g; $("codefeld").value = "";
  $("codemeldung").textContent = g ? "Läuft gerade: Schlag " + g.name + " mit " + zahl(g.punkte) + " Punkten" + (g.tisch === "halle" ? " in der Turnhalle!" : " im Klassenzimmer!") : "";
}
$("annehmen").onclick = () => {
  const g = Extras.lesen($("codefeld").value);
  if (!g) { $("codemeldung").textContent = $("codefeld").value.trim() ? "Der Code stimmt nicht. Hast du dich vertippt?" : "Bitte erst einen Code eingeben."; return; }
  if (Extras.istEigener(g.code)) { $("codemeldung").textContent = "Das ist dein eigener Code. Schick ihn jemand anderem!"; return; }
  Extras.fordere(g); waehleTisch(g.tisch); Ton.start(); starte(); sage("Schlag " + g.name + "!", zahl(g.punkte) + " Punkte", 3);
};
$("codefeld").addEventListener("keydown", e => { if (e.key === "Enter") $("annehmen").click(); });
$("absagen").onclick = () => { Extras.fordere(null); zeigeDuell(); };
let zurueck = null;
document.querySelectorAll("[data-auf]").forEach(b => b.onclick = () => {
  zurueck = b; if (b.dataset.auf === "karte") zeigeKarte(); else zeigeDuell();
  const f = $(b.dataset.auf); f.hidden = false; f.scrollTop = 0; (b.dataset.auf === "duell" ? $("codefeld") : f.querySelector("[data-zu]")).focus({ preventScroll: true });
});
const schliesse = id => { $(id).hidden = true; zurueck?.focus({ preventScroll: true }); };
document.querySelectorAll("[data-zu]").forEach(b => b.onclick = () => schliesse(b.dataset.zu));

// ---------- Eingabe ----------
const TASTEN = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1 };
function loslassen() { spiel.flippe(0, false); spiel.flippe(1, false); laedt = false; laden = 0; finger.clear(); }
function schiesse() { if (laedt) { laedt = false; spiel.abschuss(laden); laden = 0; } }
addEventListener("keydown", e => {
  if (e.code === "Escape") for (const id of ["karte", "duell"]) if (!$(id).hidden) return schliesse(id);
  if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyM" && !e.repeat) return tonUm();
  if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) return halte(zustand === "spiel");
  if (zustand !== "spiel") return;
  if (e.code in TASTEN) { e.preventDefault(); if (!e.repeat) spiel.flippe(TASTEN[e.code], true); }
  else if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); if (!e.repeat) spiel.ruettle(); }
  else if (e.code === "Space" || e.code === "ArrowDown") { e.preventDefault(); if (!e.repeat && spiel.bereit()) { laedt = "taste"; laden = 0; } }
});
addEventListener("keyup", e => {
  if (e.code in TASTEN) spiel.flippe(TASTEN[e.code], false);
  else if ((e.code === "Space" || e.code === "ArrowDown") && zustand === "spiel" && laedt === "taste") { e.preventDefault(); schiesse(); }
});
const finger = new Map(), feld = $("feld");
feld.addEventListener("pointerdown", e => {
  if (zustand !== "spiel" || e.target.closest("button")) return;
  e.preventDefault(); Ton.start();
  const r = leinwand.getBoundingClientRect(), seite = e.clientX < r.left + r.width * 0.47 ? 0 : 1;
  finger.set(e.pointerId, { seite, y: e.clientY, t: performance.now(), hoehe: r.height, geruettelt: false });
  try { feld.setPointerCapture(e.pointerId); } catch {}
  spiel.flippe(seite, true);
});
feld.addEventListener("pointermove", e => {
  const f = finger.get(e.pointerId); if (!f || zustand !== "spiel") return;
  const dy = (e.clientY - f.y) / f.hoehe;
  if (dy > 0.02 && spiel.bereit()) { laedt = "finger"; laden = Math.min(1, dy / 0.22); }
  else if (laedt === "finger" && dy <= 0.02) { laedt = false; laden = 0; }
  if (dy < -0.07 && !f.geruettelt && performance.now() - f.t < 450) { f.geruettelt = true; spiel.ruettle(); }
});
function fingerWeg(e) {
  const f = finger.get(e.pointerId); if (!f) return;
  finger.delete(e.pointerId);
  if (![...finger.values()].some(g => g.seite === f.seite)) spiel.flippe(f.seite, false);
  if (laedt === "finger") { if (e.type === "pointerup") schiesse(); else { laedt = false; laden = 0; } }
}
feld.addEventListener("pointerup", fingerWeg); feld.addEventListener("pointercancel", fingerWeg);
feld.addEventListener("contextmenu", e => { if (zustand === "spiel") e.preventDefault(); });
addEventListener("blur", () => halte(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) halte(true); });
function tonUm() { stumm = !stumm; merke("stumm", stumm ? "1" : "0"); Ton.stumm(stumm); tonKnopf(); }
function tonKnopf() { $("ton").textContent = stumm ? "Ton an" : "Ton aus"; }
tonKnopf();
$("ton").onclick = () => { tonUm(); $("ton").blur(); };
$("pause").onclick = () => halte(zustand === "spiel");
$("weiter").onclick = () => halte(false);
$("los").onclick = $("nochmal").onclick = starte;

// ---------- Tischwahl ----------
function waehleTisch(t) {
  tisch = t; spiel = SPIELE[t]; merke("tisch", t); rekord = leseRekord(); meldung = hinweis = null; zettel = []; schnipsel = []; funken = [];
  for (const b of document.querySelectorAll("[data-tisch]")) b.setAttribute("aria-pressed", b.dataset.tisch === t);
  for (const x of document.querySelectorAll("[data-nur]")) x.hidden = x.dataset.nur !== t;
  leinwand.setAttribute("aria-label", t === "halle" ? "Flippertisch Turnhalle mit Geräten und Körben" : "Flippertisch mit Pausenhof und Klassenzimmer");
  zeigeMission(t === "halle" ? "aufwaermen" : "schultag"); hinweis = null;
}
document.querySelectorAll("[data-tisch]").forEach(b => b.onclick = () => waehleTisch(b.dataset.tisch));
$("wechseln").onclick = () => { $("zeugnis").hidden = true; $("start").hidden = false; zustand = "start"; waehleTisch(inHalle() ? "schule" : "halle"); $("los").focus({ preventScroll: true }); };

// ---------- Controller ----------
const STOCKZEIT = 2;               // Sekunden, die der rechte Stick bis zur vollen Kraft gezogen werden muss
let vibration = hole("vibration") !== "0", zuege = [];
Pad.vibration(vibration);
function padAnzeige() {
  const da = Pad.da, kann = Pad.kann();
  for (const p of document.querySelectorAll(".padinfo")) p.textContent = Pad.gesperrt ? "Controller sind auf dieser Seite gesperrt." : !da ? "Controller? Drück einen Knopf darauf." : kann ? "Controller verbunden." : "Controller verbunden. Vibration geht in diesem Browser nicht.";
  for (const b of document.querySelectorAll(".vib")) { b.hidden = !da || !kann; b.textContent = vibration ? "Vibration aus" : "Vibration an"; }
  $("knoepfe").hidden = !da; $("tasten").hidden = da; for (const x of document.querySelectorAll("[data-knopf]")) x.textContent = Pad.namen[x.dataset.knopf];
}
document.querySelectorAll(".vib").forEach(b => b.onclick = () => { vibration = !vibration; merke("vibration", vibration ? "1" : "0"); Pad.vibration(vibration); padAnzeige(); Pad.fuehle({ typ: "test" }); });
let kannVorher = null;
function steuere(dt) {
  const p = Pad.lies(), kann = Pad.kann() + "|" + Pad.gesperrt;
  if (p.gewechselt || kann !== kannVorher) { kannVorher = kann; padAnzeige(); }
  if (p.weg) { if (zustand === "spiel") halte(true); return; }   // Batterie leer oder Verbindung weg
  if (!p.da) return;
  const fenster = ["karte", "duell"].find(id => !$(id).hidden);
  if (zustand !== "spiel") {
    if (p.rollen) for (const id of fenster ? [fenster] : ["zeugnis"]) $(id).scrollTop += p.rollen * 900 * dt;
    if (fenster) { if (p.neu.zurueck) schliesse(fenster); }
    else if (zustand === "halt") { if (p.neu.schuss || p.neu.pause) halte(false); }
    else if ((p.neu.schuss || p.neu.pause) && !(zustand === "zeugnis" && $("nochmal").disabled)) {
      starte();   // Ein Knopfdruck am Controller schaltet den Ton nicht in jedem Browser frei
      setTimeout(() => { if (zustand === "spiel" && !stumm && !Ton.laeuft) hinweis = { text: "Für den Ton bitte einmal auf den Tisch klicken.", bis: uhr + 8 }; }, 400);
    }
    return;
  }
  if (p.neu.pause) return halte(true);
  for (const [i, k] of ["links", "rechts"].entries()) { if (p.neu[k]) spiel.flippe(i, true); else if (p.los[k]) spiel.flippe(i, false); }
  if (p.neu.ruetteln) spiel.ruettle();
  if (p.neu.schuss && spiel.bereit()) { laedt = "knopf"; laden = 0; }
  if (p.los.schuss && laedt === "knopf") schiesse();
  if (p.zug > 0 && spiel.bereit() && (!laedt || laedt === "stock")) { if (laedt !== "stock") { laedt = "stock"; laden = 0; zuege = []; } laden = Math.min(1, p.zug, laden + dt / STOCKZEIT); zuege.push([uhr, laden]); }
  else if (laedt === "stock") {   // Beim Zurueckschnellen zaehlt der weiteste Zug der letzten Zehntelsekunde
    laden = Math.max(0, ...zuege.filter(z => uhr - z[0] < 0.12).map(z => z[1])); schiesse(); zuege = [];
  }
  if (laedt === "knopf" || laedt === "stock") Pad.spanne(laden);
}
for (const art of ["pointerdown", "keydown"]) addEventListener(art, () => { if (zustand === "spiel" && !Ton.laeuft) Ton.start(); });

// ---------- Zeichnen ----------
function text(s, x, y, z, farbe, ort = "center") { c.font = z + "px " + SCHRIFT; c.fillStyle = farbe; c.textAlign = ort; c.fillText(s, x, y); }
function ausschnitt(x, y, w, h, masse, dx = 0, dy = 0) {   // Teil des Tisches vergroessert darueberlegen
  if (!elemente.naturalWidth) return;
  const k = elemente.naturalWidth / 415;
  c.drawImage(elemente, (x - w / 2) * k, (y - h / 2) * k, w * k, h * k, x - w * masse / 2 + dx, y - h * masse / 2 + dy, w * masse, h * masse);
}
function figur(nr, x, y, m) { if (figuren.naturalWidth) { const k = figuren.naturalWidth / 170, [sx, w] = [[0, 68], [70, 48], [120, 50]][nr]; c.drawImage(figuren, sx * k, 0, w * k, 64 * k, x, y, w * m, 64 * m); } }
function kreide(s, y, z, farbe) {   // zentriert auf der Tafel, schrumpft bei Bedarf
  c.font = z + "px " + SCHRIFT; const b = c.measureText(s).width; if (b > 114) z *= 114 / b; text(s, 210, y, z, farbe);
}
function tafel() {
  const zwei = (a, b) => { kreide(a, 283, 23, "#ffe58a"); kreide(b, 307, 17, "#fff"); };
  if (meldung && uhr < meldung.bis) return zwei(meldung.oben, meldung.unten);
  if (spiel.doppelt > 0 && (spiel.pause || uhr % 4 < 2)) return zwei("Punkte x" + spiel.faktor(), "noch " + Math.ceil(spiel.doppelt) + " Sekunden");
  if (spiel.regen > 0) return zwei("Hauspause!", "noch " + Math.ceil(spiel.regen) + " Sekunden");
  if (spiel.pause) return spiel.finale ? zwei("Feuerwerk!", "Alles zählt dreifach") : zwei("Große Pause!", "Alles zählt doppelt");
  if (zustand === "spiel" && spiel.bereit() && uhr % 5 > 2.5) return zwei("Kugel " + spiel.kugelNr + " von 3", Pad.da ? Pad.namen.schuss + " halten" : beruehrung ? "nach unten ziehen" : "Leertaste halten");
  if (spiel.mission === "diktat") {
    const d = spiel.diktat; kreide("Diktat " + (d.richtig + 1) + "/" + DIKTAT.woerter, 272, 17, "#fff"); kreide("Triff " + ORTE[d.wort] + "!", 297, 22, "#ffe58a");
    c.lineWidth = 6; c.beginPath(); c.moveTo(158, 312); c.lineTo(262, 312); c.strokeStyle = "rgba(255,255,255,.3)"; c.stroke();
    c.beginPath(); c.moveTo(158, 312); c.lineTo(158 + 104 * Math.max(0, d.uhr) / DIKTAT.zeit, 312); c.strokeStyle = d.uhr < 6 ? "#ff9d8f" : "#ffe58a"; c.stroke(); return;
  }
  if (spiel.mission === "alarm") return spiel.alarm.gefunden ? zwei("Da ist er!", "Hol den Schlüssel") : zwei("Schlüssel weg!", spiel.alarm.durchsucht.length + " von 6 durchsucht");
  if (spiel.mission === "aufraeumen") return zwei("Aufräumen!", spiel.sachen.filter(Boolean).length + " von 6 Sachen");
  if (spiel.mission === "schulfest") return zwei("Schulfest!", Object.keys(STAENDE).filter(fertig).length + " von 6 Ständen");
  Object.entries(NAMEN).forEach(([f, n], i) => {
    const y = 270 + i * 21; text(n, 156, y, 18, KREIDE[f], "left");
    for (let j = 0; j < 3; j++) {
      const x = 222 + j * 17;
      c.beginPath(); c.arc(x, y - 5, 5.5, 0, 7); c.lineWidth = 1.6; c.strokeStyle = KREIDE[f]; c.stroke();
      if (j < spiel.fach[f]) { c.beginPath(); c.moveTo(x - 3, y - 6); c.lineTo(x, y - 2); c.lineTo(x + 7, y - 12); c.lineWidth = 2.6; c.strokeStyle = "#ffe58a"; c.stroke(); }
    }
  });
}
// Textmarker: alles, was Punkte gibt, leuchtet gelb. Was gerade wichtig ist, pulsiert.
function rahmen(x, y, w, h, r) { c.beginPath(); c.roundRect(x - w, y - h, 2 * w, 2 * h, r); }
function leuchte(pfad, staerke, phase = 0, tempo = 3.2) {
  const p = ruhig ? 0.6 : 0.5 + 0.5 * Math.sin(uhr * tempo - phase);
  for (const [d, a] of [[13 + 7 * p, 0.28], [7 + 3 * p, 0.55 + 0.4 * p]]) { pfad(); c.lineWidth = d; c.strokeStyle = `rgba(${gelb},${a * staerke})`; c.stroke(); }
}
const fertig = ort => spiel.staende[ort] >= STAENDE[ort];
// Wie stark ein Element leuchtet: 1 = gerade gesucht, 0.3 = gibt Punkte, ist fuer die Mission aber unwichtig
function wichtig(ort) {
  switch (spiel.mission) {
    case "schultag": return ort in NAMEN ? (spiel.fach[ort] < 3 ? 1 : 0.3) : 0.65;
    case "diktat": return spiel.diktat.wort === ort ? 1 : 0.2;
    case "alarm": return spiel.alarm.gefunden ? (ort === "rampe" ? 1 : 0.2) : VERSTECKE.includes(ort) && !spiel.alarm.durchsucht.includes(ort) ? 1 : 0.2;
    case "aufraeumen": return 0.25;
    case "schulfest": return !(ort in STAENDE) || fertig(ort) ? 0.25 : 1;
    default: return 1;
  }
}
const HOFORTE = ["bumper", "huepf", "rampe"];
function regenbild() {   // Hauspause: grauer Hof, Regen, Schild und Absperrband an beiden Zugaengen
  if (spiel.regen <= 0) return;
  c.save(); c.beginPath(); c.moveTo(20, 218); c.lineTo(20, 170); c.quadraticCurveTo(20, 20, 200, 20); c.quadraticCurveTo(395, 20, 395, 170); c.lineTo(358, 190); c.lineTo(358, 240); c.lineTo(338, 252);
  c.lineTo(296, 248); c.lineTo(200, 222); c.lineTo(98, 240); c.lineTo(60, 234); c.closePath(); c.clip();
  c.fillStyle = "rgba(120,138,170,.5)"; c.fillRect(0, 0, 415, 260);
  c.lineWidth = 2; c.strokeStyle = "rgba(43,95,190,.75)"; c.beginPath();
  for (let i = 0; i < 60; i++) { const x = 20 + (i * 67) % 390, y = 10 + (i * 97 + (ruhig ? 0 : uhr * 330)) % 250; c.moveTo(x, y); c.lineTo(x - 4, y + 13); }
  c.stroke(); c.restore();
  for (const t of TORE) for (const [b, f, strich] of [[11, TINTE, []], [7, "#fffef9", []], [7, "#e0483f", [7, 7]]]) { c.beginPath(); c.moveTo(t.ax, t.ay); c.lineTo(t.bx, t.by); c.lineCap = strich.length ? "butt" : "round"; c.setLineDash(strich); c.lineWidth = b; c.strokeStyle = f; c.stroke(); }
  c.setLineDash([]); c.lineCap = "round";
  c.save(); c.translate(190, 122); c.rotate(-0.04); rahmen(0, 0, 82, 29, 6); c.fillStyle = "#fffef9"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#d9382f"; c.stroke();
  text("Pausenhof gesperrt", 0, -4, 19, "#d9382f"); text("noch " + Math.ceil(spiel.regen) + " Sekunden", 0, 17, 16, TINTE); c.restore();
}
function lichter() {
  const W = Object.fromEntries(Object.keys(ORTE).map(o => [o, spiel.regen > 0 && HOFORTE.includes(o) ? 0 : wichtig(o)])), eilig = o => (spiel.mission === "diktat" || spiel.mission === "alarm") && W[o] === 1 ? 6 : 3.2;
  BUMPER.forEach(b => leuchte(() => { c.beginPath(); c.arc(b.x, b.y, 26, 0, 7); }, W.bumper, b.i * 2.1, eilig("bumper")));
  const l = LAUTSPRECHER; leuchte(() => { c.beginPath(); c.arc(l.x, l.y, l.r, 0, 7); }, 0.65, 1.2);
  for (const z of ZIELE) {
    const [w, h] = z.fach === "deutsch" ? [13, 8] : [8, 13];
    leuchte(() => rahmen(z.x, z.y, w, h, 5), W[z.fach], z.i * 0.7, eilig(z.fach));
  }
  if (W.rampe === 1 && spiel.mission !== "schultag") for (const seite of [rl, rr]) leuchte(() => { c.beginPath(); seite.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); }, 1, 0, eilig("rampe"));
  c.lineWidth = 5; c.strokeStyle = TINTE; for (const seite of [rl, rr]) { c.beginPath(); seite.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }
  if (spiel.bankRuhe <= 0) for (const f of BAENKE) if (!spiel.baenke[f.i]) leuchte(() => rahmen(f.x, f.y, 20, 11, 4), spiel.bankUhr > 0 ? 1 : W.baenke, f.i * 0.8, spiel.bankUhr > 0 ? 11 : eilig("baenke"));
  for (const f of HUEPF) if (!spiel.huepf[f.i]) leuchte(() => rahmen(f.x, f.y, 11, 11, 3), spiel.huepfUhr > 0 ? 1 : W.huepf, f.i * 0.9, spiel.huepfUhr > 0 ? 8 : eilig("huepf"));
}
function geschaltet() {   // getroffene Baenke und Huepffelder sind ganz ausgemalt, ein Balken zeigt die Restzeit
  c.globalCompositeOperation = "multiply"; c.fillStyle = "#ffd83a";
  for (const f of BAENKE) if (spiel.baenke[f.i]) { rahmen(f.x, f.y, 19, 10, 2); c.globalCompositeOperation = "source-over"; c.fill(); }
  c.globalCompositeOperation = "multiply";
  for (const f of HUEPF) if (spiel.huepf[f.i]) { rahmen(f.x, f.y, 11, 11, 2); c.fill(); }
  c.globalCompositeOperation = "source-over";
  for (const f of BAENKE) if (spiel.baenke[f.i]) { rahmen(f.x, f.y, 19, 10, 2); c.lineWidth = 3; c.strokeStyle = TINTE; c.stroke(); text("✓", f.x, f.y + 6, 18, TINTE); }
  for (const [uhrzeit, ganz, x, y, b] of [[spiel.bankUhr, BANKZEIT, 210, 455, 74], [spiel.huepfUhr, HUEPFZEIT, 316, 125, 44]]) if (uhrzeit > 0) {
    c.lineCap = "round"; c.beginPath(); c.moveTo(x - b / 2, y); c.lineTo(x + b / 2, y); c.lineWidth = 8; c.strokeStyle = TINTE; c.stroke();
    c.beginPath(); c.moveTo(x - b / 2, y); c.lineTo(x - b / 2 + b * uhrzeit / ganz, y); c.lineWidth = 4.5; c.strokeStyle = "#ffd83a"; c.stroke();
  }
}
function sache(nr, x, y, m, dreh = 0) {
  if (!sachen.naturalWidth) return;
  const k = sachen.naturalWidth / 400; c.save(); c.translate(x, y); c.rotate(dreh); c.drawImage(sachen, nr * 50 * k, 0, 50 * k, 64 * k, -24 * m, -24 * m, 50 * m, 64 * m); c.restore();
}
function schrift(s, x, y, z, farbe, ort = "center") { c.font = z + "px " + SCHRIFT; c.textAlign = ort; c.lineWidth = 4.5; c.strokeStyle = "#fffef9"; c.strokeText(s, x, y); text(s, x, y, z, farbe, ort); }
function missionsbild() {   // was die laufende Mission zusaetzlich auf den Tisch malt
  if (spiel.mission === "aufraeumen") for (const s of SACHEN) if (!spiel.sachen[s.i]) {
    const w = ruhig ? 0 : Math.sin(uhr * 5 + s.i * 1.1), x = s.x + w * 3.5;   // schaukelt leicht hin und her
    leuchte(() => { c.beginPath(); c.arc(x, s.y, 15, 0, 7); }, 1, s.i, 5); c.fillStyle = "#fffef9"; c.beginPath(); c.arc(x, s.y, 16, 0, 7); c.fill();
    sache(s.i, x, s.y, 0.7, w * 0.3);
  }
  if (spiel.mission === "alarm") {
    if (spiel.alarm.gefunden) {
      const { x, y } = SCHLUESSEL; leuchte(() => { c.beginPath(); c.arc(x, y, 20, 0, 7); }, 1, 0, 6); c.fillStyle = "#fffef9"; c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill();
      sache(6, x, y + (ruhig ? 0 : Math.sin(uhr * 6) * 4), 0.95, -0.4);
    }
    else for (const o of spiel.alarm.durchsucht) schrift("leer", ...(o === "baenke" ? [210, 461] : SCHILD[o]), 17, "#51649b");
  }
  if (spiel.mission === "schulfest" || spiel.finale) {
    for (const [y0, a, b, durch] of [[36, 78, 322, 26], [250, 28, 60, 10], [505 + TIEF, 30, 350, 16]]) {   // Wimpelketten
      const n = Math.round((b - a) / 20), p = t => [a + (b - a) * t, y0 + durch * 4 * t * (1 - t)];
      c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(...p(i / n)); c.lineWidth = 1.6; c.strokeStyle = TINTE; c.stroke();
      for (let i = 0; i < n; i++) { const [x1, y1] = p((i + 0.1) / n), [x2, y2] = p((i + 0.9) / n); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 14); c.closePath(); c.fillStyle = ["#e85a7a", "#ffc928", "#3f9fe0", "#3fa35b"][i % 4]; c.fill(); c.stroke(); }
    }
    if (spiel.mission) for (const o in STAENDE) schrift(fertig(o) ? STANDNAME[o] + " ✓" : STANDNAME[o] + (STAENDE[o] > 1 ? " " + spiel.staende[o] + "/" + STAENDE[o] : ""), ...SCHILD[o], 15, fertig(o) ? "#2b8a48" : "#c2305c");
  }
}
function feuerwerk(dt) {
  if (spiel.finale && !inHalle() && !ruhig && uhr > naechsteRakete && zustand === "spiel") {
    naechsteRakete = uhr + 0.45 + Math.random() * 0.5; Ton.spiele("rakete");
    const x = 60 + Math.random() * 270, y = 60 + Math.random() * 300, f = ["#e85a7a", "#ffc928", "#3f9fe0", "#3fa35b", "#a34fd0"][Math.floor(Math.random() * 5)];
    for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283, v = 70 + Math.random() * 60; funken.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, t: 0, f }); }
  }
  funken = funken.filter(f => (f.t += dt) < 0.9);
  for (const f of funken) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 70 * dt; c.globalAlpha = 1 - f.t / 0.9; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - f.vx * 0.06, f.y - f.vy * 0.06); c.lineWidth = 3; c.strokeStyle = f.f; c.stroke(); }
  c.globalAlpha = 1;
}
function hinweiszeile() {   // Aufgabe in ein bis zwei Zeilen zwischen den Schleudern
  if (!hinweis || uhr > hinweis.bis || !spiel.laeuft || (inHalle() && meldung && uhr < meldung.bis)) return;
  const zeilen = [""]; c.font = "17px " + SCHRIFT;
  for (const w of hinweis.text.split(" ")) { const z = (zeilen.at(-1) + " " + w).trim(); if (c.measureText(z).width > 168 && zeilen.at(-1)) zeilen.push(w); else zeilen[zeilen.length - 1] = z; }
  zeilen.forEach((z, i) => schrift(z, 189, 545 + TIEF + i * 19 - (zeilen.length > 2 ? 10 : 0), 17, "#d9382f"));
}
function rampenpfeile() {   // Lauflicht nach oben
  if (spiel.regen > 0) return;
  [2, 5, 8, 11].forEach((n, i) => {
    const [x, y] = RAMPE[n], q = RAMPE[n + 1], an = ruhig || Math.floor(uhr * 5) % 5 === i;
    c.save(); c.translate(x, y); c.rotate(Math.atan2(q[1] - y, q[0] - x)); c.beginPath(); c.moveTo(-5, -10); c.lineTo(6, 0); c.lineTo(-5, 10);
    c.lineWidth = an ? 9 : 5; c.strokeStyle = an ? "#5a2fa0" : "#6b3fb0"; c.stroke(); if (an) { c.lineWidth = 5; c.strokeStyle = "#ffe14d"; c.stroke(); } c.restore();
  });
}
const beruehrung = matchMedia("(pointer: coarse)").matches;
function maleKlassenzimmer(dt) {
  if (bild.naturalWidth) c.drawImage(bild, 0, 0, 415, 720);
  // Glocke und Kinder
  const laeutet = uhr < glockeBis; c.save(); c.globalAlpha = laeutet ? 1 : 0.5; c.translate(190, 38); c.rotate(laeutet ? Math.sin(uhr * 22) * 0.35 : 0); figur(0, -34, 0, 1); c.restore();
  const h = i => spiel.pause && !ruhig ? Math.abs(Math.sin(uhr * 7 + i * 1.3)) * 12 : 0;
  c.globalAlpha = spiel.pause ? 1 : 0.5; figur(1, 258, 45 - h(0), 0.78); if (spiel.mission !== "alarm") figur(2, 88, 158 - h(1), 0.72); c.globalAlpha = 1;
  if (spiel.mission === "alarm") sache(7, 104, 180, 0.85);
  lichter();
  if (elemente.naturalWidth) c.drawImage(elemente, 0, 0, 415, 720);
  geschaltet(); rampenpfeile(); missionsbild();
  for (const b of BUMPER) if (huepf[b.i] > 0) {
    huepf[b.i] = Math.max(0, huepf[b.i] - dt * 6); const m = 1 + 0.2 * huepf[b.i];
    c.save(); c.beginPath(); c.arc(b.x, b.y, 28 * m, 0, 7); c.clip(); ausschnitt(b.x, b.y, 58, 58, m); c.restore();
  }
  if (lautAn > 0) {                // Lautsprecher huepft und sendet Schallwellen
    lautAn = Math.max(0, lautAn - dt * 2.5); const l = LAUTSPRECHER, m = 1 + 0.2 * Math.max(0, lautAn * 2 - 1);
    c.save(); c.beginPath(); c.arc(l.x, l.y, (l.r + 2) * m, 0, 7); c.clip(); ausschnitt(l.x, l.y, 40, 40, m); c.restore();
    c.lineWidth = 2.5; for (const i of [0, 1, 2]) { c.beginPath(); c.arc(l.x, l.y, 24 + i * 9 + (1 - lautAn) * 14, 1.25, 1.9); c.strokeStyle = `rgba(15,127,122,${lautAn})`; c.stroke(); }
  }
  for (const z of ZIELE) { const b = blitz.get(z.fach + z.i) || 0; if (b > 0) { blitz.set(z.fach + z.i, b - dt * 3); c.fillStyle = "rgba(255,226,80," + b * 0.9 + ")"; c.beginPath(); c.arc(z.x, z.y, 17, 0, 7); c.fill(); ausschnitt(z.x, z.y, z.fach === "deutsch" ? 27 : 17, z.fach === "deutsch" ? 17 : 27, 1 + b * 0.15); } }
  regenbild(); tafel(); hinweiszeile();
}
function maleKugel(b, dt) {
  const v = Math.hypot(b.vx, b.vy);
  if (v > 250) { c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); c.lineWidth = 11; c.strokeStyle = "rgba(43,63,122,.16)"; c.stroke(); }
  b.dreh = (b.dreh || 0) + b.vx * dt / R; Extras.kugel(c, Extras.karte.kugel, b.x, b.y, R, b.dreh);
}
function zeichne(dt) {
  const k = leinwand.width / 415;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 415, 720); c.lineCap = c.lineJoin = "round";
  if (wackel > 0) { wackel = Math.max(0, wackel - dt * 4); if (!ruhig) c.translate(Math.sin(uhr * 90) * 5 * wackel, Math.cos(uhr * 70) * 3 * wackel); }
  if (inHalle()) { halle.unten(dt); hinweiszeile(); } else maleKlassenzimmer(dt);
  if (spiel.schutz > 0 && !spiel.schutzBenutzt && !spiel.pause && spiel.laeuft && spiel.kugeln.some(b => !b.bahn)) text("Schutzzeit " + Math.ceil(spiel.schutz), 189, 612 + TIEF, 17, "#2b8a48");
  // Abschuss: Bleistift
  const zug = laden * 34; c.save(); c.translate(376.5, 653 + zug);
  c.fillStyle = "#ffc928"; c.strokeStyle = TINTE; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-6, 10); c.lineTo(0, 0); c.lineTo(6, 10); c.lineTo(6, 48 - zug); c.lineTo(-6, 48 - zug); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = TINTE; c.beginPath(); c.moveTo(-2, 4); c.lineTo(0, 0); c.lineTo(2, 4); c.fill(); c.restore();
  if (laden > 0) { c.fillStyle = "#e0483f"; c.fillRect(361, 640 - 90 * laden, 5, 90 * laden); }
  for (const f of spiel.flipper) {
    const x = f.x + Math.cos(f.w) * f.s * f.l, y = f.y + Math.sin(f.w) * f.l;
    for (const [b, farbe] of [[19, TINTE], [12.5, "#e0483f"]]) { c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(x, y); c.lineWidth = b; c.strokeStyle = farbe; c.stroke(); }
    c.beginPath(); c.moveTo(f.x + (x - f.x) * 0.2, f.y + (y - f.y) * 0.2 - 2.5); c.lineTo(f.x + (x - f.x) * 0.85, f.y + (y - f.y) * 0.85 - 2.5); c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,.55)"; c.stroke();
    c.beginPath(); c.arc(f.x, f.y, 3.5, 0, 7); c.fillStyle = "#ffe58a"; c.fill();
  }
  for (const b of spiel.kugeln) if (!b.weg || b.weg.art === "garage" || b.weg.art === "seil") maleKugel(b, dt);
  if (inHalle()) {                 // Langbank und Geheimgang: Die Kugel laeuft ueber der Bank, im Gang ist sie nur zu ahnen
    c.globalAlpha = 0.3; for (const b of spiel.kugeln) if (b.weg?.art === "gang") maleKugel(b, dt); c.globalAlpha = 1;
    halle.darueber(); for (const b of spiel.kugeln) if (b.weg?.art === "bank") maleKugel(b, dt);
  }
  zettel = zettel.filter(z => (z.t += dt) < 0.9);
  for (const z of zettel) { c.globalAlpha = Math.min(1, (0.9 - z.t) * 3); c.font = z.gross + "px " + SCHRIFT; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#fffef9"; c.strokeText(z.text, z.x, z.y - z.t * 26); text(z.text, z.x, z.y - z.t * 26, z.gross, z.farbe); }
  c.globalAlpha = 1;
  feuerwerk(dt);
  if (stempelBild && (stempelBild.t += dt) < 1.5) {   // Stempelabdruck
    const { t, x, y } = stempelBild, m = ruhig ? 1 : 1 + Math.max(0, 0.16 - t) * 9;
    c.save(); c.globalAlpha = Math.min(1, (1.5 - t) * 2) * 0.9; c.translate(x, y); c.rotate(-0.22); c.scale(m, m);
    c.beginPath(); c.arc(0, 0, 33, 0, 7); c.fillStyle = "rgba(255,240,238,.85)"; c.fill(); c.lineWidth = 4; c.strokeStyle = "#d9382f"; c.stroke();
    text("Stempel!", 0, 6, 18, "#d9382f"); c.restore();
  }
  schnipsel = schnipsel.filter(s => s.y < 730);
  for (const s of schnipsel) { s.x += s.vx * dt; s.y += s.vy * dt; s.w += dt * 5; c.save(); c.translate(s.x, s.y); c.rotate(s.w); c.fillStyle = s.f; c.fillRect(-4, -2.5, 8, 5); c.restore(); }
}
const abschusshilfe = () => Pad.da ? Pad.namen.schuss + " halten" : beruehrung ? "nach unten ziehen" : "Leertaste halten";
const halle = Turnhalle({ c, spiel: SPIELE.halle, uhr: () => uhr, ruhig, leuchte, rahmen, schrift, text, sage, zettelchen, stempel, konfetti, zahl, TINTE, SCHRIFT, zeigeMission, abschusshilfe,
  meldung: () => meldung && uhr < meldung.bis ? meldung : null, hinweise: () => hinweis && uhr < hinweis.bis,
  ohneHinweis() { hinweis = null; },
  warte() { hinweis = null; $("mission").textContent = "Pause"; $("aufgabe").textContent = "Triff die Trillerpfeife, dann beginnt die nächste Mission."; for (const li of $("ablauf-halle").children) li.className = ""; } });
waehleTisch(tisch);
let vorher = 0, rest = 0, gezeigt = "";
function bildLauf(t) {
  const dt = Math.min(0.05, (t - vorher) / 1000 || 0); vorher = t; steuere(dt); tick(dt); requestAnimationFrame(bildLauf);
}
function tick(dt) {
  if (zustand !== "halt") uhr += dt;
  if (zustand === "spiel") {
    if (laedt === "taste" || laedt === "knopf") laden = Math.min(1, laden + dt / 1.1);
    for (rest += dt; rest >= DT; rest -= DT) spiel.schritt();
    for (const e of spiel.ereignisse) verarbeite(e);
    spiel.ereignisse.length = 0;
  }
  zeichne(zustand === "halt" ? 0 : dt);
  const g = gegner();
  if (g && zustand === "spiel" && !ueberholt && spiel.punkte > g.punkte) { ueberholt = true; sage("Überholt!", g.name + " ist geschlagen", 2.6); Ton.spiele("schulfest"); konfetti(); }
  const neu = zahl(spiel.punkte) + "|" + spiel.kugelNr + "/" + (spiel.kugelzahl || 3) + "|" + zahl(g ? g.punkte : Math.max(rekord, spiel.punkte)) + "|" + (g ? (ueberholt ? "Geschlagen" : "Schlag " + g.name) : "Rekord");
  if (neu !== gezeigt) { gezeigt = neu; const [p, n, r, titel] = neu.split("|"); $("rekordtitel").textContent = titel; $("punkte").textContent = p; $("kugel").textContent = n; $("rekord").textContent = r; }
  const f = spiel.laeuft ? spiel.faktor() : 1; $("faktor").hidden = f < 2; $("faktor").textContent = "x" + f;
}
requestAnimationFrame(bildLauf);
}
