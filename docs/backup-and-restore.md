# Backup och återställning

Denna rutin ska provas mot en isolerad testmiljö innan första piloten. En backup
är inte godkänd förrän en återställning har körts och verifierats.

## Omfattning

- Databas: schema, data, roller, RLS, funktioner och migrationshistorik.
- Supabase Auth: användare och identitetskopplingar enligt vald backupmetod.
- Storage: både metadata i databasen och de faktiska privata filobjekten.
- Konfiguration: Hosting-/Supabase-miljövariabler dokumenteras med namn, aldrig värden.
- Externa leverantörer: kund-ID och eventkvitton, men inga hemligheter i databasen.

En databasdump återställer inte automatiskt borttagna Storage-objekt. Filer måste
exporteras, krypteras och inventeras separat med sökväg, storlek och SHA-256.

## Föreslagna mål

- Pilot-RPO: högst 24 timmars dataförlust tills punktåterställning har verifierats.
- Pilot-RTO: återställning till isolerad miljö inom fyra timmar.
- Månatligt återställningstest under pilot, därefter minst kvartalsvis.
- Backupkopior i separat konto/projekt med minst privilegium och dokumenterad retention.

Målen är produktbeslut och måste godkännas innan skarp drift.

## Säker backupövning

1. Bekräfta skriftligt vilket testprojekt som är källa och vilket tomt testprojekt som är mål.
2. Kontrollera att inget kommando är länkat till produktion.
3. Ta en leverantörsbackup eller schema- och datadump enligt aktuell Supabase-dokumentation.
4. Exportera privata Storage-objekt separat och bygg ett manifest med SHA-256.
5. Kryptera exporterna och lagra nyckeln separat.
6. Återställ endast till det tomma målprojektet.
7. Applicera inga nya migrationer förrän återställd migrationshistorik har granskats.
8. Verifiera tabellantal, tvåorganisationers RLS, roller, fakturor, audit och dokumenthashar.
9. Ladda tillbaka Storage-objekt och verifiera samtliga manifestposter byte för byte.
10. Kör `npm run db:test -- --local supabase/tests`,
    `npm run db:test:integration:local` och en manuell hubb-smoke test.

## Incidentordning

1. Inaktivera berörd funktionsflagga; radera eller skriv inte över bevisdata.
2. Spara korrelations-ID, tidpunkt, deployment och senaste lyckade backup.
3. Bedöm om felet gäller kod, databasmetadata, Auth eller faktiska Storage-filer.
4. Återställ till en isolerad miljö och verifiera innan eventuell trafik flyttas.
5. Använd en framåtriktad korrigeringsmigration för schemafel.
6. Dokumentera förlorat tidsintervall, återställda objekt och manuella efterkontroller.

## Godkännandebevis

För varje övning sparas datum, ansvarig, käll- och målmiljö, backup-ID, filmanifest,
RPO/RTO-resultat, testresultat och avvikelser. Inga råa nycklar, personuppgifter
eller dokumentinnehåll ska läggas i Git eller vanliga applikationsloggar.

## Lokalt återställningsprov 2026-11-29

Provet genomfördes av Codex med syntetiska data. Källa var
`altura_activation_fzilm3_local` (API 57421) och mål var det nya
`altura_restore_drill_local` (API 58421, Postgres 58422, Hub 58430).
Källan lästes via Postgres och Storage. Samma jämförelseuttag från källan
före och efter provet matchade byte för byte. Den tidigare piloten med
A1–A6 och decemberlåset användes aldrig. Inget fjärrprojekt var länkat.

### Genomförda steg

