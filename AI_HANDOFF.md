# AI Handoff

## HANNIBAL-FLOW-MCP-CLAUDE-20261022-01

- **Datum:** 2026-10-22, Europe/Berlin.
- **Owner/Freigabe:** Hannibal, direkter Auftrag zur vollständigen Vorbereitung für Claude Code.
- **Schreiber:** Codex 1 (einziger Schreiber in diesem Worktree).
- **Branch/Worktree:** `main`, `/Users/constantinbarhoumi/PROJEKTE/OPEN-SOURCE/flow-mcp`.
- **Ziel:** Das öffentliche `GTAI-1/flow-mcp` sicher lokal installieren, bauen und als benutzerweiten MCP-Server mit Claude Code verbinden.
- **Ausgangslage:** Repository über `~/.local/bin/safe-clone` geklont. Arbeitsbaum war vor der Dependency-Härtung sauber. Secret-Scan über Arbeitsbaum und 75 Commits ohne Befund. Fremde Änderungen im Home-Repository wurden nicht berührt.
- **Geändert:**
  - `package.json`: `@modelcontextprotocol/sdk` von `^1.30.0` auf `^1.32.1` gehärtet.
  - `package-lock.json`: sichere MCP-SDK- und Hono-Auflösung; `npm audit` danach ohne Befund.
  - `~/.claude.json`: benutzerweiter stdio-MCP `flow` mit `node /Users/constantinbarhoumi/PROJEKTE/OPEN-SOURCE/flow-mcp/dist/index.js` registriert.
  - `AI_HANDOFF.md`: diese Übergabe.
- **Installation:** `npm ci --ignore-scripts`; damit wurden keine Paket-Lifecycle-Skripte ausgeführt.
- **Verifikation:**
  - `npm audit --package-lock-only` → 0 Schwachstellen.
  - `npm ci --ignore-scripts` → 0 Schwachstellen.
  - `npm run build` → TypeScript-Build erfolgreich.
  - `node --check dist/index.js` → erfolgreich.
  - `git diff --check` → erfolgreich.
  - `claude mcp get flow` und `claude mcp list` → `flow` ist benutzerweit registriert und `✔ Connected`.
- **Unabhängige Abnahme:** Lokales `deepseek-r1:14b-24k`, read-only auf Dependency-Diff, MCP-Nachweis und Audit → `APPROVE`, keine Findings.
- **Offene externe Schritte/Grenzen:**
  - Google-Anmeldung wurde nicht vorgenommen. Projektregel: ausschließlich der Nutzer meldet sich manuell über `npm run login` an; für neue KI-Tool-Anmeldungen ist `rememberhannibal@gmail.com` zu verwenden.
  - Keine Flow-Generierung, keine Credits, keine Google-AI-Studio-API und keine Veröffentlichung ausgelöst.
  - Flow MCP automatisiert eine Weboberfläche, keine offizielle Flow-API; UI-Änderungen und Nutzungsbedingungen bleiben Betriebsrisiken.
  - Kein Commit, Push, PR, Merge oder Deployment beauftragt oder ausgeführt.
- **Nächster Schritt für Claude Code:** Claude Code vollständig neu starten, danach `Check my Flow session` ausführen. Falls nicht angemeldet, im Repository `npm run login` starten; Hannibal meldet sich im dedizierten Chrome-Profil selbst an und öffnet ein Flow-Projekt.

## FLOW-STUDIO-PRODUKTIONSABLAUF-20261128

