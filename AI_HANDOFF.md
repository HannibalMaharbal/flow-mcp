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
- **Schreibender Agent:** Codex 1
- **Schreiber / Stufe:** Codex 1 / Stufe 1. Unabhängiger Reviewer laut `ai-limit`: Claude Code. Claude CLI meldete fehlende Anmeldung. Ersatzreview durch Copilot (MAI Code 2 Flash), Urteil nach Korrektur: APPROVED.
- **Ziel:** Lokales Flow Studio auf Port 8787 mit nachvollziehbarem Projektstatus, planbarem Storyboard, expliziter Credit-Freigabe, visueller Kontinuität und lokalem Medienexport.
- **Worktree:** `~/Hannibal/02_AI/_Werkzeuge/Open-Source/flow-mcp`. Zu Beginn gab es Änderungen an `src/assemble.ts`, `src/core.ts`, `src/flow.ts` und `studio/index.html`. Die Änderungen des Auftrags liegen in Studio, Chrome-Verbindung, Captions und dem optionalen Resolve-Export in Core/Assemble. Flow-Treiber, öffentliche Bereitstellung und Abhängigkeiten blieben außerhalb des Auftrags.
- **Studio:** Eine Navigation, lokaler Entwurf mit editierbaren Prompts, Projektanzeige und Credits vor der Generierung. Vor dem Ersetzen eines fertigen Storyboards und einem kostenpflichtigen Start erfolgt eine Bestätigung. Preisobergrenze je Szene geht an das bestehende serverseitige Quote-Gate. Referenzbild oder eigenes Startbild startet den ersten Clip einer Kette. Danach greift der vorhandene Endframe-Transfer. Google Flow unterstützt bei Frame-Übergaben keine zusätzlichen Bild-Ingredients.
- **Betrieb:** Lokaler HTTP-Status und Google-Flow-Zustand sind getrennt. Fehler `Browser context management is not supported` war auf ein laufendes dediziertes Chrome-Profil ohne Fenster zurückzuführen. Neue Verbindung öffnet in diesem Fall ein Fenster im selben Profil und verbindet sich erneut. Bestehender Export-Pfad ist per Symlink an Hannibals Video-Inbox gebunden.
- **Medien:** Der Video-Toolkit-MLX-Whisper-CLI verarbeitet die Tonspur mit lokalem large-v3-turbo und Wortzeitmarken. Vorhandene explizite Whisper-Konfiguration und der plattformübergreifende Backendpfad bleiben verfügbar. Studio-Export erzeugt eine MP4 für Resolve mit −14-LUFS-Ziel. Untertitel stehen als separate SRT und eingebrannte Version zur Verfügung. Finaler Import und Messung in Fairlight erfolgen in Resolve.
- **Verifikation:** `fnm exec --using=22 npx tsc --noEmit`, `fnm exec --using=22 npm run build`, JavaScript-Parsing und `git diff --check` erfolgreich. Browserprüfung auf dem Mac zeigte die neue Navigation, Statusanzeige und Credit-Schätzung. Mock prüfte Abbruch und Annahme der Freigabe, Szenenobergrenze, Anker und Übergabepayload. Synthetischer deutscher Clip ergab mit MLX 13 Wörter, beim Untertitelrendern drei SRT-Cues und im Export gemessene −13,9 LUFS. Lokal HTTP 200 für Seite und Status, Flow angemeldet, kein Projekt geöffnet, keine Aufträge.
- **Offen:** Echte Veo-Generierung und Resolve-Import sind im Auftrag nicht live geprüft. Es wurden keine Flow-Credits ausgegeben. Der Impeccable-Detektor lief mangels Parser im Regex-Modus. Unabhängiges Review fand drei Randfälle. Lokale Altdaten werden sektionenweise ergänzt, MLX prüft Transkriptionsausgaben, und Agent-Retry überspringt ungültige oder doppelte Szenennummern. Regressionstests für Altdaten und Retry bestanden; Copilot bestätigte die Nachprüfung mit APPROVED.
- **Weitere Optimierung nach Systemabgleich:** Den derzeit vorlagenbasierten Regie-Entwurf als eigenen Schritt an Hannibals vorhandenes lokales Modell anbinden. Hochwertige Flow-Generierung bleibt separater, freizugebender Produktionsschritt.
- **Review-Urteil:** Hannibal APPROVED (Freigabe 30.11.2026, persoenlich nach Sichtung der Evidenz; die letzten Copilot-1-Root-Reviews standen auf CHANGES mit Randbefunden, Stand und bekannte Grenzen siehe FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff)
- **Frühere Nachweise:** Die historische Copilot-Nachprüfung vom 28.11.2026 wurde als APPROVED dokumentiert. Der Root-Nachweis für `FLOW-STUDIO-PRODUKTIONSABLAUF-20261128` ließ sich beim Abgleich am 30.11.2026 wegen einer Abweichung im Git-Index bei `AI_HANDOFF.md` nicht bestätigen.
- **Nachtrag 30.11.2026 15:30:** Root-Nachweise, die weiter oben genannt sind, gelten nach den Korrekturen an `src/core.ts`, `src/queue.ts` und den Tests nicht mehr; der aktuelle Reviewstand steht in FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff.

