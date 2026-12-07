# Hubens systemdokumentation för bokföring

Version 0.1 · 2026-12-06 · Underlag till [pilotbeslutet](pilotbeslut-2026-11-28.md).

Dokumentet beskriver den verifierade syntetiska kedjan. Produktionsmål och Altura Novas redovisningskälla för 2026 är öppna beslut. Altura Nova är första driftprovet inom föreslagen pilotram för enskild firma med bokslutsmetoden och SEK.

## Systemgräns och samlingsplan

Hubben körs i Next.js. Supabase Auth identifierar användaren. Aktivt företag och medlemskap styr åtkomsten i appen och databasen. Postgres lagrar inställningar, affärshändelser, bokföring och revisionshändelser. Privata original ligger i Storage. Företags-ID följer med genom hela kedjan. En behörig användare öppnar filen via en tidsbegränsad länk. Uttaget sparar själva filen och dess identitet.

| Steg | Uppgifter och kopplingar |
| --- | --- |
| Original och underlag | `documents.id`, företag, filnamn och Storage-sökväg. `source_documents.id` knyter dokument-ID till affärshändelse-ID och visar kopplingsstatus. |
| Registrering och granskning | Affärshändelsen beskriver datum, valuta och klassningsversion. Utkastet refererar till affärshändelsen och sparar konteringsrader, regel-ID och version, status samt granskare och granskningstid. EU-mallen föreslår fyra rader. Sparvägen kontrollerar företag, roll, aktivering, period, underlagsåtkomst och att underlaget är ledigt. EU kräver separat företagsgodkännande och tillåten miljö. |
| Bokföring | Postningsfunktionen kontrollerar behörighet, granskningskrav, period, konton, kontering och omförsök. Verifikationen sparar företag, räkenskapsår, period, serie/nummer, affärshändelse, underlag, regel-ID/version och utförare. Konteringsraderna knyts till verifikations-ID. Bokförda rader är oföränderliga. En stödd rättelse länkas till originalet. |
| Rapporter | Huvudbok, resultat- och balansrapport använder bokförda rader och kontoplan. Momsunderlaget använder bokförda rader, momsklassning och momsdatum. Belopp lagras och beräknas i ören. Momssammanställningen visar hela kronor, medan **Visa rader** visar bidrag före avrundning. |
| Revisionsspår | Följ `audit_events` med företag, tid, aktör, åtgärd, entitet och metadata. Komplettera med utkastets statusfält och verifikationens registreringstid och aktör. Skilj affärsdatum från tidpunkten då posten registrerades i systemet. |

Kodreferenser för [sparande och bokföring](../app/hub/accounting-actions.ts), [manuell mall och radvalidering](../src/lib/hub/accounting/manual.ts), [huvudbok och kärnrapporter](../src/lib/hub/accounting/reports.ts), [momsberäkning](../src/lib/hub/accounting/vat.ts) och [rapportperioder](../src/lib/hub/accounting/report-period.ts).

## Verifieringskedja för syntetisk A5

**Syntetisk räkenskapsstart**, företag `f52db233-a287-43f6-94ea-c0e725deefaa`. A5 avser Workspace på 153 kr, affärs- och bokföringsdatum **2026-10-30**. Företaget hade i uttagskällan aktiv bokföring och separat EU-godkännande, enskild firma, bokslutsmetoden, SEK, räkenskapsår 5 april–31 december 2026 och årsvis moms från 6 april. Lokalt provades EU-mallen, även med simulerad verifierad Preview. Det skarpa produktionsflödet för EU är spärrat.

| Uppgift | Syntetiskt ID |
| --- | --- |
| Dokument, Workspace mallprov 153 kr.txt | `7f0088fe-b18b-485c-982a-f95f1c7172c4` |
| Underlagsrelation | `2f7a75f6-96b5-47ba-9fd2-6a3264714bd0` |
| Affärshändelse | `ec887abb-a6f7-46e3-807d-890478f32078` |
| Utkast | `96e0c606-5d90-4da8-a972-be5a4e92d2fc` |
| Bokförd verifikation A5 | `5e15da7f-0ab4-4301-86cf-ae37b4cb12b0` |
| Räkenskapsår och bokföringsperiod | `ada06c69-44f8-4523-9ba6-6b76dbdaf314` och `19efa73f-4f3f-4337-9a7d-034eb9df446d` |
| Referens till idempotenspost | `9c5b3a8d-100a-41d5-a59c-cefc7e893241` |