1. Tog en logisk Postgres-dump i anpassat format med `pg_dump`, en separat
   rollista med `pg_dumpall --roles-only --no-role-passwords` och ett separat
   tar-arkiv av den lokala Storage-volymen. Arkiven krypterades med OpenSSL
   AES-256-CBC och PBKDF2. SHA-256 för de krypterade arkiven verifierades före
   återläsningen. Arkiven ligger i `/private/tmp/altura-restore-backup-local`
   och den lokala provnyckeln ligger separat från arkiven. SHA-256 för
   arkivens kontrollsummefil är
   `b7c2fb2e9ed75ec2c875cfe0f48048d9d9eab8a7426c4d176aeb08d9a78b4495`.
   Manifestet `source-files.jsonl` innehåller bucket, objektnamn, storlek
   och SHA-256 för alla fyra objekt. Det skapades genom nedladdning via Storage-API:t.
2. Startade målet med samma Supabase-version och samma 23 migrationer för att
   tillhandahålla tjänsterna och de inbyggda rollerna. Jämförde rollistan med
   källan efter att ha filtrerat bort `pg_dumpall`s slumpade avgränsare.
   Rollinnehållet matchade. Återläste själva dumpen i en tom kandidat skapad
   från `template0`. Försöket med `postgres` stannade vid
   `ALTER SCHEMA auth OWNER TO supabase_admin` med
   `must be able to SET ROLE "supabase_admin"`. Transaktionen rullades
   tillbaka och en ny tom kandidat återlästes med målstackens lokala
   `supabase_admin`, `pg_restore --single-transaction --exit-on-error`.
   Kandidatens data och 23 historikrader matchade källan.
3. Kontrollmätte att målvolymen var tom och packade upp det dekrypterade
   filarkivet. Stoppade målets Auth, REST och Storage, bytte namn på den
   tomma startdatabasen och anslöt tjänsterna till den återlästa databasen
   under namnet `postgres`. Startade tjänsterna och hämtade alla fyra
   privata objekt via målstackens Storage-API. Sökvägar, storlekar och
   SHA-256 matchade källmanifestet.
4. Byggde Hubben med målets lokala miljövärden. Loggade in som den
   återlästa syntetiska ägaren genom Auth och följde över HTTP länken från
   A1 till kvittot, den signerade länken till originalfilen och länken
   tillbaka till A1. Originalets bytes stämde. Med Beta som aktivt företag
   spärrades båda direktlänkarna. Lokala API-integrationen och samtliga
   105 pgTAP-kontroller passerade. Integrationstestet provade även
   obehöriga användares åtkomst, roller och privat Storage.
   Jämförelseuttaget i målet matchade även efter testkörningen.

### Före och efter

| Kontroll | Samma resultat i källa och mål |
| --- | --- |
| Verifikationer och saldon | Samtliga sex verifikationer matchade med ID, serie, nummer, datum och rader. Provens Alfa hade A1–A3 och 431,00 kr i kredit på 1930. Övriga saldon matchade konto för konto. |
| Momsrapport för Alfa i november 2026 | Före avrundning gav rutorna 21, 30, 48 och 49 respektive 306,00, 76,50, 101,50 och −25,00 kr. I hela kronor blev det 306, 76, 101 och −25. Hubbens rapportkod kördes på båda uttagen. Dagsurvalen verifierades även i den återställda appen. |
| Perioder | Samtliga 26 periodrader matchade, inklusive fyra låsta perioder med samma status, låstid och låsande användare där uppgifterna fanns. |
| Pilotgodkännande och aktivering | Alla sju företagsrader matchade. Fyra företag var uttryckligen avstängda och tre saknade bokföringsinställning. Ett av de tre var pilotgodkänt med samma godkännandetid. |
| Auth, behörighet och innehåll | Åtta användare, två identiteter, elva medlemskap, två fakturor, 46 revisionshändelser, sex dokumentrader och fyra faktiska Storage-objekt i båda miljöerna. |

Det tog cirka **2 minuter och 20 sekunder** från start av det tomma
målprojektet till verifierad appåtkomst, inklusive byggtid och omförsök.
Databas och filvolym var inkopplade efter cirka 1 minut och 30 sekunder.
Jämförelsen visade inget bortfall i det kontrollerade syntetiska urvalet.
Förloppet mätte lokal återställning med färdiga arkiv och liten datamängd.