- **Datum:** 2026-11-28, Europe/Berlin.
- **Schreiber / Stufe:** Codex 1 / Stufe 1. Unabhängiger Reviewer laut `ai-limit`: Claude Code. Claude CLI meldete fehlende Anmeldung. Ersatzreview durch Copilot (MAI Code 2 Flash), Urteil nach Korrektur: APPROVED.
- **Ziel:** Lokales Flow Studio auf Port 8787 mit nachvollziehbarem Projektstatus, planbarem Storyboard, expliziter Credit-Freigabe, visueller Kontinuität und lokalem Medienexport.
- **Worktree:** `~/Hannibal/02_AI/_Werkzeuge/Open-Source/flow-mcp`. Zu Beginn gab es Änderungen an `src/assemble.ts`, `src/core.ts`, `src/flow.ts` und `studio/index.html`. Die Änderungen des Auftrags liegen in Studio, Chrome-Verbindung, Captions und dem optionalen Resolve-Export in Core/Assemble. Flow-Treiber, öffentliche Bereitstellung und Abhängigkeiten blieben außerhalb des Auftrags.
- **Studio:** Eine Navigation, lokaler Entwurf mit editierbaren Prompts, Projektanzeige und Credits vor der Generierung. Vor dem Ersetzen eines fertigen Storyboards und einem kostenpflichtigen Start erfolgt eine Bestätigung. Preisobergrenze je Szene geht an das bestehende serverseitige Quote-Gate. Referenzbild oder eigenes Startbild startet den ersten Clip einer Kette. Danach greift der vorhandene Endframe-Transfer. Google Flow unterstützt bei Frame-Übergaben keine zusätzlichen Bild-Ingredients.
- **Betrieb:** Lokaler HTTP-Status und Google-Flow-Zustand sind getrennt. Fehler `Browser context management is not supported` war auf ein laufendes dediziertes Chrome-Profil ohne Fenster zurückzuführen. Neue Verbindung öffnet in diesem Fall ein Fenster im selben Profil und verbindet sich erneut. Bestehender Export-Pfad ist per Symlink an Hannibals Video-Inbox gebunden.
- **Medien:** Der Video-Toolkit-MLX-Whisper-CLI verarbeitet die Tonspur mit lokalem large-v3-turbo und Wortzeitmarken. Vorhandene explizite Whisper-Konfiguration und der plattformübergreifende Backendpfad bleiben verfügbar. Studio-Export erzeugt eine MP4 für Resolve mit −14-LUFS-Ziel. Untertitel stehen als separate SRT und eingebrannte Version zur Verfügung. Finaler Import und Messung in Fairlight erfolgen in Resolve.
- **Verifikation:** `fnm exec --using=22 npx tsc --noEmit`, `fnm exec --using=22 npm run build`, JavaScript-Parsing und `git diff --check` erfolgreich. Browserprüfung auf dem Mac zeigte die neue Navigation, Statusanzeige und Credit-Schätzung. Mock prüfte Abbruch und Annahme der Freigabe, Szenenobergrenze, Anker und Übergabepayload. Synthetischer deutscher Clip ergab mit MLX 13 Wörter, beim Untertitelrendern drei SRT-Cues und im Export gemessene −13,9 LUFS. Lokal HTTP 200 für Seite und Status, Flow angemeldet, kein Projekt geöffnet, keine Aufträge.
- **Offen:** Echte Veo-Generierung und Resolve-Import sind im Auftrag nicht live geprüft. Es wurden keine Flow-Credits ausgegeben. Der Impeccable-Detektor lief mangels Parser im Regex-Modus. Unabhängiges Review fand drei Randfälle. Lokale Altdaten werden sektionenweise ergänzt, MLX prüft Transkriptionsausgaben, und Agent-Retry überspringt ungültige oder doppelte Szenennummern. Regressionstests für Altdaten und Retry bestanden; Copilot bestätigte die Nachprüfung mit APPROVED.
- **Weitere Optimierung nach Systemabgleich:** Den derzeit vorlagenbasierten Regie-Entwurf als eigenen Schritt an Hannibals vorhandenes lokales Modell anbinden. Hochwertige Flow-Generierung bleibt separater, freizugebender Produktionsschritt.

## FLOW-STUDIO-ABLAUFZEIT-N8N-20261128

- **Schreiber / Stufe:** Codex 1 / Stufe 1. Copilot (read-only) fand Randfälle bei gespeicherten Qualitätswerten und Galerie-Projektauswahl. Korrekturen umgesetzt. Copilot-Nachprüfung: APPROVED.
- **Schneller Ablauf:** Neue Studio-Entwürfe laden Originalauflösung als Standard. Eine bestehende gültige 1080p-Auswahl bleibt erhalten. Status zeigt den letzten eingereichten Videolauf und ermöglicht WAV/Voiceover-Vorbereitung während der Flow-Warteschlange. Sobald jede erwartete Szene eine Videodatei hat, übergibt eine Aktion die erste Variante je Szene in Auftragsreihenfolge. Der Schnitt desselben Projekts behält seine Audiospuren, bei Projektwechsel wird die Medienauswahl nach Bestätigung ersetzt. Galerie fragt bei neuen Dateien ab, statt jeden Fortschrittswert nachzuladen.
- **n8n-Vorbereitung:** Optionale Automation-Metadaten für `generate`. Exklusive lokale Startreservierung mit stabiler ID und Payload-Fingerabdruck. Crash oder Neustart erzeugt keine zweite Einreichung. Szenenlimits dürfen in Summe das Budget nicht überschreiten. Der Flow-Treiber prüft das gebundene Projekt vor der Einrichtung und vor dem Start. Ein fehlendes Preisangebot stoppt den automatisierten Auftrag. Automationsjobs haben keine stillen Wiederholungen. `wait` gibt fehlende IDs und Gesamterfolg aus. Operativer Vertrag in README, Abschnitt „Lokale n8n-Anbindung“.
- **Tests:** TypeScript, Build, Skript-Parsing und Diff-Prüfung. VM-Test für Reihenfolge, Fremdjobs, teilweise/fehlende Ergebnisse, Stimme und Projektwechsel. Mock-Queue für parallele Doppelaufrufe, Budgetverletzung, Projektschutzparameter, unvollständige Reservierung, Neustart und Retry. Quote-Test für null Credits, Tausendertrennzeichen und unbekannte Beträge. Live-HTTP-Smoke: Studio 200, Budgetverletzung 400, fehlende Auftrags-ID mit success=false.
- **Offen:** Queue-Daten bleiben flüchtig. Nach Neustart stoppt n8n bei fehlenden IDs zur manuellen Klärung. Keine n8n-Instanz oder ein produktiver Trigger aktiviert. Keine echten Generierungen oder Laufzeitmessung mit Flow durchgeführt. Die kontrollierten Google-Flow-Schritte und Warteschlangenpausen sind weiterhin die Laufzeitgrenze.

