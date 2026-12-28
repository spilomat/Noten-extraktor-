# Einsatzlage Essen (Arbeitstitel)

Leitstellen-Spiel auf der echten Karte von Essen mit zwei Ebenen und zwei Uhren. Du nimmst Notrufe an, schickst Polizei, Feuerwehr und Rettungsdienst los, zoomst in jeden Einsatz hinein und führst die Kräfte selbst oder lässt sie selbst entscheiden. Jeder normale Einsatz kann kippen.

Stand: **erster spielbarer Prototyp**.

## Starten

`spiel/index.html` doppelklicken. Keine Installation, kein Internet nötig.

## Steuerung

| | Stadt | Einsatz |
|---|---|---|
| Linke Maustaste | Einsatz oder Einheit wählen, Karte ziehen | Kraft wählen, dann Schritt für Schritt Boden, Tür oder Person anklicken |
| Rechte Maustaste | | Letzten Schritt zurücknehmen, gezogen verschiebt sie das Bild |
| Tab | | Nächste Kraft ohne Auftrag |
| Mausrad | Zoomen, ganz nah am Einsatz geht es hinein | Zoomen, ganz raus führt zurück zur Stadt |
| Leertaste | Pause | Runde ausführen, während der Runde anhalten |
| 1 und 2 | Tempo | Tempo |
| A | | Alle Kräfte wählen |
| Pfeiltasten | | Ausschnitt verschieben |
| Esc | | Auswahl aufheben, dann zurück zur Stadt |

Am Einsatzort wird in Runden gespielt: Die Zeit steht, du planst jede Kraft einzeln, dann laufen alle Pläne gleichzeitig. Der Boden ist in Felder von 1 x 1 m geteilt, auf jedem Feld steht höchstens eine Kraft. Blau markiert ist, wie weit die gewählte Kraft in dieser Runde kommt. Oben lässt sich auf Echtzeit umschalten.

Die Bereitschaftspolizei führst du als ganze Gruppe: Ein Klick wählt alle sechs, ein Klick auf den Boden stellt sie als Kette auf. R dreht die Kette, ein zweiter Klick auf dieselbe Person wählt sie einzeln.

## Aufbau

* `spiel/` das Spiel, reines JavaScript ohne Bibliotheken
* `spiel/js/demo.js` die große Lage Demonstration mit Menschenmenge und Stimmung
* `spiel/daten/essen.js` Straßen, Stadtteile, Wasser und Wald
* `werkzeug/karte_bauen.py` erzeugt die Kartendaten neu
* [Spielaufbau](docs/SPIELAUFBAU.md) das ganze Konzept mit Bauplan

## Kartendaten

© OpenStreetMap-Mitwirkende, verfügbar unter der [Open Database License](https://www.openstreetmap.org/copyright). Personen, Firmen und Ereignisse im Spiel sind erfunden.
