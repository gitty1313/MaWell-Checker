---
name: "mawell-zimmer-check"
description: "Fragt den Reisezeitraum ab und prüft im Buchungssystem des Mawell Resorts Langenburg alle 2-Nächte-Aufenthalte für 2 Erwachsene auf Verfügbarkeit und Preis, ohne zu buchen."
---

# Mawell Resort: Verfügbarkeits- und Preisprüfung (2 Nächte)

Stil: klassische, sachliche Sprache, professionell, ohne Gendersprache. Bei Unsicherheit immer eine Rückfrage stellen, nichts annehmen.

## Schritt 1: Reisezeitraum erfragen (immer zuerst)
Bevor irgendetwas geprüft wird, den Nutzer nach dem Reisezeitraum fragen:
- Frühestes Anreisedatum (von)
- Spätestes Abreisedatum (bis)
Format TT.MM.JJJJ. Am besten beide Daten in einer einzigen Frage (Klartext oder Textfeld) abfragen. Daten niemals raten und nicht aus früheren Läufen übernehmen. Fehlt ein Datum, ist eine Angabe unklar (z. B. nur ein Datum, nur Tag und Monat), liegt ein Datum in der Vergangenheit oder ist der Zeitraum kürzer als 2 Nächte: zurückfragen und erst nach einer eindeutigen Antwort weitermachen. Den Zeitraum vor dem Start kurz wiederholen (z. B. „3.1.2027 bis 10.1.2027“).

Feste Vorgaben (nicht erneut fragen): 2 Erwachsene, keine Kinder, immer genau 2 Nächte, günstigste Zimmerkategorie allgemein, günstigstes Angebot mit Frühstück und Wellness, keine Zusatzarrangements.

## Regeln (strikt)
- Nur lesen und Daten auswählen. Niemals persönliche Angaben eingeben, nichts absenden, keine Zusatzleistungen hinzufügen.
- Auf der Zimmerseite NICHT auf „Weiter“ oder „Weiteres Zimmer hinzufügen“ klicken.
- Cookie-Banner (falls sichtbar): nur „Nur essenzielle Cookies“ wählen.
- Bei neuer oder unklarer Seitenstruktur nicht raten, sondern den Nutzer fragen.

## Schritt 2: Prüfung mit dem Skript (Standard, auch in der Cloud)
Das Skript `scripts/check.js` in diesem Skill-Ordner steuert einen Browser ohne Bildschirm (Playwright/Chromium) und hält sich an alle Regeln oben. Aufruf aus dem Repository-Stammverzeichnis:

```
node .claude/skills/mawell-zimmer-check/scripts/check.js TT.MM.JJJJ TT.MM.JJJJ
```

Laufzeit etwa 30 Sekunden pro buchbarer Kombination; Befehls-Timeout großzügig wählen (10 Minuten). Das Ergebnis ist JSON auf stdout:
- `results[]`: je Kombination (Anreise A, Abreise A+2) `status` = `buchbar`, `nicht buchbar` oder `Ruhetag` (Anreise am Montag).
- Bei `buchbar`: `categories` (alle Kategorien mit Gesamtpreis) und `cheapest[]` mit der günstigsten Kategorie (bei Gleichstand mehrere), deren Angeboten (`offer`, `catering`, `price`, `perDayText`, `cancellation`) und den Stornobedingungen (`cancellationTerms`).
- `nextBookableArrival`: nur gefüllt, wenn im Zeitraum nichts buchbar ist (nächster buchbarer Anreisetag mit Preis pro Nacht ab).

Aus den Angeboten der günstigsten Kategorie das günstigste mit Frühstück und Wellness wählen. Fehlt bei allen Angeboten das Frühstück oder ist die Verpflegung unklar, dies in der Ausgabe vermerken.