### Kvar att verifiera i avsedd driftmiljö

Prova den valda Supabase-planens hanterade återställning eller PITR med
produktionslika syntetiska volymer. Verifiera samordnad återställningspunkt
för databasen, Auth och privata Storage-objekt, inklusive ändringar som
sker medan backup körs. Prova separat backupkonto, verifierad retention,
hanterad kryptering och åtkomst till backupnycklar under en incident.
Bekräfta återställning av miljökonfiguration, tjänstenycklar, externa
integrationer, larm och trafikväxling. Mät faktiskt RPO och RTO för hela
driftförloppet mot de mål som beslutas för piloten.

## Kontroll av leverantörsåterställning 2026-11-29

**Provet stannade vid valet av återställningspunkt.** Den dokumenterade
stagingmiljön för syntetiska data är `altura-nova-hub-staging`, med ref
`jtposcdefsmromnouald`. Projektet var aktivt i `eu-north-1` och CLI verifierade
att arbetskopians länk pekade dit. `supabase backups list --project-ref
jtposcdefsmromnouald --output json` gav `backups: null`,
`physical_backup_data: {}` och `pitr_enabled: false`. Svaret gav ingen
återställningspunkt för ett leverantörsprov. `walg_enabled: true` fanns också
i svaret, men innebär här ingen valbar backup.

Den avsedda produktionsplanen är fortfarande ett öppet driftbeslut i
stagingdokumentationen. CLI:s organisationslista visade inget abonnemang
och Supabase-anslutningens uppslag av projekt och organisation nekades.
Stagingens aktuella plan kan därför inte härledas från de uppgifterna. En
separat kontroll av migrationsantal och privat kvittobucket kom inte fram
till SQL-frågan. CLI fick status 544 när Supabase försökte skapa den
tillfälliga inloggningsrollen och databasanslutningen fick timeout.
[Projektets staginginställningar](staging-night-verification.md)

Inga kontrollposter eller filer skapades, ingen plan eller kostnad ändrades
och ingen återläsning startades. Leverantörens RTO och databortfall är därför
omätta. Det lokala provets tid gäller fortsatt den lokala återställningen.

### Stöd enligt Supabase

| Område | Funktion och krav |
| --- | --- |
| Postgres | Free bör använda egna, regelbundna logiska exporter. Dagliga hanterade backups finns på Pro, Team och Enterprise med 7, 14 respektive upp till 30 dagars tillgång. PITR är ett betalt tillägg med återställning till en punkt med sekundupplösning och ersätter de dagliga backuperna när det aktiveras. Återläsning till ett nytt projekt kräver en betald plan och fysiska backups på källprojektet. |
| Auth | Fysisk återläsning till ett nytt projekt för med användare, lösenordshashar och Auth-poster. Auth-inställningar och API-nycklar konfigureras i målet. Använd en ny inloggning mot målet för att kontrollera kopplingen till samma användar-ID och medlemskap. |
| Privat Storage | Postgres-backupen innehåller filmetadata. Filernas innehåll och Storage-inställningar hanteras separat. För varje återställningspunkt behövs en matchande export med bucket, sökväg, tid, storlek, innehållstyp och SHA-256. Återläs innehållet i den privata målbucketen via den dokumenterade överföringen och verifiera åtkomst med syntetiska användare. |

