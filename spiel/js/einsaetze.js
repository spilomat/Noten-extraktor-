'use strict';
// Einsatzarten mit ihren Verläufen. art: normal | klein | eskal
// Antworten: [Text, 'r' richtig | 'u' ungenau | 'f' falsch]

const klingeln = (s, rolle, wer, sek = 1.5) => {
  const t = s.tuer('haustuer');
  s.aufgabe({ l: 'An der Haustür klingeln', kurz: 'Klingeln', rolle, ziel: { x: t.x + .5, y: t.y + 1.5 }, r: .8, dauer: 2, prio: 8, wenn: () => t.zu, tun: p => {
    if (!wer) { s.sag('Keiner macht auf.', p.einheit.name); s.flags.stumm = true; if (s.beiStumm) s.beiStumm(); return; }
    s.nach(sek, () => { s.gehe(wer, t.x + .5, t.y - .6); wer.beiZiel = () => { wer.bekannt = true; wer.zuSehen = true; t.zu = t.ab = false; s.sag(`${wer.name} öffnet die Tür.`); if (s.beiOffen) s.beiOffen(); }; if (!wer.weg.length && wer.beiZiel) { const f = wer.beiZiel; wer.beiZiel = null; f(); } });
  } });
};
const kopf = () => wahl(NACHNAMEN);
const frei = art => Spiel.freie(art).length;
// Täter im Haus: für mehrere Verläufe gleich
const hausSuche = s => { s.aufgaben.filter(a => a.tuer && a.tuer.id === 'haustuer' && (a.kurz === 'Eintreten' || a.kurz === 'Ramme')).forEach(a => { a.prio = 8; }); s.suche = true; };

