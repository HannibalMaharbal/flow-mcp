---
name: flow-abnahme
description: Beauftragt Antigravity mit einem budgetierten lokalen Flow-Bewegungstest und organisiert die unabhängige Abnahme über Codex.
disable-model-invocation: true
argument-hint: "[Budget in Credits] [QA-Projekt-ID] [Testmotiv]"
---

# Flow-Abnahme

Hannibals Auftrag lautet: $ARGUMENTS

Arbeite in einer lokalen Claude-Code-Sitzung auf dem Mac mit Flow Studio. Lies `README.md` (Lokale n8n-Anbindung), `AI_HANDOFF.md` und den lokalen Skill `~/.codex/skills/video-produktion/SKILL.md`. Prüfe mit `ai-limit` die Rollen. Claude koordiniert, Antigravity/Gemini führt die Medienproduktion über Flow-MCP aus und Codex prüft das Resultat unabhängig und read-only. Verwende die bestehende Agenten- und Tool-Konfiguration.

1. Lies Auftrag, Freigabegrenze und lokale Ablage. Ein Budget muss vom Nutzer ausdrücklich stammen. Bei fehlender Freigabe bleibe beim lokalen Preflight. Halte Ausgangsguthaben, Zielprojekt, Auflösung, Modell, Anzahl der Varianten und Preis je Clip fest. Nutze neutrale, freigegebene Medien für einen technischen Test.
2. Prüfe Flow Studio und Anmeldung. Verwende die ID des vorgesehenen bestehenden QA-Projekts aus dem Auftrag. Für den bisherigen Bewegungstest steht die bestätigte Projekt-ID in `~/Hannibal/02_AI/Projekte/video-toolkit/projects/licbarska-zahnzusatz-60s/03_Export/Flow-Studio-Abnahme-20261128/AI_HANDOFF.md`. Von der Flow-Startseite öffnet Studio es automatisch. Bei unbekannter ID identifiziere das QA-Projekt vor dem Start. Erzeuge als Standard vier zusammenhängende 4-Sekunden-Clips in 360p mit je einer Variante und einem einheitlichen verfügbaren Modell. Verwende ein geprüftes Ankerbild und für die Folgeclips jeweils das Endbild des vorherigen Clips. Passe den geplanten Umfang an das freigegebene Budget an, bevor du den Ablauf Antigravity übergibst.
3. Beauftrage Antigravity mit Obergrenze und Pfaden. Für den Studio-Aufruf verwende `automation.request_id`, `flow_project_id`, `credit_budget` und die Live-Obergrenze je Szene. Bewahre dieselbe Anfragen-ID und dieselben Job-IDs für die Statusüberwachung auf. Bei unklarem Ergebnis oder verschwundenen IDs prüfe den realen Flow-Zustand, bevor du weitere Arbeit beauftragst. Starte keinen zweiten Lauf auf Vermutung und erweitere das Budget nicht selbst.
4. Warte auf alle Aufträge. Setze den Schnitt aus den heruntergeladenen Dateien in Szenenreihenfolge zusammen. Lass Codex die sichtbaren Übergänge, den Videoexport und bei einem gesprochenen Master SRT, integrierte Lautheit und True Peak prüfen. Protokolliere den tatsächlich beobachteten Resolve-Import oder den konkreten Blocker.
5. Ergänze im Ablageordner `AI_HANDOFF.md` um Dateien, Job-IDs, Verbrauch, Messwerte, Reviewer und offene Schritte. Schließe erst ab, wenn der Durchlauf nachvollziehbar geprüft ist oder ein konkreter externer Blocker weitere Arbeit verhindert.

Für Hannibals Videos ausschließlich echte menschliche Sprecheraufnahmen verwenden. Keine TTS, Stimmklone, Avatarstimmen oder automatische Ersatzstimmen im Produktionsmix. Bei fehlender Aufnahme den Schnitt mit Musik und Effekten vorbereiten und die echte Aufnahme als offenen Eingang nennen. Synthetische Sprache aus generierten Clips stumm lassen.