## Claude-Code-Aufruf für Flow-Abnahmen

- 29.11.2026, Stufe 1. Codex 1 richtete den projektlokalen Skill `.claude/skills/flow-abnahme/SKILL.md` ein. Die YAML-Metadaten wurden geprüft. Unabhängiges Read-only-Review durch Copilot: APPROVED.
- Im lokalen Claude Code, gestartet aus diesem Repository, lautet der Aufruf beispielsweise `/flow-abnahme 16 Credits – QA-Bewegungstest mit vier kurzen Szenen`. Der Nutzer startet den Skill ausdrücklich. Er enthält keine automatische Tool-Freigabe.
- Claude koordiniert, Antigravity/Gemini übernimmt die Medienproduktion über die vorhandene Flow-Anbindung, Codex prüft unabhängig. Pro Lauf werden Projekt, Preisgrenze, Anfragen-ID, Job-IDs und tatsächlicher Verbrauch dokumentiert. Bei unklarem Zustand wird derselbe Lauf geprüft, bevor ein neuer beauftragt wird.
- Live-Laden des Skills in einer authentifizierten Claude-Code-Sitzung steht aus. Quelle zum lokalen Skillformat: https://code.claude.com/docs/en/skills

## Automatisches Öffnen des freigegebenen Flow-Projekts

- 29.11.2026, Stufe 1. Codex 1. Copilot-Read-only-Review des Projekt-Gates: APPROVED.
- Ein Automatisierungsauftrag lädt von der angemeldeten offiziellen Flow-Startseite die Projekt-ID aus seiner Freigabe. Ein bereits geöffnetes anderes Projekt wird nicht gewechselt. Origin und Projekt-ID werden nach der Navigation und erneut vor dem Start geprüft. Auftrags-ID und Budget-Gates bleiben am selben Generierungsweg.
- `fnm exec --using=22 npx tsc --noEmit`, Build und `git diff --check` bestanden. Isolierte Tests decken Startseite, korrektes und fremdes Projekt, Abmeldung, Redirect, fremde Origin und interaktiven Modus ab.
- Bestehende QA-Projekt-ID für den Befehl steht im lokalen Prüfprotokoll. Die laufende Studio-Instanz soll für einen laufenden oder gerade eingereihten Test bis zu dessen Abschluss erhalten bleiben. Die Live-Navigation von der Startseite ist separat noch zu prüfen.

## Stimmvorgabe für Flow Studio

- 29.11.2026, Stufe 1, Codex 1. Hannibal hat roboterhaft klingende Stimmen für seine Videos ausgeschlossen.
- Der Tab „Stimme“ bietet Sprecherdatei-Upload und vorhandene Aufnahmen. Die optionale KI-Hörprobe benötigt einen ausdrücklich gewählten Anbieter; Studio legt ihre Datei separat ab und bietet erst danach die Freigabe für den Schnitt an. macOS-Systemstimmen und implizite Anbieter werden auf UI-, HTTP- und MCP-Ebene abgelehnt. Die allgemeine Vorgabe für künftige Flows steht zusätzlich im Projekt-Skill `flow-abnahme`.
- Node-22-TypeScript-Check, Build, Diff-Prüfung und isolierte UI-/Schema-Tests bestanden. Copilot fand einen Fehler bei der Wiederherstellung des Sprechertexts; nach Korrektur bestätigte der unabhängige Reviewer APPROVED. Studio wurde bei leerer Warteschlange lokal neu gestartet. Keine Sprachsynthese und kein Flow-Job zur Prüfung ausgelöst.

## Sprecherstandard nach Hörfeedback

Die Tests mit Anna und Florian wurden abgelehnt. Für den Produktionsmix sind nur echte menschliche Sprecheraufnahmen zulässig. Studio, REST und MCP sperren die Sprachsynthese. Voiceover und zeitgesteuerte Sprachspuren benötigen eine Herkunftsbestätigung. Originalton ist standardmäßig stumm. Bekannte Studio-Sprachvorschauen sind auch als Musikeingang gesperrt. Für n8n gelten dieselben Eingaben. Die Bestätigung stammt vom Bediener oder vom aufrufenden Workflow. Der separate Untertitel-Export übernimmt den Quellton und sollte nur einen bereits geprüften Master als Quelle bekommen.

Der unabhängige Codex-Review hat die Sprachpfade geprüft und den Umweg über den Musikeingang identifiziert. Claude Code war lokal nicht angemeldet. Apples und Microsofts frühere Sprecherproben sind verworfene Tests. Für den bestehenden Schnitt fehlt weiterhin die echte Aufnahme. Bis dahin ist die Version mit Musik und Effekten unter `flow-bewegungstest-ohne-sprecher.mp4` im Abnahmeordner die Hörfassung.

Fairlight-Referenz für Aufnahme, Mischung und Pegelabsenkung: https://www.blackmagicdesign.com/products/davinciresolve/fairlight/