const TYPEN = {
  auto: {
    n: 'Verkehrsunfall', ort: 'parkplatz', geld: 100, zeichen: 'U',
    anfang: ['Hallo? Mir ist gerade einer ins Auto gefahren. Beim Ausparken. Und jetzt streiten wir uns.', 'Guten Tag, ich stehe hier auf dem Parkplatz. Es hat gekracht, nur Blech. Können Sie jemanden schicken?'],
    fragen: ['Ist jemand verletzt?', 'Wie verhält sich der andere Fahrer?', 'Was genau ist passiert?', 'Steht jemand im Weg?', 'Haben Sie das Kennzeichen?'],
    stich: [{ l: 'Blechschaden', k: { fustw: 1 } }, { l: 'Unfall mit Verletzten', k: { fustw: 1, rtw: 1 } }, { l: 'Unfall mit Streit', k: { fustw: 2 } }],
    basis(s) {
      const A = s.zivil('Herr ' + kopf(), 'fahrerA', { rolleImFall: 'A' }), B = s.zivil('Frau ' + kopf(), 'fahrerB', { rolleImFall: 'B' }); A.blick = 0; B.blick = Math.PI; A.bekannt = B.bekannt = true;
      const schuld = chance(.5) ? A : B, f = s.flags;
      s.aufgabe({ l: 'Unfallstelle sichern', kurz: 'Sichern', ziel: s.p('sicher'), dauer: 3, prio: 9, tun: () => { f.gesichert = true; s.zeichen.push({ art: 'huetchen', ...s.p('sicher'), t: 1e9 }); } });
      s.aufgabe({ l: A.name + ' befragen', kurz: 'Befragen', ziel: A, dauer: 4, prio: 7, tun: p => { f.a = 1; s.sag(schuld === A ? 'Er sagt: Ich stand schon halb draußen, sie hätte warten müssen.' : 'Er sagt: Ich stand still, die ist mir reingefahren.', p.einheit.name); if (s.nachA) s.nachA(p); } });
      s.aufgabe({ l: B.name + ' befragen', kurz: 'Befragen', ziel: B, dauer: 4, prio: 7, tun: p => { f.b = 1; s.sag(schuld === B ? 'Sie sagt: Da war frei, dann hat es gerumst.' : 'Sie sagt: Ich bin nur vorbeigefahren.', p.einheit.name); } });
      s.aufgabe({ l: 'Schaden fotografieren', kurz: 'Fotografieren', ziel: s.p('schaden'), dauer: 3, prio: 6, tun: p => { f.foto = 1; s.sag(schuld === A ? 'Spuren: Der Rote ist rückwärts ins stehende blaue Auto.' : 'Spuren: Der Blaue hat den Roten seitlich gestreift, der Rote stand.', p.einheit.name); } });
      s.aufgabe({ l: 'Ausweise prüfen', kurz: 'Ausweise prüfen', ziel: A, dauer: 3, prio: 5, wenn: () => f.a && f.b, tun: p => { f.ausweis = 1; if (s.nachAusweis) s.nachAusweis(p); } });
      const abschluss = s.abschluss = () => {
        if (s.e.haken) { if (chance(.88)) s.schluss('Schuldfrage geklärt, Protokoll fertig.'); else { s.note(-.15, 'Schuldfrage falsch aufgenommen'); s.schluss('Protokoll fertig. Bei der Schuldfrage gab es Streit.'); } return; }
        const w = x => ({ l: x === A ? `${A.name} (rotes Auto)` : `${B.name} (blaues Auto)`, fn: () => { if (x === schuld) { s.note(.05, 'Schuldfrage richtig geklärt'); s.schluss('Passt zu den Spuren. Protokoll fertig.'); } else { s.note(-.2, 'Falscher Fahrer verwarnt'); s.schluss('Protokoll fertig. Die Spuren sprechen aber dagegen.'); } } });
        s.frage('Wer bekommt die Verwarnung?', [w(A), w(B)], { zeit: 60, vorsicht: schuld === A ? 0 : 1 });
      };
      s.pruefen = () => { if (!f.zu && f.ausweis && f.foto && f.gesichert && !s.haelt) { f.zu = 1; abschluss(); } };
      return { A, B, f };
    },
    verl: [
      { id: 'normal', art: 'normal', w: 'Ein ganz normaler Parkrempler.', vz: null, a: [['Nein, alles gut. Nur der Kotflügel.', 'r'], ['Der ist patzig, aber geht schon.', 'r'], ['Er sagt so, ich sage so. Es hat halt gekracht.', 'u'], ['Ein bisschen, ja. Die anderen hupen schon.', 'r'], ['Ja, steht hier vor mir, ich gebe es der Streife.', 'r']], start(s) { TYPEN.auto.basis(s); } },
      { id: 'nervoes', art: 'normal', w: 'Harmlos. Der andere Fahrer war nur nervös, weil er zu spät zur Arbeit kam.', vz: 'Nervosität ist nicht immer verdächtig.', a: [['Nein, keiner.', 'r'], ['Ganz nervös, der schaut dauernd auf die Uhr.', 'r'], ['Beim Rausfahren berührt, mehr nicht.', 'r'], ['Nein, geht alles vorbei.', 'r'], ['Moment, ich lese vor. Ja, habe ich notiert.', 'r']], start(s) { TYPEN.auto.basis(s); } },
      { id: 'haftbefehl', art: 'klein', w: 'Gegen den anderen Fahrer lag ein Haftbefehl vor.', vz: 'Er wollte unbedingt ohne Polizei klären.', a: [['Nein, nur Blech.', 'r'], ['Der wollte mir 200 Euro geben, damit ich nicht anrufe.', 'r'], ['Er ist mir reingefahren, ganz klar.', 'u'], ['Nein.', 'r'], ['Er hat sich davor gestellt, komisch.', 'r']],
        start(s) { const { A } = TYPEN.auto.basis(s); s.haelt = true; s.nachAusweis = () => haftFrage(s, A, 'hat einen offenen Haftbefehl. Er weiß noch nicht, dass wir es wissen.'); } },
      { id: 'alkohol', art: 'klein', w: 'Der andere Fahrer war betrunken.', vz: 'Die undeutliche Sprache im Hintergrund.', a: [['Nee, nee. Alles heil.', 'r'], ['Der ist total freundlich, redet ein bisschen komisch.', 'r'], ['Der ist Schlangenlinien gefahren, glaube ich.', 'r'], ['Er hat halb auf dem Gehweg geparkt.', 'r'], ['Ja. Und hingesetzt hat er sich jetzt auch noch.', 'r']],
        start(s) { const { A, f } = TYPEN.auto.basis(s); s.haelt = true; s.nachA = p => { s.sag('Der Herr riecht deutlich nach Alkohol.', p.einheit.name); s.aufgabe({ l: 'Atemalkohol testen', kurz: 'Alkoholtest', ziel: A, dauer: 4, prio: 8, tun: q => { s.sag('1,4 Promille. Autoschlüssel wird sichergestellt.', q.einheit.name); s.aufgabe({ l: 'Blutprobe veranlassen', kurz: 'Zur Blutprobe mitnehmen', ziel: A, dauer: 3, prio: 8, tun: () => { s.note(.05, 'Trunkenheitsfahrt erkannt'); f.zu = 1; s.nach(2, () => s.schluss('Wir nehmen den Fahrer mit zur Blutprobe.')); } }); } }); }; } },
      { id: 'kollaps', art: 'eskal', geld: 900, w: 'Die Fahrerin hatte einen Herzinfarkt und brach vor Ort zusammen.', vz: 'Druck in der Brust, als Schreck abgetan.', a: [['Nur der Schreck. Es drückt ein bisschen in der Brust, wird schon.', 'r'], ['Der ist nett, hat mir einen Stuhl gebracht.', 'r'], ['Ich weiß es nicht mehr genau, mir war kurz schwindelig.', 'r'], ['Nein, alles frei.', 'r'], ['Können Sie das nicht nachher fragen? Ich muss mich setzen.', 'r']],
        start(s) { const { B, f } = TYPEN.auto.basis(s); s.haelt = true; s.nach(11, () => { s.sag(`${B.name} fasst sich an die Brust und sackt zusammen!`, s.sprecher()); s.patient(B, 62 - 10 * s.e.verzug, .75); s.aufgaben.filter(a => a.ziel === B && a.kurz === 'Befragen').forEach(a => { a.fertig = true; }); f.b = 1; s.brauche('rtw', 'Zusammenbruch vor Ort. Wir brauchen sofort einen Rettungswagen.'); s.brauche('nef', 'Und einen Notarzt, das sieht nach dem Herzen aus.'); B.beiTransport = () => { s.note(.15, 'Patientin gerettet'); s.schluss('Patientin ist unterwegs, den Unfall nehmen wir später auf.'); }; B.beiTod = () => s.schluss('Wir sichern hier nur noch ab.'); }); } },
      { id: 'flucht', art: 'eskal', geld: 1200, w: 'Das rote Auto war gestohlen, der Fahrer wollte flüchten.', vz: 'Der Motor lief die ganze Zeit weiter.', a: [['Nein, zum Glück nicht.', 'r'], ['Der sitzt halb im Auto, der Motor läuft noch.', 'r'], ['Der kam da raus wie ein Irrer.', 'r'], ['Nur er selbst, er will ständig los.', 'r'], ['Da ist ein anderes vorne als hinten, kann das sein?', 'r']],
        start(s) { const { A, f } = TYPEN.auto.basis(s); s.haelt = true; s.taeter(A, { flieht: null, mild: .1 }); s.aufgaben.filter(a => a.ziel === A && ['Ansprechen, zum Aufgeben bewegen', 'Überwältigen'].includes(a.kurz)).forEach(a => { const w = a.wenn; a.wenn = q => f.rennt && w(q); });
          const ende = () => { f.zu = 1; s.nach(1.5, () => s.schluss('Autodieb festgenommen, Wagen sichergestellt.')); }; A.beiGefasst = () => { s.note(.15, 'Autodieb gefasst'); ende(); };
          s.nachAusweis = p => { s.sag('Die Kennzeichen passen nicht zum Auto. Achtung, er läuft los!', p.einheit.name); f.rennt = 1; Runden.halt(s, 'Er läuft los!'); A.v = 2.35; const z = s.p('fluchtA'); s.gehe(A, z.x, z.y); A.beiZiel = () => { if (A.aufgegeben || A.gesichert) return; A.weg_ = true; A.zustand = 'weg'; const n = frei('fustw');
            s.frage('Er ist zu Fuß weg. Was tun?', [{ l: `Fahndung mit allen freien Streifen (${n} frei, 150 €)`, fn: () => { s.e.extra += 150; if (chance(.25 + n * .12)) { s.note(.05, 'Bei der Fahndung gefasst'); s.schluss('Kollegen haben ihn zwei Straßen weiter gestellt.'); } else { s.note(-.25, 'Autodieb entkommen'); s.schluss('Fahndung ohne Ergebnis.'); } } }, { l: 'Auto sichern, Spuren aufnehmen', fn: () => { s.note(-.2, 'Autodieb entkommen'); s.schluss('Auto ist gesichert, der Fahrer ist weg.'); } }], { vorsicht: 1 }); }; }; } },
    ],
  },

  ruhe: {
    n: 'Ruhestörung', ort: 'haus', geld: 150, zeichen: 'R',
    anfang: ['Ja hallo, bei meinen Nachbarn ist schon wieder so ein Krach. Schicken Sie da mal wen.', 'Ich kann nicht schlafen! Nebenan geht es seit einer Stunde rund.'],
    fragen: ['Was für ein Krach genau?', 'Hören Sie Stimmen?', 'Sind Kinder in der Wohnung?', 'Hat jemand eine Waffe?', 'Kommt das öfter vor?'],
    stich: [{ l: 'Ruhestörung', k: { fustw: 1 } }, { l: 'Streit in Wohnung', k: { fustw: 2 } }, { l: 'Häusliche Gewalt', k: { fustw: 2, rtw: 1 } }, { l: 'Bewaffneter Täter', k: { sek: 1, fustw: 2, rtw: 1 } }],
    verl: [
      { id: 'party', art: 'normal', w: 'Eine laute Geburtstagsfeier.', vz: null, a: [['Musik. Und alle singen schief.', 'r'], ['Ja, Gelächter, bestimmt zehn Leute.', 'u'], ['Glaube nicht, um die Uhrzeit.', 'u'], ['Quatsch, höchstens eine Gitarre.', 'r'], ['Einmal im Jahr. Aber dann richtig.', 'r']], start(s) { feier(s, false); } },
      { id: 'streitlaut', art: 'normal', w: 'Zwei Freunde haben beim Fußball geschrien.', vz: 'Schreien kam vom Fernseher, nicht von Gewalt.', a: [['Geschrei! Richtig aggressiv, alle paar Minuten.', 'u'], ['Zwei Männer, die brüllen sich an.', 'f'], ['Weiß ich nicht.', 'u'], ['Keine Ahnung, klingt aber übel.', 'u'], ['Immer samstags, komisch eigentlich.', 'r']], start(s) { feier(s, false, 'Der Fernseher läuft auf voller Lautstärke, Fußball.'); } },
      { id: 'jugend', art: 'klein', w: 'Auf der Feier waren betrunkene Jugendliche.', vz: 'Die jungen Stimmen im Hintergrund.', a: [['Musik und Flaschen, die umfallen.', 'r'], ['Ja, ganz junge Stimmen.', 'r'], ['Die Eltern sind doch verreist, also nein.', 'f'], ['Nein.', 'r'], ['Nur wenn die Eltern weg sind.', 'r']], start(s) { feier(s, true); } },
      { id: 'gewalt', art: 'eskal', geld: 1600, w: 'Häusliche Gewalt mit einem Messer. Eine Frau war verletzt, ein Kind im Haus.', vz: 'Der Schrei, danach Stille, und das Weinen im Hintergrund.', a: [['Musik, und irgendwas ist umgefallen. Die streiten halt.', 'u'], ['Vorhin hat sie geschrien. Jetzt nicht mehr.', 'r'], ['Nein, die haben keine. (Im Hintergrund weint ein Kind.)', 'f'], ['Quatsch, das sind normale Leute.', 'f'], ['Letzte Woche war schon mal Polizei da.', 'r']],
        start(s) {
          const T = s.zivil('Der Mann', 'kueche', { stress: 60 }), O = s.zivil('Frau ' + kopf(), 'schlaf'), K = s.zivil('Das Kind', 'kind', { klein: true });
          s.taeter(T, { waffe: 'messer', stress: 58 }); s.patient(O, 66 - 14 * s.e.verzug, .22); klingeln(s, ['pol'], null); s.beiStumm = () => {
            s.sag('Aus dem Haus ist ein Wimmern zu hören.', s.sprecher());
            s.frage('Keiner öffnet, drinnen wimmert jemand. Wie vorgehen?', [{ l: 'Tür eintreten, sofort rein', fn: () => { hausSuche(s); } }, { l: 'Leise umstellen, auf Verstärkung warten', fn: () => { s.sag('Wir warten auf eine zweite Streife.', s.sprecher()); s.bedarf.delete('fustw'); if (s.team('pol').length < 4) Spiel.anfrage(s.e, 'fustw', 'Zweite Streife zur Unterstützung.'); const warten = () => { if (s.team('pol').length + s.team('sek').length >= 4 || s.t > f0 + 60) hausSuche(s); else s.nach(2, warten); }; const f0 = s.t; warten(); } }, { l: 'SEK rufen', fn: () => { Spiel.anfrage(s.e, 'sek', 'Bewaffneter Täter möglich, SEK zur Einsatzstelle.'); const f0 = s.t, w = () => { if (s.hat('sek') || s.t > f0 + 90) hausSuche(s); else s.nach(2, w); }; w(); } }], { vorsicht: 1 }); };
          T.beiSicht = () => s.sag('Achtung, er hat ein Messer!', s.sprecher()); O.beiSicht = () => { s.sag('Verletzte Person gefunden. Wir brauchen den Rettungsdienst.', s.sprecher()); s.brauche('rtw', 'Rettungswagen für die Verletzte.'); };
          s.aufgabe({ l: 'Kind in Sicherheit bringen', kurz: 'Zu sich nehmen', rolle: ['pol', 'sek', 'rd'], ziel: K, dauer: 3, prio: 5, wenn: () => T.gesichert, tun: p => { s.flags.kind = 1; K.weg_ = true; s.note(.05, 'Kind betreut'); s.sag('Das Kind ist bei uns und unverletzt.', p.einheit.name); } });
          s.pruefen = () => { if (T.gesichert && (O.weg_ || O.koerper.hp <= 0) && s.flags.kind && (!T.koerper || T.weg_ || T.koerper.hp <= 0)) { if (O.weg_) s.note(.12, 'Verletzte gerettet'); s.schluss('Täter in Gewahrsam, alle versorgt.'); } };
        } },
    ],
  },

  brust: {
    n: 'Medizinischer Notfall', ort: 'haus', geld: 400, zeichen: 'M',
    anfang: ['Mein Mann hat Schmerzen in der Brust. Ich weiß nicht, ob das schlimm ist.', 'Kommen Sie bitte, meinem Vater geht es gar nicht gut!'],
    fragen: ['Atmet er normal?', 'Wie sieht er aus?', 'Seit wann hat er das?', 'Hat er Vorerkrankungen?', 'Ist er ansprechbar?'],
    stich: [{ l: 'Unwohlsein', k: { rtw: 1 } }, { l: 'Herzinfarkt', k: { rtw: 1, nef: 1 } }, { l: 'Bewusstlos', k: { rtw: 1, nef: 1, hlf: 1 } }],
    verl: [
      { id: 'normal', art: 'normal', w: 'Herzrhythmusstörung, gut behandelbar.', vz: null, a: [['Ja, etwas schnell.', 'r'], ['Blass ist er immer.', 'u'], ['Seit heute früh.', 'r'], ['Bluthochdruck, dafür nimmt er was.', 'r'], ['Ja, er schimpft schon.', 'r']], start(s) { krank(s, 78, .1); } },
      { id: 'panik', art: 'normal', w: 'Eine Panikattacke, kein Herzinfarkt.', vz: 'Kribbeln in den Händen spricht eher für Atmung als für Herz.', a: [['Nein, ganz schnell, wie nach dem Rennen!', 'r'], ['Schweißnass. Er sagt, er stirbt!', 'u'], ['Seit einem Streit vorhin.', 'r'], ['Nein, der ist doch erst 30.', 'r'], ['Ja, aber seine Hände kribbeln.', 'r']], start(s) { krank(s, 86, .02); } },
      { id: 'weigert', art: 'klein', w: 'Ein echter Infarkt, aber der Patient wollte nicht mitfahren.', vz: 'Er wollte gar nicht, dass angerufen wird.', a: [['Ja, ja, sagt er.', 'u'], ['Grau im Gesicht.', 'r'], ['Er sagt erst seit eben. Ich glaube, schon länger.', 'r'], ['Er geht nie zum Arzt.', 'r'], ['Er ruft, ich soll auflegen.', 'r']],
        start(s) { const P = krank(s, 66, .16); P.bleibt = true; P.beiUntersucht = p => { s.sag('Das EKG gefällt mir nicht. Er will aber nicht mit.', p.einheit.name);
          const ja = t => { P.bleibt = false; s.note(.08, 'Patient überzeugt'); s.sag(t, s.sprecher()); };
          s.frage('Der Patient lehnt den Transport ab. Was tun?', [{ l: 'In Ruhe mit ihm und seiner Frau reden', fn: () => s.nach(6, () => { if (chance(.7)) ja('Seine Frau hat ihn überredet, er kommt mit.'); else { s.sag('Er bleibt stur. Vielleicht hört er auf einen Notarzt.', s.sprecher()); s.brauche('nef', 'Notarzt bitte, der Patient weigert sich.'); const w = () => s.hat('na') ? s.nach(3, () => ja('Der Notarzt hat ihn überzeugt.')) : s.nach(2, w); w(); } }) }, { l: 'Notarzt dazuholen', fn: () => { s.brauche('nef', 'Notarzt bitte, der Patient weigert sich.'); const w = () => s.hat('na') ? s.nach(3, () => ja('Der Notarzt hat ihn überzeugt.')) : s.nach(2, w); w(); } }, { l: 'Unterschreiben lassen und gehen', fn: () => { s.note(-.5, 'Infarkt nicht ernst genommen'); s.schluss('Er hat unterschrieben. Wir rücken ab.'); } }]); }; } },
      { id: 'stillstand', art: 'eskal', geld: 1100, w: 'Schwerer Infarkt mit Herzstillstand.', vz: 'Die Schnappatmung. Sie klingt wie Schnarchen.', a: [['Er schnarcht so komisch.', 'r'], ['Die Lippen sind blau.', 'r'], ['Eben gerade umgekippt.', 'r'], ['Ja, mit dem Herzen.', 'r'], ['Er schläft jetzt, glaube ich.', 'f']],
        start(s) { const P = krank(s, 40 - 16 * s.e.verzug, .6); P.zustand = 'liegt'; s.nach(5, () => { P.koerper.stillstand = true; if (!P.weg_) s.sag('Die Frau ruft: Er atmet nicht mehr!'); }); s.brauche('nef', 'Notarzt nachfordern, Verdacht auf Herzstillstand.'); } },
    ],
  },

  tonne: {
    n: 'Mülltonnenbrand', ort: 'haus', geld: 250, zeichen: 'F',
    anfang: ['Hier brennt eine Mülltonne! Direkt am Haus!', 'Feuer! Also, die Tonnen brennen. Vor der Nummer, wo ich wohne.'],
    fragen: ['Wie weit ist das Feuer vom Haus weg?', 'Ist jemand im Haus?', 'Haben Sie jemanden gesehen?', 'Welche Farbe hat der Rauch?', 'Können Sie sich in Sicherheit bringen?'],
    stich: [{ l: 'Kleinbrand', k: { hlf: 1 } }, { l: 'Feuer am Gebäude', k: { hlf: 2, rtw: 1 } }, { l: 'Hausbrand mit Vermissten', k: { hlf: 2, rtw: 2, nef: 1, fustw: 1 } }],
    verl: [
      { id: 'normal', art: 'normal', w: 'Heiße Asche in der Tonne.', vz: null, a: [['Bestimmt drei Meter.', 'r'], ['Die sind alle draußen und gucken.', 'r'], ['Nur den Nachbarn, der grillt gern.', 'r'], ['Grau.', 'r'], ['Ja, ich stehe auf der anderen Seite.', 'r']], start(s) { tonnen(s, 'still'); } },
      { id: 'zuendler', art: 'klein', w: 'Zwei Jugendliche hatten gezündelt.', vz: 'Kichern in der Nähe.', a: [['Ein Stück weg.', 'u'], ['Glaube nicht.', 'u'], ['Da kichern welche hinterm Baum.', 'r'], ['Schwarz, das stinkt.', 'r'], ['Ja, ja.', 'r']],
        start(s) { tonnen(s, 'still'); s.haelt = true; const g = s.p('garten'), J = s.zivil('Jugendlicher', [g.x, g.y + 3], { klein: true }), L = s.zivil('Jugendliche', [g.x + .9, g.y + 3.6], { klein: true }); let da = false; J.beiSicht = () => s.sag('Da verstecken sich zwei Jugendliche.', s.sprecher());
          s.aufgabe({ l: 'Jugendliche ansprechen', kurz: 'Ansprechen', rolle: ['fw', 'pol'], ziel: { get x() { return J.x; }, get y() { return J.y; } }, dauer: 3, prio: 7, wenn: () => !s.brennt, tun: () => s.frage('Die zwei geben zu, dass sie es waren. Was jetzt?', [{ l: 'Ernstes Gespräch und die Eltern anrufen', fn: () => { s.note(.05, 'Zündler zur Einsicht gebracht'); s.schluss('Eltern holen sie ab. Die haben ihre Lektion gelernt.'); } }, { l: 'Polizei dazuholen', fn: () => { s.brauche('fustw', 'Streife bitte, zwei jugendliche Zündler.'); const w = () => s.hat('pol') ? s.nach(4, () => s.schluss('Personalien aufgenommen, Übergabe an die Polizei.')) : s.nach(2, w); w(); } }, { l: 'Laufen lassen', fn: () => { s.note(-.15, 'Zündler laufen gelassen'); s.schluss('Feuer aus, Einsatz beendet.'); } }]) }); } },
      { id: 'haus', art: 'eskal', geld: 1800, w: 'Das Feuer griff auf das Haus über. Im Schlafzimmer lag jemand.', vz: 'Geschmolzener Fensterrahmen und Licht im Schlafzimmer.', a: [['Na, direkt dran. Der Fensterrahmen schmilzt schon.', 'r'], ['Nein, die sind im Urlaub. Obwohl, oben war gestern Licht.', 'f'], ['Nein, niemanden.', 'r'], ['Schwarz und ganz dick.', 'r'], ['Ich wollte noch klingeln.', 'r']], start(s) { tonnen(s, 'haus'); } },
    ],
  },

  einbruch: {
    n: 'Einbruchmeldung', ort: 'haus', geld: 250, zeichen: 'E',
    anfang: ['Da schleicht jemand ums Nachbarhaus. Die sind gar nicht da!', 'Ich glaube, gegenüber wird eingebrochen. Ich habe Glas gehört.'],
    fragen: ['Was sehen Sie gerade?', 'Wie viele Personen?', 'Sind die Bewohner zu Hause?', 'Haben Sie etwas gehört?', 'Trägt die Person etwas bei sich?'],
    stich: [{ l: 'Verdächtige Person', k: { fustw: 1 } }, { l: 'Einbruch läuft', k: { fustw: 2 } }, { l: 'Bewaffneter Täter', k: { fustw: 2, sek: 1, rtw: 1 } }],
    verl: [
      { id: 'schluessel', art: 'normal', w: 'Der Bewohner hatte seinen Schlüssel vergessen.', vz: 'Er versuchte es nur an der eigenen Tür.', a: [['Der rüttelt an der Hintertür.', 'r'], ['Einer.', 'r'], ['Das Auto ist weg. Also nein.', 'f'], ['Er flucht leise.', 'r'], ['Eine Einkaufstüte.', 'r']],
        start(s) { const h = s.p('hinten'), B = s.zivil('Herr ' + kopf(), [h.x, h.y + 1]); s.aufgabe({ l: B.name + ' ansprechen', kurz: 'Ansprechen', ziel: B, dauer: 3, prio: 7, tun: p => { s.sag('Er sagt, er wohnt hier und hat den Schlüssel vergessen.', p.einheit.name); s.aufgabe({ l: 'Ausweis prüfen', kurz: 'Ausweis prüfen', ziel: B, dauer: 3, prio: 7, tun: () => s.schluss('Adresse stimmt. Der Schlüsseldienst ist bestellt.') }); } }); s.aufgabe({ l: 'Rückseite kontrollieren', kurz: 'Rückseite kontrollieren', ziel: h, dauer: 1.5, prio: 5 }); } },
      { id: 'weg', art: 'klein', w: 'Der Einbrecher war schon weg.', vz: 'Die Meldung kam spät.', a: [['Jetzt nichts mehr. Die Tür hinten steht offen.', 'r'], ['Zwei oder drei. Oder einer.', 'u'], ['Im Urlaub, seit Montag.', 'r'], ['Glas, vor einer halben Stunde.', 'r'], ['Einen Rucksack.', 'r']],
        start(s) { const t = s.tuer('hinten'); t.zu = t.ab = false; s.suche = true; s.aufgabe({ l: 'Aufbruchspuren sichern', kurz: 'Spuren sichern', ziel: s.p('hinten'), dauer: 5, prio: 6, tun: () => { s.flags.spur = 1; s.sag('Gute Abdrücke am Rahmen.', s.sprecher()); } }); s.nach(3, () => s.sag('Hintertür steht offen. Wir gehen durch alle Räume.', s.sprecher())); s.pruefen = () => { if (s.flags.spur && s.m.raeume.every(r => r.klar)) { s.note(.03, 'Alle Räume geprüft'); s.schluss('Haus ist leer. Spuren gesichert.'); } }; } },
      { id: 'taeter', art: 'eskal', geld: 1100, w: 'Der Einbrecher war noch im Haus.', vz: 'Die Taschenlampe im Fenster.', a: [['Eine Taschenlampe. Im Kinderzimmer.', 'r'], ['Einer, glaube ich.', 'r'], ['Nein, verreist.', 'r'], ['Schubladen.', 'r'], ['Der hat nur Handschuhe an.', 'u']],
        start(s) { const t = s.tuer('hinten'); t.zu = t.ab = false; const T = s.zivil('Der Einbrecher', 'kind', { bekannt: false }); s.taeter(T, { flieht: s.p('garten'), stress: 45 }); T.flieht.y -= 6; s.suche = true; s.nach(3, () => s.sag('Hintertür ist aufgehebelt. Drinnen bewegt sich ein Lichtkegel.', s.sprecher())); T.beiSicht = () => s.sag('Person im Haus!', s.sprecher()); T.beiGefasst = () => { s.note(.15, 'Einbrecher gefasst'); s.nach(2, () => s.schluss('Einbrecher festgenommen, Beute sichergestellt.')); }; T.beiFlucht = () => { s.note(-.3, 'Einbrecher entkommen'); s.schluss('Er ist über den Garten entkommen.'); }; } },
      { id: 'geisel', art: 'eskal', geld: 2600, w: 'Bewaffneter Einbrecher, der einen Bewohner als Geisel nahm.', vz: 'Das Auto in der Einfahrt. Es war also jemand zu Hause.', a: [['Nichts mehr. Es ist ganz still.', 'r'], ['Einer ist rein, aber ich sehe zwei Schatten.', 'r'], ['Nein, die arbeiten. Komisch, das Auto steht da.', 'f'], ['Eben hat jemand laut "Nein" gerufen.', 'r'], ['Etwas Dunkles in der Hand. Handy bestimmt.', 'f']],
        start(s) {
          const w = s.p('wohn'), T = s.zivil('Der Geiselnehmer', [w.x, w.y - 1.2], { stress: 66 }), G = s.zivil('Herr ' + kopf(), [w.x + (s.m.punkte.wohn[0] < 23 ? -1 : 1) * 1.1, w.y - 1.2]); const t = s.tuer('hinten'); t.zu = t.ab = false;
          s.taeter(T, { waffe: 'pistole', stress: 64, geisel: G }); s.flags.kontakt = 0;
          s.nach(4, () => { s.sag('Durchs Fenster sehen wir einen Mann mit Pistole und eine Geisel im Wohnzimmer!', s.sprecher()); T.bekannt = G.bekannt = true; T.lx = T.x; T.ly = T.y; G.lx = G.x; G.ly = G.y; T.markT = G.markT = s.t;
            s.frage('Geisellage. Wie vorgehen?', [{ l: 'Abstand halten und SEK rufen', fn: () => { Spiel.anfrage(s.e, 'sek', 'Geiselnahme bestätigt, SEK wird gebraucht.'); s.brauche('rtw', 'Rettungswagen in Bereitstellung, bitte.'); s.note(.05, 'Besonnen reagiert'); const f0 = s.t, q = () => { if (s.hat('sek') || s.t > f0 + 140) { s.flags.los = 1; s.suche = true; } else s.nach(2, q); }; q(); } }, { l: 'Verhandeln, Zeit gewinnen', fn: () => { let n = 0; const q = () => { if (T.gesichert || T.aufgegeben || s.fertig) return; n++; T.stress = Math.max(20, T.stress - 9); s.sag(wahl(['Er redet mit uns.', 'Er will ein Auto. Wir halten ihn hin.', 'Er wird ruhiger.']), s.sprecher()); if (n > 3 && chance(.4)) { T.aufgegeben = true; s.note(.15, 'Aufgabe durch Verhandlung'); s.sag('Er legt die Waffe weg!', s.sprecher()); s.flags.los = 1; s.suche = true; } else if (n < 9) s.nach(7, q); else { s.flags.los = 1; s.suche = true; Spiel.anfrage(s.e, 'sek', 'Verhandlung kommt nicht weiter, SEK bitte.'); } }; s.nach(3, q); } }, { l: 'Sofort selbst zugreifen', fn: () => { s.note(-.1, 'Zugriff ohne Spezialkräfte'); hausSuche(s); s.flags.los = 1; } }]); });
          s.aufgaben.filter(a => a.ziel === T && a.kurz !== 'Festnehmen').forEach(a => { const v = a.wenn, pr = a.prio; a.prio = pr; a.wenn = q => v(q) && (s.flags.los || a.rolle.includes('sek') && s.hat('sek')); });
          T.beiGefasst = () => { G.frei = 1; s.nach(2, () => s.sag('Geisel ist frei!', s.sprecher())); };
          s.aufgabe({ l: G.name + ' in Sicherheit bringen', kurz: 'In Sicherheit bringen', rolle: ['pol', 'sek', 'rd'], ziel: G, dauer: 3, prio: 8, wenn: () => T.gesichert, tun: () => { s.flags.g = 1; G.weg_ = true; } });
          s.pruefen = () => { if (s.flags.g && (!T.koerper || T.weg_ || T.koerper.hp <= 0)) { s.note(.15, 'Geisel unverletzt befreit'); s.schluss('Geisel frei, Täter gesichert.'); } };
        } },
    ],
  },

  laden: {
    n: 'Ladendiebstahl', ort: 'laden', geld: 150, zeichen: 'D',
    anfang: ['Wir haben hier einen Ladendieb, der Detektiv hält ihn fest.', 'Kommen Sie bitte in unseren Laden, da hat einer geklaut.'],
    fragen: ['Ist die Person noch da?', 'Ist sie aggressiv?', 'Wie alt ist sie ungefähr?', 'Was wurde gestohlen?', 'Sind Kunden im Laden?'],
    stich: [{ l: 'Ladendieb gestellt', k: { fustw: 1 } }, { l: 'Räuberischer Diebstahl', k: { fustw: 2 } }, { l: 'Bewaffneter Täter', k: { fustw: 2, sek: 1, rtw: 1 } }],
    verl: [
      { id: 'normal', art: 'normal', w: 'Ein Dieb mit zwei Flaschen Parfüm.', vz: null, a: [['Ja, sitzt im Büro.', 'r'], ['Der ist ganz kleinlaut.', 'r'], ['Mitte vierzig.', 'r'], ['Parfüm.', 'r'], ['Zwei, drei.', 'r']],
        start(s) { dieb(s, 'Der Ladendieb', p => { s.schluss('Anzeige aufgenommen, Hausverbot erteilt.'); }); } },
      { id: 'kind', art: 'klein', w: 'Der Dieb war elf Jahre alt.', vz: 'Das Zögern bei der Altersfrage.', a: [['Ja, die weint.', 'r'], ['Nein, um Gottes willen.', 'r'], ['Äh, jung. Sehr jung.', 'r'], ['Süßigkeiten und ein Kuscheltier.', 'r'], ['Ja, normal viel.', 'r']],
        start(s) { dieb(s, 'Das Mädchen', () => s.frage('Das Mädchen ist elf und weint. Was tun?', [{ l: 'Eltern anrufen, ruhig reden', fn: () => { s.note(.06, 'Einfühlsam gelöst'); s.schluss('Die Mutter holt sie ab. Alles geklärt.'); } }, { l: 'Volles Programm mit Anzeige', fn: () => { s.note(-.15, 'Überzogen gegenüber einem Kind'); s.schluss('Anzeige geschrieben. Mit elf ist sie aber nicht strafmündig.'); } }, { l: 'Jugendamt informieren', fn: () => { s.schluss('Jugendamt ist informiert, die Eltern auch.'); } }]), true); } },
      { id: 'messer', art: 'eskal', geld: 1300, w: 'Der Dieb hatte ein Messer und verschanzte sich im Lager.', vz: 'Der Detektiv meldete sich nicht mehr.', a: [['Hinten im Lager. Der Detektiv ist bei ihm. Antwortet nur gerade nicht.', 'r'], ['Nein, nein. Etwas laut.', 'f'], ['Zwanzig vielleicht.', 'u'], ['Messer aus der Vitrine. Ein Set.', 'r'], ['Die habe ich rausgeschickt.', 'r']],
        start(s) {
          const l = s.p('lager'), T = s.zivil('Der Dieb', [l.x, l.y - .5], { stress: 60 }), D = s.zivil('Der Detektiv', [l.x, l.y + 1.6]); s.taeter(T, { waffe: 'messer', stress: 56 }); s.patient(D, 72 - 12 * s.e.verzug, .16);
          const M = s.zivil('Die Filialleiterin', 'kasse'); M.bekannt = true; s.aufgabe({ l: 'Filialleiterin befragen', kurz: 'Befragen', ziel: M, dauer: 3, prio: 9, tun: p => { s.sag('Sie sagt: Er ist im Lager und hat sich ein Messer genommen!', p.einheit.name); s.frage('Täter mit Messer im Lager, der Detektiv ist bei ihm. Wie vorgehen?', [{ l: 'Zugriff mit den Kräften vor Ort', fn: () => { s.suche = true; } }, { l: 'Auf zweite Streife warten', fn: () => { if (s.team('pol').length < 4) Spiel.anfrage(s.e, 'fustw', 'Zweite Streife zum Laden.'); const f0 = s.t, w = () => { if (s.team('pol').length + s.team('sek').length >= 4 || s.t > f0 + 60) s.suche = true; else s.nach(2, w); }; w(); } }, { l: 'SEK rufen', fn: () => { Spiel.anfrage(s.e, 'sek', 'Täter mit Messer verschanzt, SEK bitte.'); const f0 = s.t, w = () => { if (s.hat('sek') || s.t > f0 + 90) s.suche = true; else s.nach(2, w); }; w(); } }], { vorsicht: 1 }); } });
          D.beiSicht = () => s.brauche('rtw', 'Der Detektiv ist verletzt. Rettungswagen bitte.'); T.beiSicht = () => s.sag('Sichtkontakt, er hat das Messer in der Hand.', s.sprecher());
          s.pruefen = () => { if (T.gesichert && (D.weg_ || D.koerper.hp <= 0) && (!T.koerper || T.weg_ || T.koerper.hp <= 0)) { if (D.weg_) s.note(.12, 'Detektiv gerettet'); s.schluss('Täter festgenommen, Detektiv versorgt.'); } };
        } },
    ],
  },
};

