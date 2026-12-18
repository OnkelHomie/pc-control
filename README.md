# PC Control

Kostenloses Stream-Deck-Plugin für Windows. Fenster, virtuelle Desktops, wach halten, Laufwerk auswerfen, App-Updates und gespeicherte Fensteranordnungen.

Stream Deck 7.1 oder neuer, Windows 10 oder neuer, nur Tasten.

![Oben](bilder/oben.png) ![Deckkraft](bilder/deckkraft.png) ![Durch](bilder/durch.png) ![Neu](bilder/neu.png) ![Zu](bilder/zu.png) ![Andere](bilder/andere.png)

![Wach](bilder/wach.png) ![Schlaf](bilder/schlaf.png) ![Raus](bilder/raus.png) ![Update](bilder/update.png) ![Nochmal](bilder/nochmal.png) ![Bühne](bilder/buehne.png)

## Installieren

Im Release [v0.2.0](https://github.com/OnkelHomie/pc-control/releases/tag/v0.2.0) die Datei `com.benedictschlegel.pccontrol.streamDeckPlugin` laden und doppelklicken. Die Tasten liegen unter **PC Control**.

Wer aus dem Quellcode baut, legt `installieren.bat` und den Ordner `com.benedictschlegel.pccontrol.sdPlugin` nebeneinander und startet die bat.

## Tasten

- **Fenster** hält das vorderste Fenster oben, setzt die Deckkraft oder lässt Klicks durch.
- **Desktop** öffnet einen virtuellen Desktop, schließt diesen oder schließt die anderen.
- **Wach** hält PC und Bildschirm wach.
- **Auswerfen** wirft USB oder CD aus. Festplatten nicht.
- **Apps aktualisieren** startet nach einem zweiten Druck `winget upgrade --all`.
- **Bühne** merkt sich, welches Fenster wo liegt, und stellt das wieder her.
