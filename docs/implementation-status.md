# Implementeringsstatus: Hub-omstrukturering

Senast uppdaterad 2026-12-09

## Ekonomiguider och verifiering inför Preview 2026-12-09

- Startsidan skiljer den syntetiska Hub-förhandsversionen från planerad redovisningsverksamhet. Se Hubben är huvudåtgärd och Läs om redovisning leder till det faktiska upplägget. Befintlig produktbild och navigation behölls. Verifierat i Chrome vid 1366 × 768 och 390 × 844. Den faktiska bokföringsöversikten hade mobilmeny och 390 px innehållsbredd. Ny verifikation och hela Återstår för perioden syntes på första skärmen och en separat mobilbild sparades.
- Tre omskrivna utkast har direktsvar, räkneexempel och primärkällor. De två äldre guiderna väntar på beslut och sakgranskning. De fem adresserna följer samma publiceringskontroll, utan en publik kodreserv för de äldre utkasten. Relaterade länkar visas när målguiden är publik. Lokalt HTML-prov kontrollerade verklig guidebrödtext, 404 före publicering, framtida och passerat schema, metadata, guideindex, sitemap och villkorade länkar. [Sexveckorsplan och granskningsstatus](ekonomiguider/publiceringsplan.md).
- Före publicering mättes 12 neutrala frågor fördelade på Gemini och ChatGPT. Ingen länk till den egna domänen visades. Fyra omnämnanden i ChatGPT var riktade till Altura Nova som mottagare och redovisas som kontokontext. [Mätprotokoll och full baslinje](ekonomiguider/ai-synlighet.md).
- Det ordinarie `npm run build` med Next.js 16.2.11/Turbopack passerade för koden i `8820d87` i en ren checkout efter `npm ci`. `node_modules` var en riktig katalog. Byggets typkontroll, riktad lint och två befintliga SEO-tester passerade. Bokföringslogiken lämnades orörd. Preview har inte driftsatts och marknadsredaktörens behörighet i målmiljön återstår att bekräfta.

## Ekonomiinriktad webb och guider 2026-12-08

- Publika huvudval är Redovisning, Hubben och Ekonomiguider. Redovisning behåller `/tjanster/redovisning`, Hubben får den publika adressen `/hubben`, guideindexet behåller `/blogg` och två äldre ekonomiguider återställs. Den [redaktionella planen](ekonomiguider/publiceringsplan.md) innehåller URL-inventering, sex veckors planering, tre utkast för sakgranskning och publiceringsrutinen.
- Startsidan och den publika Hub-sidan visar utsnitt från verifikation A2 i det isolerade syntetiska företaget Studio Exempel. Den visar länken till ett fiktivt originalunderlag. Mobilen laddar ett eget, tätare utsnitt. Bokföringsöversikten har rubriken Bokföring och en separat förhandsmärkning. Ljus Nova är standard och Grafit kunde förhandsvisas utan att spara.
- Chrome-provet vid 1366 × 768 och 390 × 844 visade att huvudnavigation och produktbild fungerar i båda formaten. Ingen sidscrollning uppstod på startsidan eller i bokföringsöversikten. Aktiv meny, helradshover, pilrörelse, tangentbordsfokus och Escape i mobilmenyn verifierades. CSS-regeln för minskad rörelse behölls.
- Lokalt HTTP-prov verifierade åtta kanoniska titlar och metabeskrivningar, tre 308-svar, äldre rådgivningsadress som 404 och ekonomisitemap. Ett syntetiskt utkast, en framtida schemalagd post och en post från annat webbplatsomfång saknades i guideindex, artikelvy och sitemap. En passerad publiceringstid gav automatiskt 200 och uppdaterade båda listorna. Inga nya guider lades in i extern miljö.
- Typkontroll och riktad lint passerade. Produktionsbygget passerade med webpack i den isolerade kopian. Turbopack stannade på kopians symlänkade `node_modules`. Bokföringslogiken var oförändrad. Före webbpublicering behöver tjänstebeskrivningen och sakgranskningen godkännas samt marknadsredaktörens åtkomst bekräftas.

## Lokalt designprov för startsidan och bokföringsöversikten 2026-12-08

- Startsidan behåller webbstudions erbjudande och huvudsakliga kontaktväg. Ett beskuret exempel från den lokala Hubben visar en förhandsversion med syntetiska data.
- Hubben använder en ljus Nova-meny med bläckindigo som standard. Grafit finns kvar i temaväljaren. Bokföringsöversikten visar Ny verifikation, vald period och hela Återstår för perioden utan scrollning i Chrome vid 1366 × 768 och 390 × 844. Ingen horisontell scrollning uppstod vid 390 px.
- I Chrome verifierades aktiv Hub-länk, indigo som synligt tabbfokus, ljus indigo vid menyhover och 3 px pilrörelse. Mobilmenyn kunde öppnas med Enter och stängas med Escape, som flyttade fokus tillbaka till menyknappen. Rörelse stängs av i CSS för minskad rörelse. Kontrast enligt WCAG-beräkningen är 10,25:1 för vitt mot huvudaccenten, 14,38:1 för grafit mot varmvit, och 8,52:1 för indigo mot den ljusa hoverfärgen.
- Riktad lint och typkontroll passerade. Ändringen omfattar presentation och navigation. Bokföringslogik, databasschema och driftmiljöer berördes inte.

## Kundfaktura och hel inbetalning för AB 2026-12-08

- **Flöde.** Piloten använder Hubbens befintliga fakturautkast, fakturanummer och PDF. Från en slutförd svensk faktura i SEK med 25 procent moms skapas ett separat konteringsutkast för granskning. En senare hel inbetalning använder samma faktura-ID och går genom samma kö. Databasen sätter fakturans status Betald och sparar betalningsdatum i samma transaktion som betalningsverifikationen. Den gamla statusåtgärden och direkta databasskrivningar kan inte markera AB-fakturan som betald.
- **Lokalt Hub-prov.** Syntetisk AN-00001 slutfördes med PDF och bokfördes 20 april som A4 (`ee19f902-1a6f-4599-8419-14b50961709d`). Debet 1510 med 1 250 kr, kredit 3041 med 1 000 kr och kredit 2611 med 250 kr. Hela inbetalningen bokfördes 4 maj som A5 (`1d15358b-f485-48cc-b442-8231b1e8c133`), debet 1930 och kredit 1510 med 1 250 kr. Fakturan visade Betald efter bokföring och länkade till båda verifikationerna, som båda länkade tillbaka. Huvudboken visade 1 250 kr i kundfordran i april och 0 kr efter betalning.
- **Moms och uttag.** Rutorna 05 och 10 visade 1 000 kr respektive 250 kr för fakturaperioden, 0 kr i betalningsperioden och samma totalsummor för båda perioderna tillsammans. Företagsuttaget innehöll fakturan, båda händelserna och verifikationerna, konteringsraderna, rapporterna och revisionshändelserna. Fakturans PDF kunde läsas från Storage och dess SHA-256 matchade. Ett annat syntetiskt företag nekades fakturan, verifikationerna, konteringsraderna och den privata PDF-filen.
- **Kontroller.** Identiska omförsök returnerade befintligt utkast eller verifikation. Ändrat betalningsdatum med redan sparat utkast nekades. Ett redan godkänt betalningsutkast spärrades i en låst period och den misslyckade skrivningen lämnade fakturastatusen oförändrad. `20261208191610_ab_customer_invoice_payment.sql` registrerades som nummer 37 i den isolerade lokala kedjan. 71 riktade databaskontroller, 16 projekttester, typkontroll och riktad lint passerade.
- **Senare etapper.** Delinbetalningar, kreditfakturor och rättelser, andra momssatser och valutor samt matchning mot kontoutdrag ligger utanför detta prov.

## Leverantörsfaktura och hel betalning för AB 2026-12-08

- **Flöde.** Ett aktivt, momsregistrerat AB med faktureringsmetoden och uttryckligt plattformsgodkännande kan välja ett befintligt original, ange leverantör och fakturanummer och lämna en svensk faktura med 25 procent avdragsgill moms för granskning. Konton, datum, behörighet, underlagsåtkomst och aktiv pilot kontrolleras i databasen. En hel betalning via 1930 registreras från fakturans verifikation och går genom samma granskning. Fakturans status härleds från betalningens bokförda verifikation.
- **Lokalt Hub-prov.** Faktura LF-2026-001 bokfördes 20 april som A2 (`c4419766-c059-46c1-bf27-1ef802740721`), debet 5460 med 1 000 kr och 2641 med 250 kr samt kredit 2440 med 1 250 kr. Fakturan visade Obetald även med sparat betalningsutkast. Betalningen bokfördes 4 maj som A3 (`846f7799-7004-429c-9cfa-aff9cab3fec2`), debet 2440 och kredit 1930 med 1 250 kr. Därefter visade A2 Betald. Verifikationerna länkade åt båda håll. Sparandet öppnade granskningskön med fakturans aprilperiod i ett separat utkastprov.
- **Rapporter och uttag.** Utgående skuld på 2440 var 1 250 kr i april och 0 kr efter betalningen. Både A2 och A3 gick att öppna från huvudboken. Ruta 48 visade 250 kr för april, 0 kr för maj och 250 kr för hela urvalet. Det företagsavgränsade uttaget innehöll båda händelserna och verifikationerna, konteringsrader, rapportbelopp, revisionshändelser och originalet med matchande SHA-256. Ett annat företag nekades båda verifikationerna, konteringsraderna och den privata originalfilen.
- **Grindar.** Ett identiskt betalningsomförsök returnerade befintligt utkast och en ändrad begäran nekades. Ett redan godkänt betalningsutkast gick inte att bokföra efter låsning av perioden. `20261208154424_ab_supplier_invoice_payment.sql` registrerades som nummer 36 i den isolerade lokala kedjan. 51 riktade databaskontroller, 16 projekttester, typkontroll och riktad lint passerade.
- **Senare etapper.** Delbetalningar, kreditfakturor och rättelser, andra momssatser och valutor, bankmatchning av betalningen samt kundfaktura med betalning ligger utanför detta leverantörsflöde.

## Releasegenomgång 2026-12-07

Kodkandidaten `eb31c0a` matchar den lokala grenen, öppna draft-PR #2 och det senaste klara Preview-bygget `dpl_EomsoxTem1EujF2w2RPLoAAKbtfZ`. Den visuella översikten är verifierad i Preview och konteringsbordets summering är verifierad lokalt. Kodkandidaten bedöms redo att användas i ett skyddat driftprov efter målval och verifierad schemainstallation. Ingen extern miljö skapades eller ändrades.