// ---------- Gemeinsame Drehbuchteile ----------
function haftFrage(s, A, text) {
  const fest = () => { s.note(.1, 'Gesuchter festgenommen'); A.zustand = 'gefesselt'; s.nach(2, () => s.schluss('Haftbefehl vollstreckt, Unfall aufgenommen.')); };
  const flucht = () => { s.note(-.2, 'Gesuchter entkommen'); A.weg_ = true; s.schluss('Er ist uns entwischt. Fahndung läuft.'); };
  s.frage(`${A.name} ${text} Er wirkt nervös.`, [
    { l: 'Sofort festnehmen', fn: () => { s.sag('Zugriff!', s.sprecher()); s.nach(2, () => (chance(.4 + s.team('pol').length * .13) ? fest() : flucht())); } },
    { l: 'Hinhalten, zweite Streife schicken', fn: () => { if (s.team('pol').length >= 4) { fest(); return; } Spiel.anfrage(s.e, 'fustw', 'Zweite Streife bitte, unauffällig.'); const f0 = s.t, w = () => { if (s.team('pol').length >= 4) fest(); else if (s.t > f0 + 70) (chance(.45) ? fest : flucht)(); else s.nach(2, w); }; w(); } },
    { l: 'Entscheidet ihr', fn: () => s.nach(3, () => (chance(.68) ? fest() : flucht())) },
  ], { vorsicht: 2 });
}
function feier(s, jung, text) {
  const G = s.zivil((jung ? 'Jugendlicher ' : 'Herr ') + kopf(), 'flur', { klein: false }); const w = s.p('wohn'); for (let i = 0; i < 3; i++) s.zivil('Gast', [w.x - 1.5 + i * 1.3, w.y - 1 + (i % 2) * 1.4], { bekannt: false });
  s.m.tueren.forEach(t => { if (!t.ab) t.zu = false; }); s.zeichen.push({ art: 'musik', x: w.x, y: w.y, t: 1e9 }); klingeln(s, ['pol'], G); if (text) s.beiOffen = () => s.sag(text, s.sprecher());
  const offen = () => !s.tuer('haustuer').zu;
  s.aufgabe({ l: G.name + ' ansprechen', kurz: 'Um Ruhe bitten', ziel: G, dauer: 4, prio: 7, wenn: offen, tun: p => {
    s.zeichen = s.zeichen.filter(z => z.art !== 'musik'); if (!jung) { s.sag('Er entschuldigt sich und macht leiser.', p.einheit.name); s.nach(2, () => s.schluss('Ruhe ist wieder hergestellt.')); return; }
    s.sag('Die sind alle minderjährig, und es gibt harten Alkohol.', p.einheit.name);
    s.frage('Betrunkene Jugendliche ohne Eltern. Was tun?', [{ l: 'Feier beenden, Eltern anrufen', fn: () => s.nach(4, () => { s.note(.06, 'Jugendliche sicher nach Hause gebracht'); s.schluss('Alle werden abgeholt.'); }) }, { l: 'Nur Musik leiser, dann abrücken', fn: () => { s.note(-.25, 'Jugendschutz ignoriert'); s.schluss('Es ist jetzt leiser.'); } }, { l: 'Rettungswagen zur Kontrolle', fn: () => { s.brauche('rtw', 'RTW bitte, ein Mädchen ist kaum ansprechbar.'); const q = () => s.hat('rd') ? s.nach(6, () => { s.note(.1, 'Alkoholvergiftung erkannt'); s.schluss('Alle versorgt, die Eltern sind da.'); }) : s.nach(2, q); q(); } }]);
  } });
}
function krank(s, hp, rate) {
  const P = s.zivil('Herr ' + kopf(), 'wohn', { haar: '#c4b8a5' }), F = s.zivil('Frau ' + kopf(), 'flur'); s.m.tueren.forEach(t => { if (!t.ab) t.zu = false; });
  s.patient(P, hp - 10 * s.e.verzug, rate, { liegt: false }); P.zustand = 'sitzt'; klingeln(s, ['rd', 'na', 'fw', 'pol'], F, .5); s.beiOffen = () => { P.bekannt = true; s.gehe(F, P.x + 1, P.y - 1.5); };
  P.beiTransport = () => { s.note(P.koerper.hp > 45 ? .1 : 0, 'Patient lebend übergeben'); s.schluss(''); }; P.beiTod = () => s.schluss('Wir konnten nichts mehr tun.'); return P;
}
function tonnen(s, art) {
  const t = s.p('tonnen'); for (let i = 0; i < 3; i++) s.m.deko.push({ art: 'tonne', x: t.x - 1.6 + i * 1.1, y: t.y - .6, w: .9, h: .9 }); s.brand(t.x, t.y, 3); s.feuer.forEach((f, i) => { if (f) s.feuer[i] = .7; });
  const z = s.zivil('Der Nachbar', 'sammel'); z.bekannt = true;
  s.aufgabe({ l: 'Angriffsleitung aufbauen', kurz: 'Schlauch aufbauen', rolle: ['fw'], ziel: { get x() { const w = s.wagen.find(w => w.einheit.art === 'hlf'); return w ? w.zx : 23; }, y: 22.4 }, r: 2, dauer: 5, prio: 10, schnell: () => Spiel.kann('schlauch') ? .5 : 1, tun: p => { s.flags.schlauch = 1; s.sag('Wasser marsch!', p.einheit.name); } });
  s.beiAus = () => { if (s.flags.aus) return; s.nach(2, () => { if (s.brennt) return; s.flags.aus = 1; s.sag('Feuer aus.', s.sprecher()); }); };
  if (art === 'still') { s.pruefen = () => { if (s.flags.aus && !s.haelt) s.schluss('Tonnen gelöscht, Umgebung kontrolliert.'); }; return; }
  // Übergreifen auf das Haus
  const P = s.zivil('Frau ' + kopf(), 'schlaf', { haar: '#c4b8a5' }); s.patient(P, 80, .05); s.haelt = true; s.sicher = true;
  const k = s.p('kueche'); const ueber = () => { if (s.flags.aus && s.t < 20) { s.sag('Fassade ist heiß geworden, aber dicht.', s.sprecher()); return; } s.flags.aus = 0; s.brand(k.x, k.y + 2, 4); s.tuer('kueche').zu = false; s.sag('Das Feuer ist in der Küche! Es greift auf das Haus über!', s.sprecher()); s.nach(4, () => { s.sag('Der Nachbar sagt: Da müsste noch jemand im Schlafzimmer sein!', s.sprecher()); P.bekannt = true; P.lx = P.x; P.ly = P.y; P.markT = s.t; s.flags.vermisst = 1; s.brauche('rtw', 'Menschenrettung läuft, Rettungswagen bitte.'); if (s.team('fw').length < 8) Spiel.anfrage(s.e, 'hlf', 'Zweites Löschfahrzeug zur Verstärkung.'); }); };
  s.nach(9, ueber);
  const h = s.aufgaben.find(a => a.tuer && a.tuer.id === 'haustuer' && a.kurz === 'Eintreten'); const w0 = h.wenn; h.prio = 9; h.wenn = q => w0(q) && s.flags.vermisst;
  s.aufgabe({ l: P.name + ' aus dem Haus retten', kurz: 'Heraustragen', rolle: ['fw'], ziel: P, dauer: 2, prio: 9, wenn: () => s.flags.vermisst && !s.tuer('haustuer').zu && !P.traeger && !P.draussen, tun: p => { P.traeger = p; p.traegt = P; p.auftrag = null; const m = s.sammel; s.gehe(p, m.x, m.y); s.sag('Person gefunden, wir bringen sie raus.', p.einheit.name); } });
  const altP = s.aufgaben.filter(a => a.ziel === P && a.kurz !== 'Heraustragen'); altP.forEach(a => { const w = a.wenn; a.wenn = q => P.draussen && w(q); });
  P.beiTransport = () => { s.flags.gerettet = 1; s.note(.2, 'Person aus dem Feuer gerettet'); }; P.beiTod = () => { s.flags.gerettet = 1; };
  s.pruefen = () => {
    const p = P.traeger; if (p) { P.x = p.x + .3; P.y = p.y + .3; if (p.verletzt) { P.traeger = null; p.traegt = null; } else if (!p.weg.length || abst(p, s.sammel) < 1.5) { if (abst(p, s.sammel) < 2.5) { P.traeger = null; p.traegt = null; P.draussen = true; s.sag('Person ist draußen.', p.einheit.name); } else s.gehe(p, s.sammel.x, s.sammel.y); } }
    if (s.flags.aus && !s.brennt && s.flags.gerettet) { if ((s.brandMax || 0) > 70) s.note(-.15, 'Haus stark beschädigt'); s.schluss('Feuer aus, Nachlöscharbeiten erledigt.'); }
    if (s.flags.aus && !s.brennt && !s.flags.vermisst && s.t > 25) { s.flags.vermisst = 1; s.sag('Wir kontrollieren noch das Haus, da könnte jemand drin sein.', s.sprecher()); P.bekannt = true; s.brauche('rtw', 'Rettungswagen vorsorglich, bitte.'); }
  };
}
function dieb(s, name, ende, klein) {
  const T = s.zivil(name, 'buero', { klein: !!klein }), D = s.zivil('Der Detektiv', [s.p('buero').x + 1, s.p('buero').y + 1.4]), M = s.zivil('Die Filialleiterin', 'kasse'); M.bekannt = true; T.zustand = 'steht'; s.tuer('buero').zu = false;
  for (let i = 0; i < 2; i++) s.zivil('Kundin', [s.m.punkte.kasse[0] + (i ? 3.5 : -4.5), 16], {});
  s.aufgabe({ l: 'Filialleiterin befragen', kurz: 'Befragen', ziel: M, dauer: 3, prio: 8, tun: p => { s.sag('Sie führt uns ins Büro.', p.einheit.name); T.bekannt = D.bekannt = true; s.flags.m = 1; } });
  s.aufgabe({ l: 'Detektiv befragen', kurz: 'Befragen', ziel: D, dauer: 3, prio: 7, wenn: () => s.flags.m, tun: () => { s.flags.d = 1; } });
  s.aufgabe({ l: 'Personalien aufnehmen', kurz: 'Personalien aufnehmen', ziel: T, dauer: 4, prio: 6, wenn: () => s.flags.m, tun: () => { s.flags.p = 1; } });
  s.pruefen = () => { if (s.flags.d && s.flags.p && !s.flags.z) { s.flags.z = 1; ende(); } };
}
