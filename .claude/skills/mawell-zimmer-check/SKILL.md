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
- Browser: Claude in Chrome (mcp__claude-device__chrome_*), im aktuellen Tab arbeiten.
- Bei neuer oder unklarer Seitenstruktur nicht raten, sondern den Nutzer fragen.

## Schritt 2: Kombinationen bestimmen
Für jedes Anreisedatum A im Zeitraum mit A + 2 Tage <= Bis-Datum ist die Kombination (A, A+2). Beispiel Zeitraum 3.–10.1.: 3-5, 4-6, 5-7, 6-8, 7-9, 8-10. Das Hotel ist montags geschlossen (Anreise am Montag nicht möglich).

## Schritt 3: Prüfung im Buchungssystem (Vioma)
1. Öffnen: https://www.mawell-resort.de/de/service/online-buchen/vsc.php?step=roomtypes&c%5Bid_hotel%5D=3655
2. Im Kalender (links, scrollbar; mit dem Mausrad im Kalender nach unten zum gewünschten Monat scrollen, etwa 3 Ticks für den nächsten Monat) zeigen buchbare Anreisetage grüne Felder mit Preis pro Nacht. Tage ohne Farbe sind nicht buchbar; beim Anklicken erscheint der Tooltip „Nicht buchbar“ (Tooltip per Zoom auf den Kalender bestätigen). Alle Anreisetage des Zeitraums so einstufen. Koordinaten nie fest verdrahten, sondern jeweils per Screenshot bestimmen.
3. Sind alle Anreisetage nicht buchbar: Zimmerprüfung entfällt, direkt zu Schritt 4 (Ausgabe) und den nächsten buchbaren Anreisetag nach dem Zeitraum (grün markiert, mit Preis pro Nacht aus dem Kalender) als Hinweis nennen.
4. Für jeden buchbaren Anreisetag A: A anklicken, dann Abreisetag A+2 anklicken. Ist A+2 nicht wählbar: „nicht buchbar“. Nach dem Klick auf den Abreisetag lädt die Zimmerauswahl automatisch (ca. 2 Sekunden warten). Für die nächste Kombination die Seite über die URL neu laden.
5. Auf der Zimmerseite mit chrome_get_page_text lesen. „Anzahl Erwachsene“ muss „2 Personen“ sein (sonst auswählen). Unter „Wählen Sie Ihre Zimmerkategorie“ stehen die Kategorien mit Gesamtpreis (bisher SPA-Suite, Junior-Suite, Lodge-Suite, Zimmer Hohenlohe, Barrierefreies Zimmer). Die günstigste Kategorie allgemein nehmen, bei Gleichstand beide nennen. Zu dieser Kategorie Angebot, Verpflegung und Gesamtpreis für die 2 Nächte notieren; bei mehreren Angeboten das günstigste mit Frühstück und Wellness. Stornofrist notieren.

## Schritt 4: Ausgabe (Deutsch)
Tabelle aller geprüften Kombinationen: Anreise | Abreise | günstigste Kategorie | Angebot/Verpflegung | Gesamtpreis (2 Erwachsene, 2 Nächte) | Preis pro Nacht | Stornofrist, oder „nicht buchbar“ (Montag: „Ruhetag“). Darunter eine Zeile mit dem günstigsten Treffer, oder „Im Zeitraum TT.MM.JJJJ bis TT.MM.JJJJ aktuell nichts buchbar“, dazu falls vorhanden der nächste buchbare Anreisetag. Datum und Uhrzeit der Prüfung nennen und vermerken, dass nichts gebucht wurde.

## Referenzwerte (Stand Dezember 2026)
- 3. bis 8.1.2027 als Anreisetage: alle „Nicht buchbar“ (4.1. Ruhetag). Nächster buchbarer Anreisetag: 13.1.2027 (ab 420 € pro Nacht).
- Testlauf 13.–15.1.2027: Zimmer Hohenlohe und Barrierefreies Zimmer je 840 €, Angebot „Vital Auszeit“, 3/4-Pension, kostenlos stornierbar bis 29.12.2026.