I en ren Git-export passerade 153 projekttester, typkontroll, lint och Turbopack-produktionsbygge med fiktiv produktionsref och bokföringsflaggorna av. En separat appstart från samma export använde det lokala syntetiska projektet och båda skrivflaggorna av. Oinloggad åtkomst omdirigerades till login. Syntetiskt layoutprov var läsbart efter inloggning. Översikten visade förhandsläge utan länken till ny verifikation, direktbesök på registreringssidan saknade sparformulär och ett främmande företags A5 gav 404.

Skrivskyddade assertionsprov i den lokala syntetiska databasen visade läsåtkomst till eget företags fem verifikationer, nekad läsning från annat företag, att ägaren saknar INSERT för pilotgodkännandet och att grundinställningen varken återaktiverar ett avstängt företag eller initierar ett icke godkänt företag. Den lokala databasen hade 33 registrerade migrationer men redan installerad RPC för sista kvittokopplingsmigrationen. Testet att tillämpa migrationen i en subtransaktion stannade på den befintliga funktionen och lämnade historiken oförändrad. Ren installation av den fulla 34-filerskedjan bekräftas därför i det valda driftprovet. Tidigare stagingprov dokumenterade 34 registrerade efter uppgradering, och inga nya migrationsfiler tillkom från `ff725cd` till `eb31c0a`. Lokala bokförings-, uttags- och återställningsprov återanvändes.