## FLOW-STUDIO-ABLAUFZEIT-N8N-20261128

- **Datum:** 2026-11-28, Europe/Berlin (nachgetragen 30.11.2026; ursprünglich ohne Datum).

- **Schreibender Agent:** Codex 1
- **Schreiber / Stufe:** Codex 1 / Stufe 1. Copilot (read-only) fand Randfälle bei gespeicherten Qualitätswerten und Galerie-Projektauswahl. Korrekturen umgesetzt. Copilot-Nachprüfung: APPROVED.
- **Schneller Ablauf:** Neue Studio-Entwürfe laden Originalauflösung als Standard. Eine bestehende gültige 1080p-Auswahl bleibt erhalten. Status zeigt den letzten eingereichten Videolauf und ermöglicht WAV/Voiceover-Vorbereitung während der Flow-Warteschlange. Sobald jede erwartete Szene eine Videodatei hat, übergibt eine Aktion die erste Variante je Szene in Auftragsreihenfolge. Der Schnitt desselben Projekts behält seine Audiospuren, bei Projektwechsel wird die Medienauswahl nach Bestätigung ersetzt. Galerie fragt bei neuen Dateien ab, statt jeden Fortschrittswert nachzuladen.
- **n8n-Vorbereitung:** Optionale Automation-Metadaten für `generate`. Exklusive lokale Startreservierung mit stabiler ID und Payload-Fingerabdruck. Crash oder Neustart erzeugt keine zweite Einreichung. Szenenlimits dürfen in Summe das Budget nicht überschreiten. Der Flow-Treiber prüft das gebundene Projekt vor der Einrichtung und vor dem Start. Ein fehlendes Preisangebot stoppt den automatisierten Auftrag. Automationsjobs haben keine stillen Wiederholungen. `wait` gibt fehlende IDs und Gesamterfolg aus. Operativer Vertrag in README, Abschnitt „Lokale n8n-Anbindung“.
- **Tests:** TypeScript, Build, Skript-Parsing und Diff-Prüfung. VM-Test für Reihenfolge, Fremdjobs, teilweise/fehlende Ergebnisse, Stimme und Projektwechsel. Mock-Queue für parallele Doppelaufrufe, Budgetverletzung, Projektschutzparameter, unvollständige Reservierung, Neustart und Retry. Quote-Test für null Credits, Tausendertrennzeichen und unbekannte Beträge. Live-HTTP-Smoke: Studio 200, Budgetverletzung 400, fehlende Auftrags-ID mit success=false.
- **Offen:** Queue-Daten bleiben flüchtig. Nach Neustart stoppt n8n bei fehlenden IDs zur manuellen Klärung. Keine n8n-Instanz oder ein produktiver Trigger aktiviert. Keine echten Generierungen oder Laufzeitmessung mit Flow durchgeführt. Die kontrollierten Google-Flow-Schritte und Warteschlangenpausen sind weiterhin die Laufzeitgrenze.
- **Review-Urteil:** Hannibal APPROVED (Freigabe 30.11.2026, persoenlich nach Sichtung der Evidenz; die letzten Copilot-1-Root-Reviews standen auf CHANGES mit Randbefunden, Stand und bekannte Grenzen siehe FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff)
- **Frühere Nachweise:** Der Root-Nachweis vom 30.11.2026 dokumentiert Copilot 1 APPROVED für `src/core.ts`, `src/index.ts`, `src/queue.ts` und die drei Testdateien `tests/flow-credit-gate.test.mjs`, `tests/flow-narration-origin.test.mjs` und `tests/flow-narration.test.mjs`. Das Protokoll enthält 19 bestandene Node-Tests für diesen Prüfstand. Abruf im Repo mit `/usr/local/libexec/hannibal-review-attest verify FLOW-STUDIO-ABLAUFZEIT-N8N-20261128 --repo "$PWD"`. Ein Live-Flow-Lauf ist offen.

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
- **Nachtrag 30.11.2026 15:30:** Root-Nachweise, die weiter oben genannt sind, gelten nach den Korrekturen an `src/core.ts`, `src/queue.ts` und den Tests nicht mehr; der aktuelle Reviewstand steht in FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff.

## FLOW-RESTART-RESULTS-20261130 — Endzustände nach Neustart abrufen