Det syntetiska kontots användar-ID slutar på `8b74` och är samma för utkast, granskning och bokföring i detta prov. Skilda uppgifter och tidpunkter styrker stegen. Provet visar inte att olika personer deltog.

| Tid den 30 november 2026 (UTC) | Händelse och bevis |
| --- | --- |
| 13:21:44.630132 | `manual_bookkeeping_draft_created`, revision `9f7e9137-b228-463a-b07e-523ad48c602f`, knyter utkastet till affärshändelsen. Samtidigt `source_document_linked`, revision `a3aa1e0c-6067-4e68-b137-912eebf69667`, med dokument-, händelse- och utkast-ID i metadata. |
| 13:21:46.589609 | `bookkeeping_draft_approved`, revision `e9b2489f-2265-4002-b4f3-ad1923140f18`, motsvarar utkastets `approved_at` och `approved_by`. |
| 13:21:47.065963 | Verifikationens `created_at`, `created_by` och `approved_by`, händelsens `posted_journal_entry_id` och utkastets status `posted` belägger bokföringen. Det finns ingen separat allmän bokföringshändelse för A5 i uttagets auditlista. Den granskade SQL-funktionen skriver den särskilda postningshändelsen vid direktbokföring. |

A5 har 153 kr i debet på 4535 (`eu_service_25_base`), 153 kr i kredit på 1930 (`none`), 38,25 kr i kredit på 2614 (`eu_service_25_output_vat`) och 38,25 kr i debet på 2645 (`eu_service_25_input_vat`). Debet och kredit är vardera 191,25 kr. Det beloppet är konteringens sidtotal. Fakturabeloppet är 153 kr. Samma ID leder till fyra rader i huvudboken och till 153,00 kr i ruta 21 samt 38,25 kr vardera i ruta 30 och 48 före avrundning. Originalmanifestet har samma dokument- och verifikations-ID, filstorlek 108 byte och SHA-256 `718afe4a6dcc08c42e1ec88fce408148161376593e18d3a019aaf59e0140c73e`.

### Vad versionsbeviset räcker till

Utkastet och verifikationen lagrar båda **`manual_journal_entry`, version 1**. Affärshändelsens fakta lagrar **`vatClassificationVersion: 1`**. Det är belagt vilken regelbeteckning och klassningsversion posten bar, vilka rader som faktiskt sparades och när. Den [granskade SQL-koden](../supabase/migrations/20261128160500_manual_eu_service_vat.sql) för över regel-ID och version från utkastet när verifikationen skapas.

Samma generella beteckning används för manuell kontering. A5-raderna visar EU-klassningen men posten lagrar inget eget mall-ID eller mallversionsnummer, ingen app-commit, ingen identifierare för den exakta SQL-funktionen vid körningen och ingen version av rapportberäkningen. Inställningarna i uttaget är en ögonblicksbild. Det finns ingen komplett avbildning per bokföringstidpunkt. Git och dagens migrationslista kan därför stödja rekonstruktion av koden, men kan inte ensamma identifiera exakt vilken version av hela behandlingskedjan som körde för A5. Uttagets rapporter är omräknade med kod vid uttagstillfället.

## Daterad historik över ändringar i behandlingen

Git-datum nedan kommer från respektive commit. Miljöbevis anges där det finns. Datum som ingår i migrationsfilernas namn är versionsnummer. Den lokala syntetiska stacken hade vid skrivskyddad kontroll 33 registrerade migrationer. Historiktabellen har `version`, `statements` och `name`, utan registrerad tillämpningstid per rad.