Originalunderlag för 2026 är samlade och inga tidigare bokföringsposter ska flyttas enligt Altura Nova. Redovisningskälla och driftmål är fortfarande öppna. [Körplan och beslut](pilotbeslut-2026-11-28.md#körplan-för-första-driftprovet)

## Systemdokumentation och förändringshistorik

Första versionen följer syntetiska Workspace A5 från dokument till utkast, granskning, verifikation, rapporter och uttag. Regelbeteckningen `manual_journal_entry` version 1 finns på utkastet och verifikationen. Affärshändelsen lagrar momsklassning version 1. Uttaget innehåller skapande, underlagskoppling och godkännande som separata revisionshändelser. Bokföringen beläggs av verifikationsraden och postade statusfält. Git och den lokala migrationslistan belägger inte exakt körande mall-, app- och rapportversion vid bokföringen. Dokumentet anger vilka bevis som ska sparas vid framtida införanden. [Systemdokumentation](hub-systemdokumentation.md)

## Lokalt företagsavgränsat uttagsprov

Ett skrivskyddat uttag för Syntetisk räkenskapsstart gav fem verifikationer, 15 konteringsrader, huvudbok, resultat- och balansrapport, momsunderlag, två original och 15 revisionshändelser. A5 följdes via samma verifikations-ID till huvudbokens fyra rader, Workspace-originalet och 153,00 kr i ruta 21 samt 38,25 kr vardera i 30 och 48. Paketet lästes utanför Hubben, kontrollsummorna passerade och andra företags rader följde inte med. Systemdokumentation och daterad ändringshistorik finns i första version. Införandebevis från drift återstår. Altura Novas redovisningskälla för 2026 och Hubbens produktionsmål är öppna beslut. [Rutin och provutfall](pilotbeslut-2026-11-28.md#lokalt-uttagsprov-för-ett-företag)

## Beslutsunderlag inför första skarpa pilot

Pilotbeslutet innehåller nu verifierade funktioner, grindar före första skarpa verifikationen och separata beslut inför momsredovisning och bokslut. Uttagsbedömningen återanvände de lokala syntetiska proven för kvitto, verifikation, huvudbok, moms och återläsning. Koden granskades för befintliga uttagsfunktioner. Original kan hämtas och rapporterna läsas, och ett samlat läsbart företagsuttag med tillgänglig behandlingshistorik har provats lokalt. Första beslutet är produktionsmål och redovisningskälla för 2026. Inga nya poster eller driftändringar gjordes. [Pilotbeslut och uttagsbedömning](pilotbeslut-2026-11-28.md)

## Avslutad UI-etapp och nästa steg

Bokföringsöversikten (`c5d232b`) och summeringsåterkopplingen i konteringsbordet (`eb31c0a`) är klara för denna etapp. I Preview för `eb31c0a` verifierades den stylade översikten vid 1366 × 768. Vald period och hela **Återstår för perioden** syntes utan scrollning. Lokalt verifierades **Ny verifikation**, tomlägets vägledning och ett öres differens åt båda håll. Det lokala kedjeprovet bekräftade även sparande och återfinnande i rätt period. Den visuella Preview-kontrollen av knappen och konteringsbordet följer med till nästa prov med aktivt syntetiskt testföretag. Företagsstatus ändrades inte och PR #2 ligger kvar som utkast. [Preview](https://mitt-foretag-ogci912v0-albins-projects-f227b45c.vercel.app/hub/bokforing)

Detta avslutar förbättringen av arbetsytans skal och den del av konteringsbordet som gäller summering, inom produktrevisionens etapper 1 och 2. Den bredare konteringsetappen har kvarstående acceptanspunkter, bland annat visuell Preview-kontroll, balansåtgärd och en fullständig tangentbordsgenomgång. Register, underlagslänkar och en begränsad rättelseväg finns redan från etapp 3. Kärnrapporter och flera moms- och avstämningsdelar finns också, med bankavstämning och aktiv periodlåsning fortsatt lokalt. Bokslut har enskilda syntetiska delprov. Hela bokslutsflödet återstår.

Nästa uppgift enligt **Nästa konkreta steg** nedan är att ta ställning till [pilotbeslutet](pilotbeslut-2026-11-28.md) och dokumentera kvarstående verksamhetsbeslut och grindkontroller. Därefter följer de öppna arkitekturbesluten före bredare omstrukturering. [Färdplanen](product-vision-and-roadmap.md) och den lokala produktrevisionen behåller sina respektive etappordningar.

Altura Nova är första driftprovet inom den föreslagna pilotramen för enskild firma med bokslutsmetoden och SEK. Långsiktigt ska Hubben stödja bokföring oavsett svensk företagsform. Det tekniskt verifierade EU-flödet i staging behöver ett separat verksamhetsbeslut före skarp användning.

## Bokföringsöversiktens arbetsyta

Periodväljaren visar vald period och status direkt under rubriken i **Återstår för perioden**. **Ny verifikation** är huvudåtgärd för användare som kan skapa utkast. Arbetskön och de senaste verifikationerna visas före konteringsförhandsvisningen och periodtabellen. Grundinställningens text beskriver det flexibla första räkenskapsåret. Informationen om EU-mallen följer miljöspärren och företagets separata godkännande. Periodurval, länkar och periodlåsets villkor använder befintlig logik.

Typkontroll, riktad lint och 12 riktade tester för rapporter och miljövillkor passerade. I isolerad lokal Hub med syntetiska data syntes Ny verifikation, vald period med status och hela checklistan utan scrollning vid 1366 × 768 och 390 × 844. Vid 320 × 720 låg samma innehåll först och utan sidscrollning, med vertikal scrollning till de nedre kontrollerna.

## Summering i Ny verifikation

Summeringsraden ger vägledning i tomläget och visar differens och saknad sida i svenska kronor. Balans visas när konteringsraderna är giltiga. Vid ogiltigt belopp hänvisar summeringen till radfelet. Sparandet använder samma befintliga radvalidering.

I den isolerade lokala Hubben bekräftades tomläget, 0,01 kr saknas i kredit, 0,01 kr saknas i debet, balanserade rader och radfel för ogiltigt belopp. Inga utkast sparades. Typkontroll, riktad lint och 21 riktade projekttester passerade.

I ett separat lokalt kedjeprov öppnades Ny verifikation från bokföringsöversikten med december 2026 vald. Kredit ändrades från 9,99 till 10,00 kr efter meddelandet om ett öre. Det sparade utkastet visades som Behöver granskas via Återstår för perioden med decemberurvalet kvar. Utkastet bokfördes inte.

## Underlag till manuellt svenskt konteringsutkast

Det manuella konteringsbordet visar det befintliga underlagsvalet även för vanliga svenska utkast när dokumenthantering är aktiv. Konton och momsklassning väljs fortfarande manuellt. Sparandet återanvänder den gemensamma databaskontrollen för behörighet i aktivt företag, kundåtkomst och skydd av befintliga kopplingar. EU- och bankutkast använder sina befintliga sparvägar. [Migration](../supabase/migrations/20261130195118_manual_journal_document_link.sql)

I den isolerade lokala Hubben gick ett syntetiskt kvitto att välja. Via den nya sparfunktionen, godkännande och bokföring blev det privatbetalda inköpet **A1** med 100 kr i debet på 5460, 25 kr i debet på 2641 och 125 kr i kredit på 2018. A1 saknade rader på 1930, gav 25 kr i ruta 48 och länkade till kvittot i båda riktningarna. Databasen nekade underlaget från ett annat företag och ett försök att koppla det använda kvittot till ett nytt utkast. Ett identiskt omförsök återanvände samma utkast. 14 riktade projekttester, typkontroll och riktad lint passerade.

## Verifikationsstatus, originalunderlag och återföring

Verifikationsvyn visar **Bokförd** separat från originalperiodens status och samlar det länkade originalunderlaget vid verifikationens uppgifter. För en tillåten hel återföring föreslår vyn första giltiga datum enligt befintliga periodregler och visar de spegelvända konteringsraderna före sparandet. För övriga verifikationer visas orsaken till att återföring saknas. Rättelseutkastet sparas genom befintlig serveråtgärd och granskningskö.

I den isolerade lokala Hubben visade den manuella, momsfria **A1** först öppen och sedan låst aprilperiod, med status **Bokförd** i båda lägen. Efter låset föreslogs 1 maj. Formuläret sparade ett utkast med valt datum 3 maj. Konton, radtexter, belopp, ordning och debet- och kreditsidor matchade förhandsvisningen. Originalet visade sedan länken till det befintliga utkastet. **A2** med EU-moms visade momsspärren och databasen avvisade återföringsförsöket. Den namngivna underlagslänken öppnade rätt dokument och hämtad originalfil matchade den uppladdade syntetiska filen. 20 riktade projekttester, typkontroll och riktad lint passerade.

## Återstår för perioden

Bokföringsöversikten visar en skrivskyddad kontroll nära periodlåset. Det tillämpade periodvalet styr öppna utkast, momsrapportens avvikelser och status för konto 1930. Länkarna tar med urvalet. Momsrapporten tillämpar fortfarande företagets första momsdag. Bankkontrollen följer den lokala miljöspärren och kräver ett kontoutdrag som täcker exakt den valda perioden. För ett befintligt utdrag används samma matchningar, bekräftade återföringspar och differenser som i avstämningsvyn.

I den isolerade lokala Hubben visade aprilperioden ett utkast, en bokförd momsavvikelse och **Kontoutdrag saknas**. Länkarna öppnade samma period i respektive vy. Momsunderlaget började den 6 april enligt företagsinställningen. Majs godkända men obokförda utkast visades bara i maj. April visade **Avstämning återstår** efter att ett kontoutdrag med omatchad bokförd rad lades till. Juni visade **Inget återstår** för 1930 först när ett kontoutdrag utan differens fanns. Låsvarningen visades i april och den befintliga databaskontrollen tillät låset och avvisade därefter godkännande av aprilutkastet. 17 riktade projekttester, typkontroll och riktad lint passerade.

## Förbered kontering från bankrad

I den lokala avstämningen för konto 1930 öppnar **Förbered kontering** det manuella konteringsbordet för en omatchad rad utan bokförd matchningskandidat. Bankdatum, banktext och 1930-raden förifylls. Uttag ligger i kredit och insättningar i debet. Användaren väljer motkonto, momsklassning och vid behov ett uppladdat underlag. Först vid sparande skapas utkastet.

Databasen validerar aktivt företag, öppen period, bokföringsbehörighet, bankradens belopp och sida samt matchningsstatus. Bankutkast kräver granskning. Den bokförda verifikationen länkar tillbaka till bankraden där användaren väljer och bekräftar matchningen separat. [Migration](../supabase/migrations/20261130131217_prepare_bank_transaction_draft.sql)

I den isolerade lokala stacken verifierades förifyllning för uttag och insättning i Hub-vyn. Avbrott lämnade insättningen orörd och skapade inget utkast. Uttaget sparades, granskades och bokfördes via de lokala RPC:erna. Hub-vyn visade länken tillbaka till rätt bankrad, och matchningen registrerades först vid den uttryckliga matchningsåtgärden. Ett andra prov verifierade underlagslänken. Omförsök återanvände utkastet och sparförsök för ett annat företag respektive en redan matchad rad avvisades. Typkontroll, riktad lint och 12 riktade projekttester passerade.

## Konteringsmall för EU-tjänster och rader bakom momsbelopp

**EU-tjänst 25 %** i det manuella konteringsbordet låter användaren välja underlag, ange fakturabelopp och välja kostnads- och betalkonto. Mallen fyller fyra redigerbara konteringsrader för en fullt betald tjänst med full avdragsrätt. Sparandet använder befintlig servervalidering, underlagskoppling och granskningskö. **Visa rader** i ruta 21, 30 och 48 visar bidrag per konteringsrad före avrundning och länkar till verifikationen. Samma rader summeras i respektive ruta.

I den isolerade lokala Hubben bokfördes en syntetisk Workspace-faktura på 153 kr som **A5** efter sparande och godkännande i gränssnittet. Underlagslänken fanns på A5. Dagsurvalet visade A5 i alla tre rutorna med 153,00 kr i ruta 21 och 38,25 kr vardera i ruta 30 och 48. Den lokalt simulerade Preview-vyn visade mallen endast vid separat EU-godkännande. Produktionssimuleringen dolde mallen även med godkännande. Typkontroll, riktad lint och 20 projekttester passerade.

## Första räkenskapsår och momsperiod

Altura Novas bekräftade uppgifter är enskild firma, bokslutsmetoden, SEK, första räkenskapsår **5 april–31 december 2026**, årsvis moms och första momsdag **6 april 2026**. Grundinställningen tar nu emot räkenskapsårets start- och slutdatum samt ett uttryckligt momsperiodval. Det första året kan börja efter 1 januari och slutar 31 december. Första perioden slutar vid månadsskiftet i startmånaden. Det ordinarie räkenskapsåret börjar fortsatt i januari. [Migration](../supabase/migrations/20261130124518_flexible_first_accounting_year.sql)

I den isolerade syntetiska stacken `altura_fiscal_setup_617_local` sparade Hub-formuläret 5 april–31 december 2026 med årsvis moms och nio perioder. Första momsdag sparas separat i `company_accounting_settings.vat_first_day`. Värdet är valfritt och befintliga rader får inget datum automatiskt. Första uttryckliga värdet bevaras vid omförsök. [Migration för första momsdag](../supabase/migrations/20261130125358_first_vat_day.sql)

Samma syntetiska företag fick första momsdag 6 april 2026. Huvudboken öppnades från 5 april och visade den syntetiska posten med 25 kr ingående moms på 2641. Momsunderlaget öppnades från 6 april. Även länken från huvudboken med 5 april som begärt startdatum gav momsunderlag från 6 april. Aprilposten uteslöts. Workspace-köpet på 153 kr i samma företag gav 153,00 kr i ruta 21 och 38,25 kr i ruta 30 och 48 före avrundning. Företag utan första momsdag använder fortsatt rapportens ordinarie datumurval. Jämförelseföretagets inställningsrad var identisk efter provet.

### EU-krav i aktuell kod

Manuella EU-utkast kan registreras lokalt och i en verifierad Preview med datamiljön `test` och Supabase-URL för `jtposcdefsmromnouald`. Formuläret kräver också aktiv bokföring och det separata företagsgodkännandet `eu_service_vat_approved`; underlagsval kräver dokumentflaggan. Hubben spärrar sparande och bokföring av EU-utkast i produktion. Databasen kontrollerar plattformsgodkännandet vid sparande och när verifikationsrader skapas. [Miljövillkoret](../src/lib/hub/runtime-environment.ts) · [Serveråtgärderna](../app/hub/accounting-actions.ts) · [Databasspärren](../supabase/migrations/20261129023730_enforce_pilot_write_permissions.sql)

I lokala Hub-processer med simulerade Preview- och produktionsvärden gick Supabase-anropen till samma lokala stack. Preview visade EU-val med godkännande och dolde dem utan godkännande. Produktionsvyn dolde valen även för det godkända företaget. Databasprovet nekade Workspace-utkastet utan godkännande och bokföringen efter återkallelse. Efter nytt godkännande gick samma Workspace-utkast att bokföra. Tio pgTAP-kontroller, 25 riktade projekttester, typkontroll och riktad lint passerade. Ingen extern staging- eller produktionsmiljö ändrades.

## Migrationskompatibilitet med Supabase-staging

Den skrivskyddade kontrollen av `jtposcdefsmromnouald` visade 13 versioner. Fyra återfördes oförändrade från Git-historiken: `20260825111757`, `20260825143000`, `20260827090000` och `20260827133000`. Den första filens SHA-256 matchade stagings sparade SQL. Övriga tre historikrader hade `statements = NULL`. Period- och specialutkastfunktionerna, tabellen `business_goals` och återkallad direkt exekveringsrätt till rättelsetriggern bekräftades i staging.

Periodlås ersätter augustifunktionen med `CREATE OR REPLACE`. Det nuvarande flödet kräver ägarroll, aktiv bokföring, separat plattformsgodkännande och en öppen period i samma företag. Periodraden sparar användare och tid och en revisionshändelse sparar periodens datum. Som i PR #2 kan ägaren låsa trots oavslutade utkast. Fortsatt godkännande och bokföring i den låsta perioden spärras.

Constrainten tillåter fortsatt historiska `opening_balance` och `correction_entry`. Befintliga bokförda rader och rättelselänkar bevaras. Befintliga utkast kan granskas och bokföras i öppen period. Företagsanvändare kan därefter skapa utkast via aktuella RPC:er. Exekveringsrätten för de äldre specialutkasten, manuella överlagringen och kontoaktiveringen återkallas så att de äldre funktionerna inte blir alternativa skrivvägar.

Den isolerade historikkopian installerade 13 migrationer, bokförde en syntetisk öppningsbalans som A1 och sparade ett äldre rättelseutkast före uppgraderingen. `db push --local --skip-vault --dry-run` listade 17 väntande migrationer. Den lokala uppgraderingen nådde 30 registrerade versioner. Det äldre rättelseutkastet kunde därefter godkännas och bokföras som A2 med rättelselänk till A1. En separat ren installation nådde också 30 versioner. Databas- och databaskontraktstesterna passerade på den rena installationen.

### CLI för en separat godkänd staginguppgradering

Kör från en ren checkout av granskad commit och bekräfta i Supabase Dashboard att projektet är `altura-nova-hub-staging` med ref `jtposcdefsmromnouald`. De två första kommandona är skrivskyddade. Jämför versionslistan mot den verifierade baslinjen och kontrollera att dry-run listar exakt 17 väntande filer i migrationsordning, från `20260922133620` till `20261129134813`. Båda marknadsmigrationerna ligger efter stagings senaste version `20260827133000`. Ordinarie uppgradering räcker.

```sh
supabase migration list --project-ref jtposcdefsmromnouald
supabase db push --project-ref jtposcdefsmromnouald --skip-vault --dry-run
supabase db push --project-ref jtposcdefsmromnouald --skip-vault
```

Det tredje kommandot kräver separat godkännande och en verifierad återställningspunkt för Postgres inklusive Auth och migrationshistorik samt privata Storage-filer. Vid avvikande mål eller migrationslista ska skrivningen vänta. [Återställningsrutinen](backup-and-restore.md)

## Uppgradering av fylld databas från `d158f51` till `4f7ed75`

**Migrationskedjan är redo för en draft-PR.** Provet kördes med Supabase CLI 2.114.0 i den separata lokala stacken `altura_upgrade_loztin_local` (databasport 60422). Alla data var syntetiska.

### Baslinje och migrationshistorik

1. Från Git-versionen `d158f51` kördes de nio Hub-migrationerna, därefter samma versions fristående `supabase/posts.sql` och till sist scope-migrationen `20260922133621` via CLI. Detta återskapade en installation där marknadstabellen fanns innan dess bas fick ett migrationsnummer. CLI registrerade tio migrationer. Den syntetiska seeden kompletterades med en namngiven redaktör, fyra artiklar och tre bokförda inköp med underlagskopplingar. Beta stängdes av efter sin bokföring.
2. Kontrollvärden sparades innan migrationskatalogen ersattes med filerna från `4f7ed75`. Ordinarie `supabase migration up --local` avbröt före första skrivningen med `LegacyMigrationMissingRemoteError`: `Found local migration files to be inserted before the last migration on remote database.` Historiken innehöll fortfarande tio rader. CLI pekade ut `20260922133620_create_marketing_posts.sql`.
3. Efter avstämning av samtliga 16 väntande filer kördes `supabase migration up --local --include-all` med testkatalogen som `--workdir`. Då kördes `20260922133620` först mot den befintliga tabellen, följd av de 15 novembermigrationerna. CLI hoppade över redan registrerade `20260922133621`. Alla tio ursprungliga historikrader var identiska efteråt. Slutläget var 26 registrerade versioner och en ny ordinarie körning gav noll väntande migrationer. Ingen historikreparation behövdes.

### Före och direkt efter uppgraderingen

| Kontroll | Verifierat utfall |
| --- | --- |
| Marknadsartiklar | Samma fyra fullständiga artikelrader, inklusive innehåll, status, scope och tidsstämplar. Både `altura_nova` och `legacy` hade en publicerad artikel och ett utkast. |
| Redaktörspolicy | Samma RLS-definition och samma resultat vid skrivprov som rullades tillbaka. Anonym och vanlig medlem såg endast den publicerade Altura Nova-artikeln. Medlemmen nekades att skapa och kunde ändra noll rader. Redaktören kunde läsa och ändra båda Altura Nova-raderna och skapa en ny, samt ändra noll legacy-rader. |
| Tabellprivilegier | Basmigrationen tog bort `TRUNCATE`, `REFERENCES` och `TRIGGER` på `posts` från `anon` och `authenticated`. Inga tabellprivilegier tillkom för rollerna. |
| Bokföring | Alfa hade A1 och A2 med nästa nummer 3. Beta hade B1 med nästa nummer 2. Alla sex konteringsrader var identiska. Saldona på 5460 och 1930 var +275/−275 kr i Alfa och +99/−99 kr i Beta. |
| Underlag | Alla tre verifikationer pekade på samma underlag och dokument som tidigare. Kontrollfrågan följde även affärshändelsens och underlagets hänvisningar tillbaka samt det bokförda utkastets ID. Provet omfattade databaslänkarna. |
| Företagsstatus | Alfa behöll aktiv bokföring och Beta förblev avstängt. Godkännandetabellen för första aktivering var tom. De nya separata godkännandena för periodlås och EU-bokföring var av för båda företagen. |

Efter jämförelsen sparades, underlagskopplades, godkändes och bokfördes ett nytt inköp på 50 kr via de uppgraderade RPC:erna som Alfas autentiserade ägare. Det fick **A3**. Alfas räknare gick till 4 och Betas stod kvar på 2. Alla tidigare verifikationer, konteringsrader och underlagskopplingar fanns kvar.

Lokala kontrollfiler och körloggar sparades i `/private/tmp/altura-upgrade-lozTiN/evidence/`. `before-controls.json` och `after-controls.json` var byteidentiska. Båda hade SHA-256 `0e68ab00a7d8a457c0ff3be45bcb879125add34c6e427c8cfb3a1eb3ae98b4c0`. Behörighetsproven och tabellprivilegierna sparades separat.

## Samtidiga utkast och kundåtkomst till underlag 2026-11-29

Rättelsen verifierades mot `9996495` i den isolerade syntetiska stacken `altura_git_review_zor2ud_local`. En ny migration låser den öppna periodraden och därefter företagets aktiva inställningsrad med `FOR SHARE`. Låsen hålls till transaktionens slut. Kontrollen gäller manuella utkast, det äldre utkastflödet och godkännande. Vid avslag rullas hela skrivningen tillbaka. [Migration](../supabase/migrations/20261129134813_serialize_draft_checks_and_scope_document_claims.sql)

| Två samtidiga databastransaktioner | Före rättelsen | Efter rättelsen |
| --- | --- | --- |
| Avstängning följd av försök att spara manuellt eller äldre utkast | Båda skrivningarna passerade | Båda väntade på commit och avvisades |
| Periodlås följt av samma sparförsök | Båda skrivningarna passerade | Båda väntade på commit och avvisades |
| Godkännande medan avstängning eller periodlåsning pågick | Avstängningen stoppade godkännandet. Periodlåset släppte igenom det. | Båda försöken väntade på commit och avvisades. Utkastet förblev ogranskat. |
| Aktivt företag och öppen period | Båda utkasttyperna sparades och godkännandet lyckades | Samma utfall |

PostgreSQL:s isolationstestare verifierade alla sju transaktionsordningarna mot förväntat utfall. I vart och ett av de sex avslagsfallen fanns bara provets ursprungliga händelse och utkast kvar. [Testspecifikation](../supabase/isolation/specs/draft_window.spec)

Det gemensamma skyddet för underlagskoppling kontrollerar nu dokumentets kund med `can_access_customer`. Det äldre flödets andra RPC kontrollerar också den som slutför kopplingen. Före rättelsen kunde en medlem reservera en otilldelad kunds underlag och slutföra en annan användares reservation. Efter rättelsen nekades medlemmen i både det äldre flödet och EU-flödet. Proven visade att inget av de nekade sparförsöken lämnade en reservation. Samma två underlag kunde sedan kopplas av behöriga användare och båda länkarna till affärshändelserna stämde. Fyra riktade pgTAP-filer gav 78 godkända kontroller. Även 17 projekttester av databaskontraktet passerade. [Underlagsprov](../supabase/tests/bookkeeping_document_access.test.sql)

Uppgraderingsprovet som följde på denna rättelse redovisas överst i dokumentet.

## Rättelser efter Git-granskningen 2026-11-29

- **Marknadsredaktörer.** Standardpolicyn ger redaktören läs-, skapande- och ändringsrätt inom `altura_nova`. Den publika läsningen av publicerade och förfallna schemalagda artiklar följer befintlig policy. En betrodd operatör ger redaktörsrätt i marknadsprojektets Supabase Auth genom att sätta `app_metadata.marketing_editor` till det booleska värdet `true`. Företagsroll eller användarredigerad metadata ger ingen sådan rätt. En ändrad tilldelning får genomslag när en ny åtkomsttoken utfärdas. Installationer med egen redaktörspolicy behåller sin behörighetsmodell.
- **Migrationshistorik.** Granskningsstacken hade alla 24 tidigare migrationer registrerade. Den nya migrationen tar bort den kända generella skrivpolicyn när den matchar originaldefinitionen. För installationer som ännu ska köra den äldre marknadsbasen har dess policyersättning tagits bort. Det fristående marknadsskriptet använder samma redaktörsregler. En kundanpassad policy som redan har skrivits över behöver återhämtas från tidigare DDL eller backup. [Rättelsemigration](../supabase/migrations/20261129023730_enforce_pilot_write_permissions.sql)
- **Periodlås och EU-bokföring.** Efter grundinställningen ger plattformsoperatören ett separat godkännande per funktion och företag. Uppdatera exakt företagets rad i `company_accounting_settings` med betrodd `service_role` och verifiera det returnerade värdet för `period_lock_approved` eller `eu_service_vat_approved`. Båda börjar som `false` även för tidigare aktiva företag. Sätt respektive flagga till `false` för att återkalla den. Databasen kontrollerar godkännandet vid periodlås, vid sparande av EU-rader och när verifikationsraderna skrivs vid granskad eller direkt bokföring. Den lokala Hubben visar respektive val när företaget har godkänts.
- **Bankavstämning.** Bekräfta och ångra återföringspar kräver aktiv bokföring. Båda operationerna tar ett delat radlås på företagets inställningar som hålls tills transaktionen avslutas.
- **Riktad verifiering.** I den syntetiska `altura_git_review_zor2ud_local` passerade 56 pgTAP-kontroller, varav 29 i det nya provet. Det omfattade vanlig användare och redaktör, företagsspecifika godkännanden, EU-underlag, återkallelse mellan utkast och bokföring i båda bokföringsvägarna, periodlås och återföringspar. Ett separat transaktionsprov bevarade en snävare befintlig redaktörspolicy i båda installationsvägarna. 21 riktade projekttester, typkontroll och riktad lint passerade. [Databasprov](../supabase/tests/pilot_write_permissions.test.sql)
- **Öppet efter P1-commiten.** Granskningen identifierade även samtidig avstängning eller periodlås vid utkast och granskning, samt kundåtkomst i det äldre underlagsflödet. Dessa rättelser och det efterföljande uppgraderingsprovet redovisas ovan.

## Uppladdat underlag till manuellt EU-utkast 2026-11-29

- När en rad klassas som EU-tjänsteunderlag kan användaren välja en uppladdad fil från det aktiva företaget, med dokumentflödet påslaget i den lokala Hubben. Valet är frivilligt. Fakturan behöver inga förifyllda dokumentuppgifter för manuell kontering.
- Utkast, underlagskoppling och skydd av originalfilen sparas atomärt. Databasen kontrollerar företag och dokumentåtkomst. Befintliga kopplingar skyddas även mot en ny begäran via det äldre dokumentflödet. Samma begäran med samma fil återger samma utkast. A4:s underlagsrelation och länkar återanvänds. [Migration](../supabase/migrations/20261129011941_link_manual_eu_draft_document.sql)
- I den syntetiska återställningskopian sparades en ny Workspace-testfaktura via Hubbens serveråtgärd och bokfördes som A1 i ett nytt testföretag. Fakturan och verifikationen länkade åt båda håll och den signerade originallänken gav samma filinnehåll. Annat aktivt företag nekades åtkomst och kunde heller inte använda dokument-ID:t i ett utkast. Omförsök, byte av fil med samma sparnyckel och försök att skapa en dubbel koppling verifierades. Den äldre svenska kvittokedjan kontrollerades också.
- Dagsurvalet gav 153,00 i ruta 21, 38,25 vardera i ruta 30 och 48 samt 0,00 i ruta 49 före avrundning. 24 riktade projekttester, 38 pgTAP-kontroller, typkontroll och lint för berörda filer passerade.

## Leverantörsåterställning 2026-11-29

Den syntetiska Supabase-stagingmiljön i Stockholm är aktiv. Supabase listade
ingen fysisk backup och PITR var avstängt. Provet stannade före
kontrollposterna eftersom ingen återställningspunkt kunde väljas.
Produktionsplan och kostnadsgodkännande för ny målmiljö återstår.
[Planstöd och exakt körplan](backup-and-restore.md#kontroll-av-leverantörsåterställning-2026-11-29)

## Lokalt återställningsprov 2026-11-29

Databas och kvittofiler återställdes från den fristående syntetiska teststacken
till ett nytt lokalt projekt. Verifikationsnummer, rader, saldon, moms,
periodlås, pilotgodkännanden och aktiveringsstatus matchade. Det bokförda
kvittots originallänk fungerade i målappen och ett annat aktivt företag
spärrades. Alla fyra objekt matchade sitt SHA-256-manifest. Lokal
återställning till verifierad appåtkomst tog cirka 2 minuter och 20 sekunder.
105 pgTAP-kontroller och hela den lokala API-integrationen passerade.
Leverantörsåterställning och RPO/RTO för den avsedda driftmiljön återstår.
[Genomförda steg och driftkontroller](backup-and-restore.md#lokalt-återställningsprov-2026-11-29)

## Pilotgodkännande per företag 2026-11-29

Första bokföringsinitieringen kräver en rad för det aktuella företaget i `public.accounting_pilot_approvals`. Utan raden svarar databasen med `42501` innan den skapar inställningar, kontoplan, räkenskapsår, perioder eller revisionshändelse. Hubben visar **Företaget väntar på pilotgodkännande** tills raden finns. Ägare eller administratör kan därefter köra grundinställningen.

### Så ges godkännandet

En ansvarig Altura Nova-operatör med tillgång till den avsedda miljöns betrodda Supabase-`service_role` registrerar det godkända företagets UUID. Projektet har ingen separat plattformsadministratörsroll för Hubben. Använd den befintliga serverklienten med servicebehörighet för att lägga till raden, efter att företags-ID och pilotbeslut har verifierats.

```js
const { error } = await serviceClient
  .from("accounting_pilot_approvals")
  .insert({ organization_id: approvedOrganizationId });
if (error) throw error;
```

Databasen sparar godkännandetid och tillåter en rad per företag. Inloggade företagsmedlemmar får läsa godkännandet för sina egna företag. Företagets ägare och administratörer saknar skrivbehörighet till godkännandet. Godkännandet skapar ingen bokföring förrän behörig användare kör grundinställningen. Tidigare aktiva företag behåller sin status utan retroaktivt godkännande. Tidigare avstängda företag förblir avstängda även om ett pilotgodkännande registreras. [Migration](../supabase/migrations/20261129002521_require_accounting_pilot_approval.sql)

### Verifierat i den fristående testmiljön

- Migrationen applicerades i `altura_activation_fzilm3_local`. API-provet initierade ett godkänt syntetiskt företag. Ägaren och administratören i jämförelseföretaget nekades både egen tilldelning och initiering. Kontroller med servicebehörighet visade noll delposter i de fem berörda tabellerna. Efter plattformens godkännande kunde samma företag initieras.
- pgTAP verifierade att ett tidigare aktivt företag kan initiera ett räkenskapsår utan pilotgodkännande, och att ett tidigare avstängt företag förblir avstängt både med och utan godkännande.
- Autentiserade HTTP-prov mot produktionsbygget visade väntemeddelandet utan formulär, formuläret efter godkännande och bevarad läsåtkomst till en äldre verifikation i ett avstängt företag.
- Hela den lokala API-integrationen, 105 pgTAP-kontroller, 150 projekttester, typkontroll, lint och produktionsbygge passerade. Ändringarna ligger lokalt för granskning.

## Teknisk aktiveringskontroll 2026-11-29

**Besked: avvakta med skarp aktivering.** Företagsisolering, återkallelsespärrar, kvittokedja, EU-omförsök, rapportläsning och periodlås passerade i en ny lokal miljö. [Pilotbeslutet](pilotbeslut-2026-11-28.md) är fortfarande ett beslutsförslag.

### Miljö och kontroller

- Arbetskatalogens aktuella källor, inklusive ocommittade och ospårade filer, kopierades till `/private/tmp/altura-activation-fZiLM3`. Kopian fick egna miljövärden, projekt-ID `altura_activation_fzilm3_local`, API på 57421, databas på 57422 och Hub på 57430. Den använde syntetisk seed, egna användare och egna Docker-volymer. Inga anrop riktades mot pilotdatabasen med A1–A6 och decemberlåset, staging eller produktion.
- Alla 21 befintliga migrationer kördes från tom databas. Efter reproduktion av felen applicerades rättelsen som migration 22. CLI-historiken stämde med samtliga 22 filer. Slutprovet upprepades med ett nytt företagspar och en autentiserad ägarsession. Företag Alfa hade ID `9713eec7-158d-4e89-b739-500f89fb6cc3`, Beta `af364dc1-f5fb-475f-b17d-81f4ebf53fed`.
- Hela den lokala API-integrationen, 102 pgTAP-kontroller, 150 projekttester, typkontroll, lint och ordinarie produktionsbygge med Turbopack passerade. Hub-sidor, formuläråtgärder och signerad originallänk provades över lokal HTTP. Bokföring och omförsök provades också mot inloggade RPC:er. Supabase Security Advisors gav en varning om skrivpolicyn för den separata marknadstabellen `public.posts`.

Efter slutprovet stoppades granskningsstacken. Både databas- och lagringsvolymen finns kvar. För lokal granskning kan följande kommandon köras **från den separata testkopian**. Testkopians `audit.mjs reads` kan därefter köras med Node för att upprepa läskontrollerna med den syntetiska användaren.

```sh
cd /private/tmp/altura-activation-fZiLM3
node_modules/.bin/supabase start -x realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
npm run start -- --hostname 127.0.0.1 --port 57430
```

### Aktivering och återkallelse

| Åtgärd i Alfa | Observerat resultat |
| --- | --- |
| Ägaren kör grundinställningen i Hubben för kalenderåret 2026 | Alfa aktiverades. Samma ägares Beta hade fortsatt inga räkenskapsår, utkast, verifikationer eller rader. Försök att spara i Beta avvisades. |
| Tilldela och återkalla ägarens direktbokföringsrätt | Direktbokföring av eget utkast spärrades efter återkallelsen. Ägaren kunde fortfarande spara och godkänna för granskad bokföring. Integrationssviten verifierade också rollbyte, separata utförar- och godkännarfält samt samtidiga direktomförsök. |
| Stäng av företaget | Testadministratören satte `company_accounting_settings.accounting_enabled = false` på exakt Alfas rad och kontrollerade det returnerade värdet. Sparande av manuellt utkast, nytt godkännande, granskad bokföring, direktbokföring även med personlig tilldelning, lås av öppen period och upprepad grundinställning stoppades. |
| Läs efter företagsavstängning | Utkast behöll sina statusar. Ägaren kunde läsa arbetskön, bokförda verifikationer, kvitto och originalfil, huvudbok och samma momsbelopp. Verifikations- och dokumentlänkarna gav ingen åtkomst med Beta som aktivt företag. |

**Åtgärdade fel.** På den ursprungliga migrationskedjan kunde grundinställningen återaktivera ett uttryckligen avstängt företag. En ägare kunde också godkänna ett utkast och låsa en öppen period efter avstängningen. Migrationen skyddar en befintlig avstängd inställning vid ny initiering. Statusbyten till godkänt, bokfört eller låst kontrollerar och låser företagets inställningsrad i transaktionen. Hubben visar avstängningen och döljer motsvarande formulär. Fyra nya pgTAP-kontroller täcker regressionsfallen och läsning av det kvarvarande utkastet. [Migration](../supabase/migrations/20261128231337_guard_disabled_accounting.sql) · [Databastester](../supabase/tests/accounting_phase_c.test.sql)

### Verifikationer, underlag och rapporter

| Testföretagets verifikation | Huvudbok i SEK | Underlag och moms före avrundning |
| --- | --- | --- |
| A1, svenskt inköp 28 november | Debet 5460 100,00 och 2641 25,00. Kredit 1930 125,00. | Syntetiskt kvitto laddades upp, granskades och blev ett utkast via Hubben. Länkarna fungerade i båda riktningarna och den signerade länken återgav originalfilens innehåll. Dagsurvalet gav 25,00 i ruta 48 och −25,00 i ruta 49. |
| A2, EU-tjänst motsvarande pilotens A6, 2 november | Debet 4535 153,00 och 2645 38,25. Kredit 2614 38,25 och 1930 153,00. | Efter första köpet visade Hubben 153,00 i ruta 21, 38,25 vardera i ruta 30 och 48 samt 0,00 i ruta 49. Provet kördes före införandet av underlagskopplingen för manuella EU-utkast, så A2 visade ingen kvittolänk. |
| A3, ytterligare ett giltigt EU-utkast | Samma datum, belopp, beskrivning och rader som A2. | Två samtidiga postningsanrop och ett senare omförsök för A2:s utkast återgav samma verifikations-ID. Exakt en verifikation fanns för händelsen. Det andra utkastet fick eget ID och A3. Dagsurvalet efter båda köpen gav 306,00 / 76,50 / 76,50 / 0,00 i ruta 21 / 30 / 48 / 49. |

EU-kontona 4535, 2614 och 2645 lades till bara i testföretagets kontoplan. Huvudbokens bankkonto visade krediter på sammanlagt 431,00 kr och länkar till precis dessa tre verifikationer. Integrationsprovet kontrollerade även nummerserie per år, samtidiga separata nummer, aktiva konton, balansering och skrivskydd för bokförda poster.

### Periodlås och sent upptäckt post

Ägaren låste **november i testföretaget** via Hubben. Periodraden registrerade ägaren. Servern stoppade bokföring av ett tidigare godkänt utkast och godkännande av ett ogranskat utkast. Ett nytt manuellt utkast med novemberdatum stoppades redan vid sparandet. Ett sent syntetiskt novemberkvitto gick att ladda upp och spara dokumentuppgifter för. Nästa steg, att skapa bokföringsutkastet för den stängda perioden, avvisades. Underlaget var kvar utan affärshändelse. Antalet verifikationer var tre och samma rapportbelopp samt underlagslänkar kunde läsas efter låsningen.

Det finns inget ordinarie flöde för upplåsning eller för att flytta ett obokfört novemberutkast till en annan period. Återföring förutsätter en befintlig manuell originalverifikation utan moms. **Vilket datum och vilken period en sent upptäckt post ska få är en öppen redovisningsfråga.** Pilotbeslutet anger ingen hantering.

### Kvar före skarp aktivering

- **Styrd utrullning.** Databasen kräver nu uttryckligt pilotgodkännande före första aktivering. Utse operatör och fastställ besluts- och återkallelserutinen för den skarpa miljön. Företagsåterkallelse i provet krävde administrativ databasåtkomst. Personliga direktbokföringsrätter administreras separat.
- **Produktionslik verifiering.** Produktionsbygget kördes med lokal datamiljö. Periodlåsning är lokal. Manuell EU-inmatning har dessutom en spärr för verifierad Preview som provats med lokal simulering. Lokal återställning är verifierad. Drift-, återställnings- och felhanteringsflöden för den avsedda skarpa miljön återstår att godkänna. Den nuvarande återföringen täcker bara manuella original utan moms.
- **Redovisnings- och verksamhetsbeslut.** Bekräfta behörighetsmatris, rättelser och hanteringen av sena poster. Det bekräftade räkenskapsåret och årsvis moms går att registrera. Första momsdag behöver hanteras separat från räkenskapsdatumet. Den manuella EU-konteringens belopp och tekniska underlagskoppling är lokalt verifierade. Skarp EU-användning ligger utanför pilotförslaget och kräver en godkänd underlagsrutin och extern redovisningsgranskning. Redovisningsmässig och juridisk bedömning av kundlöftena återstår.

## Pilot för direktbokföring 2026-11-28

- Rätten är av som standard och gäller per namngiven ägare och företag. På Bokföring under Din åtkomst kan en aktuell ägare tilldela eller återkalla rätten för en ägare i samma företag, även sig själv. Databasen loggar uttryckliga tilldelningar och återkallelser och kontrollerar aktuell ägarroll och tilldelning vid bokföring. Medlemskap som tas bort eller upphör att vara ett ägarmedlemskap förlorar rätten. Ägarrollen kan tilldelas av en befintlig ägare i företaget.
- Piloten gäller aktiverad bokföring för enskild firma med kontantmetoden och SEK. Ägaren sparar först ett eget manuellt utkast och väljer sedan Bokför direkt i serie A i arbetskön. Det befintliga valet att godkänna och sedan bokföra finns kvar för utkast som ska granskas.
- Båda vägarna använder samma bokföringstransaktion med periodspärrar, balansering, kontovalidering och nummerserie. Direktbokföring loggar utföraren och lämnar godkännarfälten tomma. Granskad bokföring sparar den faktiska godkännaren. Piloten är avgränsad till den lokala testmiljön.
- **Kontroller.** Lokal API-integration passerade med samtidiga omförsök, återkallelse under aktiv session, rollbyte, företags- och utkastgränser, periodspärr, konto och båda revisionsspåren. Bokföringens 20 riktade pgTAP-kontroller, 145 projekttester, typkontroll, lint och Webpack-produktionsbygge passerade. Supabase Advisors rapporterade RLS-varningar för befintliga tabeller.
- **Öppen produktfråga.** Den manuella lokala piloten har särskild kontering och momsunderlag för fullt betalda EU-tjänster med full avdragsrätt, inklusive Workspace-fallet. Skarp användning för Altura Novas bokföring 2026 kräver separat beslut och extern redovisningsgranskning. Klassificeringen för svenska inköp och vanliga momsfria inköp är olämplig för dessa fakturor.

## Isolering av testföretag 2026-11-28

- pgTAP räknade sex kvarlämnade onboarding-företag tillsammans med de två avsedda seedföretagen. Integrationstestets gemensamma API-radering stoppades av skyddet för bokförda verifikationer och städfelet ignorerades.
- pgTAP kräver fortfarande exakt två seedföretag, identifierade med både fasta ID:n och organisationsnummer. På den lokala stacken städar integrationstestet bara företag som den aktuella körningen skapat. Den lokala städningen tar först bort körningens egna bokförda rader och verifikationer i samma transaktion. Städningen rapporterar fel.
- Hela pgTAP-sviten passerade med 98 av 98 kontroller. Två lokala integrationskörningar i följd passerade med exakt samma 29 företags-ID:n före och efter varje körning. Befintliga lokala företag, inklusive tidigare testrester, bevarades.

## Verifikationsregistrering och bokföringsgrund 2026-11-28

- Verifikationsregistret visar det aktiva företagets bokförda verifikationer med sökning, stabil sortering och 25 träffar per sida. Ny verifikation öppnar två tomma rader med företagets hela aktiva kontoplan, radtext, debet, kredit och uttrycklig momsklassning. Serie A används i denna etapp. Utkast går vidare till den befintliga granskningskön.
- Ogiltiga belopp ger radfel och ofullständig summering. Ett valideringsfel bevarar inmatningen. Desktopetiketterna kan döljas utan att fälten döljs. Tangentbordsfokus följer tillagd rad och flyttas till en kvarvarande rad vid borttagning.
- Migrationen `20261127212940_journal_registration.sql` anpassar unikheten till räknaren per företag, räkenskapsår och serie. Befintliga verifikationsnummer och räknare bevaras. En återanvänd sparbegäran med identiskt innehåll ger samma utkast. Annat innehåll med samma nyckel avvisas.
- Rapport och kontotransaktioner använder gemensamma datumgränser och läser hela urvalet i stabilt sorterade sidor. Verifikationsdetaljen hämtar också alla rader. Huvudboken använder dessutom tidigare bokförda rader till ingående saldo.
- **Databas och kod.** Migrationen applicerades i den isolerade lokala Supabase-stacken. Autentiserade integrationstester verifierade A1 i två år, A2 och A3 vid samtidiga separata bokföringar, omförsök vid sparande och bokföring, behörigheter och låst period. Konto 9731 låg efter de första 30. Dess 1 001 debetrader gav 10,01 kr i både huvudbok och kontodetalj. Hela verifikationen innehöll 1 002 rader och balanserade. 15 bokföringskontroller i pgTAP, 145 projekttester, typkontroll och riktad lint passerade.
- **Webbläsare.** I befintlig autentiserad Chrome-flik mot lokal Webpack registrerades, godkändes och bokfördes 20 rader som A2. Registret hittade A2 och öppnade alla 20 radtexter, med 100,00 kr på vardera sidan. Ogiltigt belopp, en differens på 0,01 kr, radfokus, desktop och 390 px mobilbredd kontrollerades. Efter byte till medlemsföretag B var registret tomt och direktlänken till A:s A2 gav 404.
- Webbläsarprovet kördes med `HUB_LOCAL_BUNDLER=webpack` i den isolerade arbetskopian. Den tidigare Turbopack-begränsningen kvarstår.

## Aktuell produktprioritering

Altura Nova Hub utvecklas med bokföring som huvudprogram. Målet är en trygg,
stegvis ekonomiarbetsyta för Altura Nova 2026 och senare för företag med
separat tilldelad åtkomst. Marknadswebbens erbjudande och priser ändras inte.
CRM, prospektering, fakturering, uppgifter, processer och integrationer finns
kvar som tillval och är inte behörighetskontroller.

## Genomförda etapper

- Gjorde Bokföring och Underlag till primära områden i Hub-navigeringen.
- Samlade befintliga sälj- och arbetsmoduler under den hopfällbara gruppen
  Tillval utan att flytta routes eller ändra data.
- Gjorde Översikt till en ekonomiarbetsyta med ingångar till bokföring och
  underlag. Den hämtar inte längre CRM-, faktura- eller uppgiftsdata.
- Visar bokföringsstatus endast när den befintliga bokföringsdatabasen är
  tillgänglig; annars visas ett ärligt tomläge utan saldon eller nyckeltal.
- Uppdaterade styrdokumenten och markerade den tidigare Hub-prioriteringen
  som historik.
- Lade till företagsväxling för användarens egna medlemskap. Det aktiva
  företaget lagras i en HTTP-only cookie men väljs alltid om från den
  inloggade användarens medlemskap på servern.
- Verifierar ett begärt företagsbyte med både `organization_id` och `user_id`
  innan cookie sätts. Ett administratörskonto får därmed ingen åtkomst till
  företag där det saknar medlemskap.
- Visar aktivt företag och befintligt öppet räkenskapsår i arbetsytan. När
  räkenskapsår inte är konfigurerat visas det uttryckligen.
- Genomför ett fullt sidbyte vid företagsbyte och varnar om att osparade
  formulär lämnas kvar, så klienttillstånd och utkast inte blandas mellan
  företag.
- Binder bokföringsformulär till företagets ID vid rendering. Om aktivt
  företag har ändrats i en annan flik avvisar serveråtgärden formuläret i
  stället för att spara dess innehåll i det nya företaget.
- Lade till en första avgränsad vy för direkt kontering: datum, beskrivning,
  sökbart konto från företagets kontoplan, rader för debet/kredit, exakta
  öresummor, differens och tillägg/borttag av rader. Vyn kan bara spara ett
  utkast när befintliga flaggor, kontoplan och räkenskapsår är aktiva.
- Förberedde migrationen
  `20261124120000_manual_bookkeeping_drafts.sql`. Den lägger en separat
  `save_manual_bookkeeping_draft`-RPC som återvaliderar medlemskap, konfiguration,
  öppen period, aktiva konton och balansering innan utkast och auditpost skapas.
  Manuell kontering bokför inte direkt och kräver fortsatt granskning.
- Färdigställde den manuella kedjan i arbetsytan: sparade utkast visar sina
  konteringsrader, behörig ägare/admin kan godkänna och bokföra dem, och en
  bokförd verifikation öppnas på en separat företagsavgränsad sida med sina
  rader och debet-/kredittotaler.
- Lade till löpande huvudbok, resultat- och balansrapport från enbart bokförda
  verifikationer. Rapporterna är företags- och datumavgränsade, länkar vidare
  till kontotransaktioner och verifikationer, och visar om ett konto saknar
  explicit kontoartsmappning. Ingående balans räknas från tillgänglig bokförd
  historik och får inte tolkas som noll när sådan historik saknas.
- Lade till `20261124135141_validate_manual_journal_posting.sql`. Vid själva
  bokföringen kontrollerar den att varje konto fortfarande är aktivt och
  tillhör rätt företag. Därmed kan ett utkast inte bokföras mot ett konto som
  har inaktiverats efter granskningen.
- Lade till `20260922133620_create_marketing_posts.sql` omedelbart före den
  befintliga marknadsmigrationen. Den skapar den saknade, avsedda
  `public.posts`-basen (tabell, index, uppdateringstrigger, RLS, begränsade
  grants) idempotent. Den historiska scope-migrationen lämnas orörd och
  fortsätter att sätta befintliga poster till `legacy` samt endast publicera
  schemalagda/publicerade Altura Nova-poster.

## Kontroller och begränsningar

- Ingen extern databas, extern miljö eller funktionsflagga har ändrats.
  En ny lokal/kommande migration har lagts till; den utökar inte befintliga
  postrader och begränsar strukturella tabellprivilegier för `posts`.
- Den befintliga bokföringssidan är fortsatt en begränsad förhandsversion;
  den stöder inte verklig bokföring utan separat granskning och aktivering.
- Rapporter, bokslut och företagsväxling har inte skapats som tomma sidor.
- Regelverk måste kontrolleras mot aktuella officiella källor och granskas av
  redovisnings- och juridisk kompetens när en faktisk regel implementeras.
- API/RLS-verifieringen kördes i en separat temporär kopia med enbart
  loopback, syntetiska användare och syntetisk data. Samma användare kunde
  läsa data och räkenskapsår i två medlemsföretag; ett tredje företag var
  osynligt. Obehörig läsning, direkt skrivning och manuellt konteringsutkast
  mot det tredje företaget avvisades.
- Direkta konteringens migration och `save_manual_bookkeeping_draft` kördes
  lokalt. Ett behörigt manuellt utkast sparades i aktivt medlemsföretag och
  samma RPC avvisade det obehöriga företaget.
- Bokförda verifikationer och rader saknar direkta skrivbehörigheter och
  skyddas även av oföränderlighetstriggers. Bokföringen använder ett fast
  idempotensnyckelmönster per utkast, så parallella omförsök återger samma
  verifikation i stället för att skapa en till.
- Den rena Hub-baslinjen saknade tidigare den historiska marknadsbloggtabellen
  `public.posts`, trots att `20260922133621_separate_altura_nova_marketing_posts.sql`
  förutsätter den. Den nya föregående migrationen löser beroendet utan att
  skriva om historiken eller hoppa över marknadsmigrationen. En separat,
  nyskapad lokal stack med syntetisk data har verifierat hela kedjan.

## Verifierat

- Manuell radtolkning avvisar ogiltigt kontoformat, tomma/tvetydiga rader och
  obalans samt bevarar exakt öreshantering.
- Statisk migrationskontroll bekräftar att den nya RPC:n innehåller serverkontroll
  av företagsbehörighet, räkenskapsperiod, kontoplan, balans och explicit grant.
- Full Node-testsvit (138 tester), TypeScript och ESLint passerar efter
  ändringen.
- En isolerad, ren lokal Supabase-stack applicerade samtliga migrationer,
  inklusive posts-bas och marknadsscope, och laddade syntetisk seed utan
  specialfall. Lokal pgTAP passerar (91 tester) och den syntetiska
  API/RLS-integrationssviten passerar efter företagsväxlings- och
  manuella-konteringstesterna.
- Direktkonteringens hela kedja har körts lokalt med syntetiska data:
  manuellt utkast, godkännande, parallell bokföring, läsning av två
  verifikationsrader och idempotent återspelning. Sviten avvisar även
  obehörig användare, otillgängligt/inaktiverat konto, låst period samt
  ändring eller radering av bokförda data. pgTAP passerar med 93 tester.
- Produktionsbygget inkluderar den skyddade verifikationsrouten.
- Rapportberäkningen har en oberoende syntetisk testbok med föregående period,
  datumgräns och rättande/senare poster; den kontrollerar att huvudbok,
  resultat och balans stämmer inbördes.
- En återanvändbar lokal browser-fixture har förberetts med slumpade,
  syntetiska inloggningsuppgifter i systemets tempkatalog och uttrycklig
  städning. Den körs endast när `supabase/.temp` saknar fjärrlänk. I den
  aktuella originalkatalogen finns en sådan länk, så seed och fixture stoppades
  korrekt innan någon browserkontroll kunde köras. Använd en isolerad kopia
  utan `.temp` vid lokala browserprov. Fixture-verktyget hör till provmiljön.

## Senaste lokala browserverifiering (2026-11-27)

- I en isolerad kopia utan hemligheter eller fjärrlänkning startade Hubben
  mot den befintliga loopback-Supabase-stacken med Webpack. Turbopack är
  fortsatt blockerad: dess CSS-importupplösning startar felaktigt i
  `/private/tmp` och hittar därför inte `tailwindcss` trots en lokal
  `node_modules`-katalog.
- En syntetisk ägare loggade in i browser-fixturen. I UI:t skapades 2026 års
  lokala bokföringsgrund med tolv öppna perioder och startkontoplan.
- Ett manuellt utkast på 125,00 kr (1930 debet, 3044 kredit, 2026-02-15)
  visades balanserat. Rapporterna var fortfarande tomma efter att utkastet
  sparats, vilket bekräftar att utkast inte påverkar rapporterna.
- Samma utkast godkändes och bokfördes med dubbelklick. Exakt en verifikation
  A1 skapades. Resultatrapport, balansrapport och huvudbok visade därefter
  125,00 kr enligt den oberoende förväntningen. Kontolänken gick vidare till
  transaktionen och vidare till den låsta verifikationen med två rader.
- Med juni som urval visade resultatrapporten 0,00 kr för perioden, medan
  balansrapporten visade 125,00 kr som ej omfört resultat hittills i året och
  huvudboken visade 125,00 kr som ingående och utgående saldo. Detta skiljer
  periodens resultat från årets ackumulerade resultat.
- Den lokala API/RLS-integrationssviten passerade i samma isolerade kopia;
  den täcker två medlemsföretag, ett obehörigt tredje, obehöriga läsningar och
  skrivningar, låst period samt parallell bokföring. Riktat presentationstest
  och TypeScript-kontroll passerade efter UI-rättningen. Produktionsbygget
  passerade också utanför sandlådan; den första sandlådekörningen blockerades
  enbart när Turbopack försökte binda en lokal intern port.
- Manuella utkast visas nu med etiketten “Manuell kontering” och sin sparade
  beskrivning, även för redan skapade utkast. Ingen migration behövdes för
  den rena presentationsrättningen.
- Browser-fixturen kan nu skapa två medlemsföretag och ett obehörigt tredje
  för samma syntetiska användare. En redan skapad fixture kan kompletteras
  idempotent med det lokala fixture-verktyget. Verktygets städning
  tar bort samtliga tre lokala testföretag.
- Den återstående UI-kontrollen kördes i samma isolerade kopia med
  `HUB_LOCAL_BUNDLER=webpack`. Användaren växlade från A till medlemsföretag B
  och såg B:s tomma bokföring utan räkenskapsår; vid återgång till A visades
  A:s räkenskapsår 2026 och dess enda bokförda verifikation igen. Det
  obehöriga C fanns inte i växlaren.
- Med B aktivt gav direktlänkar till A:s huvudbokskonto 3044 och verifikation
  A1 båda 404 utan rapport- eller verifikationsdata. Detta kompletterar
  integrationssvitens RLS-kontroll med autentiserad UI-kontroll.
- Vid 390 px var både rapporter och direktkontering utan synlig horisontell
  overflow. Tab nådde rapportfiltrets datumfält och manuell kontering i ordning
  Konto → Debet → Kredit; Return på rapportfiltret behöll det förväntade
  urvalet. Visningsporten återställdes efter kontrollen.
- Efter fixture- och statusuppdateringen passerade `node --check` för
  fixture-skriptet, `npm run typecheck` och `npm test` (140 tester).

## Kvarvarande begränsningar

- UI-verifieringen av företagsbyte, obehöriga direktlänkar, mobil layout och
  grundläggande tangentbordsflöde är klar med Webpack. Turbopacks
  CSS-importproblem och den tidigare minnesökningen är fortsatt ett separat,
  odiagnostiserat utvecklingsmiljöproblem och var uttryckligen utanför denna
  kontroll.

## Momsunderlag och momsrapport (2026-11-27)

- Migrationen `20261127165622_vat_reporting_foundation.sql` lägger till en
  frivillig men explicit momsklassning per verifikationsrad och bevarar den
  oföränderligt vid bokföring. Historiska rader ändras inte och räknas som
  okända tills de har kontrollerats; kontonummer används aldrig för att gissa
  moms.
- Första versionen omfattar endast bokförda verifikationer, aktivt företag och
  datumurval, med svensk inrikes 25-procentig försäljning och inköp. Underlaget
  visar beskattningsunderlag, utgående moms, avdragsgill ingående moms samt
  att betala/få tillbaka i exakta ören. Ofullständiga, blandade eller
  icke-stödda verifikationer visas med länk men utesluts ur summeringen.
- Preliminär Skatteverksmappning är dokumenterad och synlig i UI:t: ruta 05
  (svensk momspliktig försäljning exklusive moms), 10 (utgående 25 %), 48
  (avdragsgill ingående moms) och 49 (10 minus 48 inom den begränsade
  omfattningen). Varje ruta beräknas i hela kronor med ören som faller bort.
  Sidan är uttryckligen ett momsunderlag, aldrig deklarationsklar, och utför
  ingen inlämning, ombokning eller periodlåsning.
- Konfiguration av momsregistrering och redovisningsperiod i
  företagsinställningarna ingick inte i denna etapp.
- `npm run typecheck`, `npm test` (144 tester), syntaxkontroll av
  integrationssviten och diffkontroll passerar. De nya testerna räknar
  oberoende försäljning, inköp, rättelse, datumgränser, utkast, annat företag
  och avrundning i hela kronor.
- En ren lokal migration applicerades i den isolerade loopback-stacken och
  `npm run db:test:integration:local` passerade, inklusive behörighets- och
  företagsgränser. `db:test` har i den bevarade browser-fixturen en sedan
  tidigare fristående pgTAP-avvikelse: testet förväntar två syntetiska
  företag men fixture-stacken innehåller fyra. Inga testföretag eller data
  raderades för att dölja den avvikelsen.
- Momsvyn kontrollerades autentiserat med Webpack (`HUB_LOCAL_BUNDLER=webpack`):
  den visar aktivt företag och räkenskapsår, saknad inställningsbekräftelse,
  nollvärden samt den historiska omärkta verifikationen som utesluten och
  länkad. Positivt UI-fall med klassade momsbelopp täcks av integrationstest
  och domäntest men har ännu inte verifierats visuellt. Turbopack startades
  inte och dess kända CSS-/minnesbegränsning kvarstår separat.
- `supabase db advisors --local` gav befintliga prestandavarningar om
  permissiva/upprepade RLS-policyer samt en befintlig `posts`-varning. Den nya
  migrationen lägger inte till någon publik tabell eller Data-API-grant och
  dessa orelaterade policyer ändrades inte i momsetappen.

## Produktrevision och målarkitektur (2026-11-27)

- Ny funktionsutveckling är pausad tills målarkitekturen har granskats. Den
  fullständiga revisionen togs fram den 27 november.
- Revisionen omfattar skyddade Hub-routes, företagsväxling, navigation,
  komponentmönster, dokument- och bokföringsflöden, rapporter,
  åtkomstkedjan samt befintliga tillval. Den skiljer uttryckligen mellan
  verifierad bokförings-/behörighetsgrund och oimplementerade professionella
  arbetsytor.
- Huvudfynd: direkt kontering saknar ännu serieval, radtext, underlagskoppling,
  sökbar professionell kontoväljare, realtidssummering, balanseringsåtgärd,
  specificerat tangentbordsflöde och förberedda dimensioner. Det saknas även
  ett verifikationsregister; nuvarande kort-/förhandslayout är för gles för
  det dagliga ekonomiarbetet.
- Målarkitekturen behåller befintlig server-/RLS-/period-/idempotens- och
  revisionskedja. Den föreslår ett tabellorienterat konteringsbord och en
  tydligare struktur för Bokföring, Underlag, Rapporter, Företag och
  sekundära tillval, utan att flytta eller ta bort routes i denna etapp.
- Fortnox- och Spiris-dokumentation har använts som referens för
  verifikationsregister, serier, professionell kontering, dimensioner,
  rapporturval och preliminärmarkering. Ingen visuell identitet eller kod har
  kopierats.
- Följande beslut krävs före implementation: granskningskrav per roll,
  verifikationsserier/rättelser, dimensionernas nivå och datamodell,
  underlagsrelationer, behörighetsmatris och första produktionsomfattning
  för bolagsform/redovisningsmetod.

## Nästa konkreta steg

1. Ta ställning till beslutsförslaget för första bokföringspiloten i
   [`pilotbeslut-2026-11-28.md`](pilotbeslut-2026-11-28.md). Verklig
   bokföring aktiveras först efter grindkontrollerna och dokumenterade
   verksamhetsbeslut.
2. Granska kvarstående arkitekturbeslut före en bredare omstrukturering.
3. Håll momsutvidgning och Turbopack-felsökning som separata, avgränsade
   etapper så att de inte blandas med arkitekturarbetet.

## Bekräftade uppgifter för Altura Nova

- Altura Nova använder bokslutsmetoden (kontantmetoden).
- Företaget är momsregistrerat och redovisar moms årsvis.
- Bekräftad momsstart är 6 april 2026. Skatteverket angav MacBookens
  inköpsdatum som första momsdag.

## Lokal syntetisk testperiod för Altura Nova-piloten

- Testföretaget **Altura Nova-pilot (lokal syntetisk)** använder preliminär
  start 6 april 2026 och slut 31 december 2026. Det lades till för den
  befintliga lokala fixture-användaren som ett separat företag för att
  bevara äldre syntetiska verifikationer i rapportfixturen.
- En kontrollfråga mot den isolerade lokala databasen bekräftade
  räkenskapsårets gränser och nio bokföringsperioder, med 6 april som
  första periodens start och 31 december som sista periodens slut.
- Via Hubben bokfördes ett syntetiskt betalt svenskt inköp den 28 november
  2026, 125 kr inklusive 25 kr moms, som verifikation A1 efter separat
  godkännande. A1 gick att öppna via huvudbokens konto 5460. Resultatrapporten
  visade 100 kr i kostnad och momsunderlaget visade 25 kr ingående moms för
  A1 i ruta 48.
- Rapporternas datumförval hämtas nu från det aktiva företagets räkenskapsår.
  Piloten öppnade utan datumparametrar med 6 april–31 december 2026 och A1
  fanns kvar i momsunderlaget. Ett eget urval 1–27 november behölls och
  uteslöt A1. Riktade rapport-, moms- och datumkontroller passerade.
- Direktbokföring verifierades via Hubben i samma syntetiska pilot.
  Testägaren tilldelades rätt och bokförde ett balanserat manuellt utkast i
  serie A. Exakt en låst verifikation, A2, skapades. En skrivskyddad
  databaskontroll visade testägaren som bokförande användare i revisionsspåret
  och tomt godkännarfält. Rätten återkallades i Hubben. Det nya kontrollutkastet
  ligger obokfört i granskningskön, där direktvalet försvann.
- Hela återföringar av manuella verifikationer utan moms kan nu skapas från
  verifikationsvyn med obligatorisk orsak. De sparas som separata utkast och
  går genom befintligt godkännande och bokföring. Båda verifikationerna visar
  länken och orsaken efter bokföring.
- I den lokala syntetiska piloten bokfördes A2:s återföring som A3. A2
  förblev låst. Huvudbokens kontotransaktioner visar motsatta poster, och
  balansrapporten visar ingen kvarvarande effekt från A2. En lokal
  databaskontroll bekräftade noll netto på 1930 och 2018 och att omförsök
  återanvänder utkastet och A3 med en enda rättelselänk.
- Underlagsflödet verifierades lokalt med dokumentgranskning aktiverad.
  A1 saknar underlagsval. Ett nytt syntetiskt kvitto öppnades i PDF-visaren,
  granskades och skapade utkastet som blev A4 (62,50 kr inklusive 12,50 kr
  moms). A4 visar nu Öppna underlag och kvittot visar Bokförd samt Öppna
  verifikation A4. Båda länkarna verifierades i Hubben. A1 saknar
  underlagslänk och båda direktlänkarna gav 404 med ett annat aktivt företag.
  Obokförda underlagsutkast behåller länken till bokföringskön.
- **Manuell bankavstämning för 1930.** Ingången finns vid kontot i den lokala
  huvudboken. Kontoutdragsperiod, bankens saldon, inmatade bankrader,
  en-till-en-matchningar och differenskommentar sparas separat från
  bokföringen. Servern kräver samma företag, konto, period, belopp och
  riktning för matchningen och spärrar dubbelmatchning.
- **Kontroller.** Ett syntetiskt kontoutdrag för 6 april–31 december 2026
  med utgående saldo −187,50 kr visade −62,50 kr oförklarad bankrörelse
  innan den andra bankraden lades in. Därefter var saldodifferensen noll
  och omatchade rader syntes på båda sidor. A1 matchades och matchningen
  ångrades i Hubben. Kommentaren fanns kvar efter omladdning. Direktlänk
  från annat aktivt företag gav 404. Riktad databaskontroll med återställning
  verifierade idempotens, dubbelmatchningsspärr, beloppskontroll och
  företagsgräns. Typkontroll och riktad lint passerade.
- **Återföringspar på 1930.** En befintlig rättelselänk, samma företag,
  konto och avstämningsperiod, spegelvända belopp och omatchade rader
  krävs. Bekräftelse och ångring sparar användare och tid i avstämningen.
  A1 och A4 bankmatchades i Hubben och matchningarna ligger kvar. A2
  och A3 markerades tillsammans och återgick till omatchade vid ångring.
  En lokal transaktion med återställning visade att servern avvisar
  olänkade motposter och spärrar kombinationen av bankmatchning och aktiv
  parmarkering. Typkontroll och riktad lint passerade.

### Syntetisk kontroll inför omföring av årets resultat

- För 6 april–31 december 2026 kördes befintlig rapportberäkning mot en
  skrivskyddad läsning av pilotens bokförda verifikationer A1–A4.
  Resultatrapporten gav 0,00 kr i intäkter, 150,00 kr i kostnader på 5460 och
  −150,00 kr i resultat. Balansrapporten visade 1930 på −187,50 kr, 2641 på
  37,50 kr och ej omfört resultat på −150,00 kr. Bokfört eget kapital och
  skulder var 0,00 kr.
- Provverifikationen per 31 december stoppades vid kontovalet. Pilotens
  kontoplan saknar 2019 (Årets resultat) och 8999 (Årets resultat). 2013 och
  2018 gäller egna uttag respektive egna insättningar. Inget utkast eller
  verifikationsnummer skapades. Rapportvärdena för samma bokförda poster
  är oförändrade och rapporteffekten av en omföring är oprövad.
- Provet fortsatte efter kontroll att ingen omföring redan fanns för året.
  I den lokala syntetiska kontoplanen lades 2019 (eget kapital) och 8999
  (kostnad i rapportmappningen) till och verifierades aktiva. Pilotägaren
  sparade, godkände och bokförde via befintliga granskningsfunktioner.
  **A5**, daterad 31 december 2026, bokförde 150,00 kr i debet på 2019
  och 150,00 kr i kredit på 8999.
- Resultatrapporten visar nu 8999 separat som Omföring av årets resultat,
  med länk till kontotransaktionerna och därifrån till verifikationen.
  En skrivskyddad körning mot den lokala piloten gav 0,00 kr i intäkter,
  150,00 kr i kostnader och −150,00 kr i resultat före omföring både
  före och efter A5. Omföringsraden saknas före A5 och visar +150,00 kr
  efter A5. Balansrapporten visar då −150,00 kr på 2019, 0,00 kr i ej
  omfört resultat och 0,00 kr i balansdifferens. Riktade rapporttester
  täcker även vinst med omföring −150,00 kr. A5 och övriga verifikationer
  lämnades orörda. Nästa bokslutsmoment i färdplanen är årslåsning och
  ingående balanser.

### Lokalt periodlås i bokföringsöversikten

- Översikten listar det aktiva företagets perioder med datum och status.
  Ägaren kan välja en öppen period och bekräfta ett enskilt lås i den
  lokala piloten. Databasen kontrollerar ägarskap, företag och öppen
  period, samt sparar låsande användare och tid på periodraden.
  Uppdateringen använder samma radlås som bokföringen kontrollerar.
- I den syntetiska Altura Nova-piloten godkändes ett utkast daterat
  31 december 2026 före låsning. December låstes via Hubben den 28 november
  kl. 16.31 svensk tid. Servern avvisade efterföljande bokföring med
  periodspärren. Utkastet är kvar som godkänt och A1–A5 är de enda
  verifikationerna. Databasen avvisade även en medlem och ett upprepat lås.
- A5 och rapporterna öppnades i Hubben före och efter försöket med
  samma belopp. Kostnaderna var 150,00 kr, resultatet före omföring
  −150,00 kr och omföringen +150,00 kr. Eget kapital var −150,00 kr
  och ej omfört resultat 0,00 kr. Decemberperioden lämnades låst.

### Rapportberäkning för EU-tjänsteinköp

- Momsberäkningen stöder uttryckligt klassade rader för EU-underlag,
  utgående moms 25 % och avdragsgill ingående moms. Det syntetiska
  Workspace-köpet gav 153,00 kr i ruta 21, 38,25 kr vardera i ruta 30
  och 48 före deklarationsavrundning samt 0,00 kr i ruta 49.
- Den lokala manuella konteringen erbjuder de tre EU-klassningarna.
  Vid bokföring krävs en underlagsrad i debet, utgående moms i kredit,
  avdragsgill ingående moms i debet och full betalning från 1930 eller
  1940. Båda momsbeloppen ska motsvara 25 % av underlaget avrundat till
  närmaste öre. Momsunderlaget visar ruta 21 och 30 med belopp före
  avrundning och i hela kronor.
- Workspace-provet bokfördes via granskning som **A6 den 2 november 2026**.
  A6 behöll de tre EU-klassningarna. I Hubben visade dagsurvalet 153,00 kr
  i ruta 21, 38,25 kr i ruta 30 och 48 samt 0,00 kr i ruta 49 före
  avrundning. Det svenska urvalet för 28 november visade fortsatt
  37,50 kr i ruta 48.
- Bokföringens RPC avvisade två balanserade, godkända provutkast med
  saknad ingående EU-klassning respektive fel öresavrundning. Utkasten
  återställdes och endast A6 bokfördes. Samtliga 18 riktade tester,
  typkontroll och riktad lint passerade. Extern redovisningsgranskning
  återstår inför skarp användning.

## Öppna verksamhetsfrågor

- Verifiera det registrerade värdet för första momsdag inför skarp rapportering.
- Besluta om hanteringen av utlandsinköp i skarp pilot.

Dessa uppgifter får inte antas inför verklig bokföring. De blockerar inte den
genomförda navigations- och dokumentationsstädningen.