[Databasbackuper och PITR](https://supabase.com/docs/guides/platform/backups) · [Återläsning till nytt projekt](https://supabase.com/docs/guides/platform/clone-project) · [Överföring av Storage-filer](https://supabase.com/docs/guides/platform/migrating-within-supabase/dashboard-restore#migrate-storage-objects-to-new-projects-s3-storage)

### Körplan när leverantörsprovet kan startas

1. Driftansvarig bekräftar abonnemanget för avsedd driftmiljö och godkänner
   kostnaden för en separat syntetisk testkälla och ett nytt
   återställningsprojekt i Stockholm (`eu-north-1`). Använd befintlig staging
   som källa om den aktuella datamängden är verifierat syntetisk, schemat
   motsvarar den version som ska köras och en fysisk backup kommer att
   finnas. Annars behövs ett separat källprojekt med samma förutsättningar.
   Välj fysisk daglig backup eller godkänn PITR om provet ska välja en exakt
   tidpunkt. Bekräfta att källan saknar aktiva jobb, webhooks och externa
   integrationer som kan köras automatiskt i den binära kopian.
2. Operatören behöver Supabase Dashboard-behörighet att läsa källprojektets
   **Database → Backups**, skapa ett nytt projekt genom **Restore to a New
   Project** och konfigurera Auth och Storage i målet. En separat betrodd
   serverklient behöver Auth-admin för att skapa provkonton samt rätt att
   läsa och exportera privata objekt i källan och skriva dem i målet.
   Granskning av databasens kontrollvärden kräver läsåtkomst till
   migrationshistorik och berörda tabeller. Behörighet till skyddad preview
   behövs för slutanvändarprovet.
   [Behörigheter för Supabase-tokens](https://supabase.com/docs/guides/platform/personal-access-tokens)
3. Använd två syntetiska företag med varsin separat ägare under
   `example.test`. I Alfa skapas och bokförs **FÖRE** med ett privat
   testkvitto genom ordinarie flöde. Spara kontrollposternas UUID,
   verifikationsnummer, commits i UTC och det krypterade filmanifestet.
   Välj återställningspunkten **T** efter båda kontrollerna. För dagliga
   snapshots väntar operatören tills en backup som innehåller **FÖRE**
   finns i Dashboard innan **EFTER** skapas. För PITR väljs **T** inom
   visad återställningsperiod, med marginal mellan kontrollposterna.
   Bokför sedan **EFTER** med annat verifikations-ID och filnamn och
   verifiera att båda faktiskt går att läsa i källan före återläsningen.
4. Starta tidtagningen vid bekräftad återläsning till det nya projektet.
   Kontrollera målets nya ref, migrationshistorik och Auth-inställningar.
   Läs tillbaka enbart objekten i manifestet för **T** och kontrollera
   hash och metadata. Koppla en skyddad Hub-preview till målets URL och
   publika nyckel med runtime `preview`, datamiljö `test` och projektets
   produktionsref som spärr i befintlig miljökonfiguration.
5. Logga in på nytt som Alfas återställda ägare. Öppna **FÖRE** med rätt
   serie, nummer, rader och kvittolänk. Öppna det signerade originalet
   och jämför filens SHA-256. Bekräfta att **EFTER** saknas i både databas
   och Storage. Logga sedan in som Betas separata ägare och kontrollera
   att varken Alfas verifikation, kvittodetalj eller fil kan hämtas med
   Betas egen session. Kontrollera även rapportvärden, periodstatus och
   pilotgodkännande mot kontrolluttaget för **T**.
6. Registrera när Supabase blev färdigt och när appen passerade sista
   kontrollen. RTO i provet är tiden till den verifierade appen, inklusive
   Auth-konfiguration, filåterläsning och preview. Redovisa antal saknade
   verifikationer och filer samt tidsskillnaden mellan **T** och den
   simulerade incidenten. Om provet utfaller som planerat är **EFTER**
   en avsiktligt förlorad verifikation med en fil, medan **FÖRE** överlever.

I normal drift avgör senaste användbara backup och skrivvolymen hur många
poster som kan gå förlorade. Med daglig backup kan intervallet närma sig
ett dygn. Supabase anger upp till två minuters RPO för Postgres med PITR.
Auth-poster i databasen följer databasens återställningspunkt. För kvitton
avgör senaste matchande och verifierade filexport hur långt det går att
återställa helheten. RTO kan öka med datamängd, filöverföring, manuella
inställningar och tid för kontroller före trafikväxling.
[Databasbackuper och PITR](https://supabase.com/docs/guides/platform/backups)