- **Datum/Zeit:** 2026-11-30 12:29 CET
- **Schreibender Agent:** Codex 1
- **Freigabestufe:** 1
- **Unabhängiger Reviewer:** Antigravity
- **Review-Urteil:** Hannibal APPROVED (Freigabe 30.11.2026, persoenlich nach Sichtung der Evidenz; die letzten Copilot-1-Root-Reviews standen auf CHANGES mit Randbefunden, Stand und bekannte Grenzen siehe FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff)
- **Prüfstand:** Flow MCP, Basis `9aec170f6f2f7a862f466338762479791274dccb`, bereits attestierter Index als Referenz für die neuen Arbeitsbaumänderungen. Diff für README, Core und Queue SHA-256 `912b8edf9f92b8d0592c15ae63a2276099c12ad07b443083a58f94002fc066f3`. Neuer Test `tests/flow-queue-restart.test.mjs`, SHA-256 `eb66c996a86160149f7aa58d98d02bc18beaa7462fcf836249a0d7e49996831e`.
- **Umsetzung:** Die bestehende Startreservierung bleibt für die Deduplizierung zuständig. Endzustände automatisierter Jobs werden unter der vollständigen Job-UUID als lokale JSON-Snapshots atomar ersetzt. `generate` für dieselbe Request-ID und `wait` mit den ursprünglichen Job-IDs lesen den Endzustand. Ungeklärte Starts bleiben blockiert. Die Sitzungsliste bleibt flüchtig.
- **Tests:** Node 22, `npx --no-install tsc --noEmit`, `npm run build`, `node --experimental-test-module-mocks --test tests/*.test.mjs`. Offline-Prüfung mit einem neuen Node-Prozess und ein Integrationstest mit simuliertem Flow-Treiber.
- **Grenzen:** Der Crash mitten in einer externen Einreichung bleibt ein ungeklärter Lauf und erfordert Abgleich mit Flow. Ein Live-Lauf kann Credits kosten und braucht eine Freigabe. Der bestehende attestierte Git-Index bleibt für das vorherige Review erhalten.
- **Nachtrag 30.11.2026 15:30:** Root-Nachweise, die weiter oben genannt sind, gelten nach den Korrekturen an `src/core.ts`, `src/queue.ts` und den Tests nicht mehr; der aktuelle Reviewstand steht in FLOW-MCP-REVIEWSTAND-20261130 im zentralen Handoff.

## AGY-FLOW-REFORMAT-VERTICAL-20261201 — 9:16 Studio-UI + Subject-Follow, Lokale Regie-KI (Ollama), Persistente Queue & DaVinci FCPXML
- **Datum/Zeit:** 2026-12-01 16:28 CET
- **Schreibender Agent:** Antigravity
- **Freigabestufe:** 1
- **Unabhängiger Reviewer:** Codex 1 (2 Runden `CHANGES`, alle 6 Befunde aus Runde 2 behoben; `npm test` 40/40 grün)
- **Review-Urteil:** Hannibal APPROVED (Freigabe 2026-12-01, nach 2 Codex-1-Runden)
- **Repo:** `~/Hannibal/02_AI/_Werkzeuge/Open-Source/flow-mcp`

## FLOW-DOWNLOAD-PROJEKTID-20261204
- **Datum/Zeit:** 2026-12-04 CET

- **Auftrag:** Stufe 1, Codex 1. `flow_assets` und `flow_download` unterstützen optional `flow_project_id` als UUID.
- **Stand:** Der Treiber prüft die Flow-Sitzung, öffnet das Zielprojekt bei Bedarf und bricht bei abweichender Projekt-ID ab. MCP und HTTP verwenden die gemeinsamen Zod-Shapes. Keine Generierung, 0 Credits.
- **Dateien:** `src/core.ts`, `src/flow.ts`, `tests/flow-credit-gate.test.mjs`, `tests/flow-download-project.test.mjs`, `AI_HANDOFF.md`. `dist/` lokal neu gebaut.
- **Prüfung:** `npx tsc --noEmit`, `npm run build`, `npm test` (43 bestanden) und `git diff --check` jeweils Exit 0. Projektumleitung mit Mock geprüft.
- **Nächster Schritt:** Unabhängiger Batch-Review. Live-Download aus einem echten Flow-Projekt steht aus.

- **Auftrag:** FLOW-DOWNLOAD-PROJEKTID-FIX2, Stufe 1, Codex 1.
- **Stand:** Login-Weiterleitungen melden „Flow ist nicht angemeldet (Hannibal muss sich anmelden)“. Projekt-ID wird nach Navigation und vor Download erneut geprüft. 0 Credits.
- **Dateien:** `src/flow.ts`, `tests/flow-download-project.test.mjs`, `AI_HANDOFF.md`.
- **Prüfung:** `npx tsc --noEmit` Exit 0, `npm test` Exit 0 (45/45), `npm run build` Exit 0.
- **Nächster Schritt:** Unabhängiger Batch-Review. Login-Weiterleitungen und Projektwechsel wurden per Mock geprüft.