Voraussetzungen in der Cloud: Die Umgebung muss `www.mawell-resort.de` und `cst-client-channel-472-mawe.viomassl.com` erreichen dürfen (in der Umgebung „MaWell-Checker“ freigeschaltet). Bricht das Skript mit einem Fehler ab oder meldet es unerwartete Werte: nicht raten, sondern den Nutzer informieren und fragen.

## Schritt 2 (Alternative): Prüfung über Claude in Chrome
Nur wenn das Skript nicht ausgeführt werden kann (z. B. lokal ohne Playwright) und Claude in Chrome verfügbar ist, im aktuellen Tab arbeiten:
1. Öffnen: https://www.mawell-resort.de/de/service/online-buchen/vsc.php?step=roomtypes&c%5Bid_hotel%5D=3655
2. Im Kalender (links, scrollbar) zeigen buchbare Anreisetage grüne Felder mit Preis pro Nacht; Tage ohne Farbe sind nicht buchbar. Koordinaten nie fest verdrahten, sondern jeweils per Screenshot bestimmen.
3. Für jeden buchbaren Anreisetag A: A anklicken, dann Abreisetag A+2. Ist A+2 nicht wählbar: „nicht buchbar“. Die Zimmerauswahl lädt danach automatisch. Für die nächste Kombination die Seite über die URL neu laden.
4. Auf der Zimmerseite den Text lesen. „Anzahl Erwachsene“ muss „2 Personen“ sein. Unter „Wählen Sie Ihre Zimmerkategorie“ die günstigste Kategorie nehmen (bei Gleichstand beide), Angebot, Verpflegung, Gesamtpreis und Stornofrist notieren.

## Schritt 3: Ausgabe (Deutsch)
Tabelle aller geprüften Kombinationen: Anreise | Abreise | günstigste Kategorie | Angebot/Verpflegung | Gesamtpreis (2 Erwachsene, 2 Nächte) | Preis pro Nacht | Stornofrist, oder „nicht buchbar“ (Montag: „Ruhetag“). Darunter eine Zeile mit dem günstigsten Treffer, oder „Im Zeitraum TT.MM.JJJJ bis TT.MM.JJJJ aktuell nichts buchbar“, dazu falls vorhanden der nächste buchbare Anreisetag. Datum und Uhrzeit der Prüfung (deutsche Zeit) nennen und vermerken, dass nichts gebucht wurde.

## Schritt 4: Benachrichtigung an das Handy (immer)
Ausdrücklicher Wunsch des Nutzers: Nach jeder Prüfung, auch als geplante Aufgabe, zum Schluss eine Push-Benachrichtigung an die Claude-App auf dem Handy senden.
- Werkzeug: `PushNotification` mit `status: "proactive"`. Ist es nicht direkt verfügbar, vorher per ToolSearch mit `select:PushNotification` laden.
- Nachricht: eine Zeile, unter 200 Zeichen, ohne Markdown, mit dem Ergebnis, z. B.
  - „Mawell-Check erledigt: 03.–10.01.2027 nichts buchbar, nächster Anreisetag 13.01.“
  - „Mawell-Check erledigt: buchbar 13.–15.01.2027 ab 840 €“
  - „Mawell-Check fehlgeschlagen: <kurzer Grund>“
- Immer senden: auch wenn nichts buchbar ist und auch bei einem Fehler. Jedes Ergebnis gilt als mitteilenswert.
- Wird die Nachricht nicht zugestellt (das Werkzeug meldet „nicht gesendet“), dies in der Ausgabe kurz vermerken.

## Referenzwerte (Stand Dezember 2026)
- 3. bis 8.1.2027 als Anreisetage: alle „Nicht buchbar“ (4.1. Ruhetag). Nächster buchbarer Anreisetag: 13.1.2027 (ab 420 € pro Nacht).
- Testlauf 13.–15.1.2027: Zimmer Hohenlohe und Barrierefreies Zimmer je 840 €, Angebot „Vital Auszeit“, 3/4-Pension, kostenlos stornierbar bis 29.12.2026.