| Datum | Ändring och referens | Verifiering |
| --- | --- | --- |
| 2026-11-29 | `8d2543b`. Manuella utkast och validering, momsunderlag, verifikationsregistrering, direktbokföring, återföring, periodspärr, EU-tjänst och underlagslänk. Företagets avstängning och pilotgodkännande ingår. EU-regeln finns i migration `20261128160500` och dess underlagslänk i `20261129011941`. | Lokala prov och migrationer i läst historik. Ingen exakt lokal installationstid belagd för dessa rader. |
| 2026-11-29 | `9996495` / `20261129023730` och `4f7ed75` / `20261129134813`. Skärpta databaskrav för periodlås och EU-bokföring, avstängningsspärr för återföringspar, låsordning vid sparande och granskning samt kundåtkomst vid underlagskoppling. | Riktade lokala prov och migrationer i läst lokal historik. |
| 2026-11-29 | `296d02b`. Återför historiska migrationer och bevarar äldre poster av typerna `opening_balance` och `correction_entry`. Rättar kompatibiliteten för periodlåsfunktionen. | Uppgradering från fylld syntetisk databas samt dokumenterad staginguppgradering till 30 migrationer. |
| 2026-11-30 | `cd49f77` och `006e83f` / `20261130124518`, `20261130125358`, `20261130131217`. Flexibelt första år, momsstart separat från första räkenskapsdag, verifierad Preview för EU och lokalt utkast från bankrad utan automatisk matchning. | Migrationerna finns i aktuell lokal historik. Staginguppgraderingen till 33 migrationer och rapportdatum är dokumenterade. Bankflödet verifierades lokalt. |
| 2026-11-30 | `ad63a93`. EU-mallen beräknar fyra föreslagna rader. Momsrutorna 21, 30 och 48 visar bidrag per rad med verifikationslänk. | Lokalt A5 och separat syntetiskt Previewprov. A5 kan knytas till sparade rader och regelversion 1, medan den exakta körande app-commiten saknas i posten. |
| 2026-11-30 | `ff725cd` / `20261130195118`. Befintligt uppladdat original kan knytas till vanligt svenskt manuellt utkast. | Syntetiskt Previewprov med privatbetalt inköp efter staginguppgradering till 34 migrationer. Migrationen saknas i den aktuella lokala A5-källans 33 registrerade migrationer. |

Verifieringarna och referenserna till staging finns i [implementationsstatusen](implementation-status.md). Historiken gäller utveckling och syntetiska miljöer.

## Uttag och löpande förvaltning

1. Identifiera företaget med namn och UUID. Använd en skrivskyddad fråga med uttryckligt företagsfilter per tabell. Ta ut verifikationsregister, konteringsrader, kontoplan och inställningar samt dokumentrelationer, affärshändelser, utkast, rättelselänkar och tillgängliga revisionshändelser.
2. Kör Hubbens rapportberäkningar på de uttagna raderna. Spara huvudbok, resultat, balans och momsunderlag som JSON med period och beloppsenhet. Registrera versionen av rapportkoden vid uttaget.
3. Hämta originalen via Storage-API:t med utsedd operatörs åtkomst. Kontrollera företagets prefix. Spara filerna bredvid ett manifest med dokument-ID, verifikations-ID, storlek och SHA-256. Paketera aldrig åtkomstnycklar eller tidsbegränsade länkar.
4. Läs paketet utanför Hubben. Följ minst en post mellan register, original och rapport, kontrollera kontrollsummor samt att andra företags rader och filer saknas. Provet gav fem verifikationer, 15 konteringsrader, två original och 15 revisionshändelser. [Uttagsprovet](pilotbeslut-2026-11-28.md#lokalt-uttagsprov-för-ett-företag)

Vid en ändring ska ansvarig dokumentera regelns tidigare och nya version, ändrad validering, kontering eller rapporteffekt samt vilka företag, datum och poster som kan beröras. Knyt ändringen till commit, migration, konfiguration och verifiering. Vid införande registreras dessutom faktisk tid med tidszon, målmiljö, driftsättnings-ID, tillämpade migrationer, ansvarig och syntetiskt kontrollutfall. Bevara den tidigare dokumentversionen och bevisen och länka dem till nästa uttag. Om en tidigare rapport behöver återskapas, använd den dokumenterade regel- och rapportversionen med originalets urval och inställningar.

Inför skarp pilot behövs en utsedd ansvarig och en verifierad införandelogg i vald miljö. För exakt spårbarhet per post behövs en beständig koppling mellan utkast, verifikation och den aktiva regel-/releaseregistreringen, eller en lika spårbar koppling via verifierad körhistorik. Denna version dokumenterar glappet för A5.