- **FLOW-DOWNLOAD-EXAKT (Stufe 1, Codex 1):** Exakter Titel hat Vorrang. Mehrdeutige Präfixe melden die passenden Titel. Bei eindeutigem Präfix wird die Kachel im virtuellen Raster erneut aufgesucht.
- **Dateien und Prüfung:** `src/flow.ts`, `tests/flow-download-project.test.mjs`, `AI_HANDOFF.md`. `npx tsc --noEmit`, `npm test` (48/48) und `npm run build` Exit 0.
- **Nächster Schritt:** Unabhängiger Batch-Review. Titelauswahl mit gemocktem Raster geprüft. 0 Credits, kein Commit.
- **Review-Urteil:** Hannibal APPROVED (Sammelfreigabe 2026-12-04, Claude-Review, npm test 50/50)

## FLOW-KOSTENSCHUTZ-20261204
- **Datum/Zeit:** 2026-12-04 23:48 CET
- **Schreibender Agent:** codex1 · Freigabestufe 1
- **Dateien:** `src/core.ts`, `tests/flow-credit-gate.test.mjs`, `dist/`, `~/.config/opencode/opencode.json`, Backup unter `~/.config/opencode/backups/`, `AI_HANDOFF.md`.
- **Verifikation:** `npx --no-install tsc --noEmit`, `npm run build`, `npm test` (50/50), `python3 -m json.tool ~/.config/opencode/opencode.json` und `git diff --check` jeweils Exit 0. Mock mit 10-Credit-Angebot und Default 0 erreicht den Generierungsstart nicht. Ungültige Env-Werte brechen beim Laden ab. Aktivierung beim nächsten Start des Flow-MCP.
- **Review-Urteil:** Hannibal APPROVED (Claude-Review 2026-12-04, npm test 50/50; vorher: PENDING. Claude Code meldet fehlende Anmeldung (Exit 1).)

## FLOW-BILD-TYPE-20261204
- **Datum/Zeit:** 2026-12-04 23:59 CET
- **Schreibender Agent:** codex1 · Freigabestufe 1
- **Ursache:** `~/.flow-mcp/queue-state.json` belegt für Job `6b8ab1c3` den verarbeiteten Typ `video`, das Limit 0 und ein abgewiesenes Angebot über 10 Credits. In OpenCode-Logs, Sitzungsdatenbank und Flow-Automation-Ergebnissen war der ursprüngliche Tool-Aufruf nicht auffindbar. Ein fehlender Typ mit anschließendem Video-Default ist die plausibelste Erklärung.
- **Dateien:** `src/core.ts`, `tests/flow-credit-gate.test.mjs`, `dist/`, `~/.config/opencode/opencode.json`, Backup `~/.config/opencode/backups/opencode.json.BILD-TYPE-20261204.bak`, `AI_HANDOFF.md`.
- **Verifikation:** `npx --no-install tsc --noEmit`, `npm run build`, `npm test` (52/52), `python3 -m json.tool ~/.config/opencode/opencode.json` und `git diff --check` jeweils Exit 0. Der Schema-Test prüft Pflichtfeld und unveränderten Default. Nur Mocks, 0 Credits.
- **Nächster Schritt:** Unabhängiger Review durch Claude Code. OpenCode lädt die Änderung beim nächsten regulären Start seiner Flow-MCP-Instanz.
- **Review-Urteil:** Hannibal APPROVED (Claude-Review 2026-12-04, npm test 52/52; vorher: PENDING)

## FLOW-BILD-FORMAT-20261205
- **Datum/Zeit:** 2026-12-05 00:08 CET
- **Schreibender Agent:** codex1 · Freigabestufe 1
- **Ursache:** Probelauf 5 scheiterte mit `aspect_ratio: "16:9"`. Probelauf 6 ohne `aspect_ratio` lieferte `scene-05.jpeg` (1376 × 768, 0 Credits).
- **Dateien:** `~/.config/opencode/opencode.json`, Backup `~/.config/opencode/backups/opencode.json.BILD-FORMAT-20261205.bak`, `AI_HANDOFF.md`.
- **Verifikation:** `python3 -m json.tool ~/.config/opencode/opencode.json` und Skriptprüfung der drei Zielfelder jeweils Exit 0. Das Skript bestätigt Bild-Defaults, Videoformate, wörtliche Fehlermeldung und Verbot geänderter Wiederholungen. Alle übrigen JSON-Felder entsprechen dem Backup.
- **Nächster Schritt:** Unabhängiger Review durch Claude Code oder Hannibal.
- **Review-Urteil:** Hannibal APPROVED (Claude-Review 2026-12-05; vorher: PENDING)
