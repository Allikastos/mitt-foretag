# Ekonomiguider · publiceringsplan 8 december 2026

Datumen är föreslagna, i svensk tid. Albin Holmberg är föreslagen redaktör och publiceringsansvarig. En redovisningskunnig sakgranskare ska utses före första schemaläggningen. Alla tre utkast ligger i denna katalog för granskning.

| Vecka | Ämne | Mål-URL | Ansvarig | Sakgranskning | Planerad publicering |
| --- | --- | --- | --- | --- | --- |
| 1 | [Privatbetalda företagsinköp](privatbetalda-foretagsinkop.md) | `/blogg/privatbetalda-foretagsinkop` | Albin Holmberg | 2026-12-10 | 2026-12-15 |
| 2 | [Bankavstämning](bankavstamning.md) | `/blogg/bankavstamning` | Albin Holmberg | 2026-12-17 | 2026-12-22 |
| 3 | [Kontantmetoden och faktureringsmetoden](kontantmetoden-och-faktureringsmetoden.md) | `/blogg/kontantmetoden-och-faktureringsmetoden` | Albin Holmberg | 2026-12-23 | 2026-12-29 |
| 4 | Stäm av kundfordringar och leverantörsskulder | `/blogg/stamma-av-kundfordringar-och-leverantorsskulder` | Albin Holmberg | 2027-01-04 | 2027-01-05 |
| 5 | Kontrollera momsunderlaget inför momsdeklarationen | `/blogg/momsunderlag-infor-momsdeklarationen` | Albin Holmberg | 2027-01-08 | 2027-01-12 |
| 6 | Sena underlag och rättelser | `/blogg/sena-underlag-och-rattelser` | Albin Holmberg | 2027-01-14 | 2027-01-19 |

Publicera vid nästa godkända tillfälle om granskning eller webbpublicering försenas.

## Från utkast till publicering

1. Kontrollera fakta, exempel, myndighetskällor och interna länkar i Markdown. Dokumentera vem som godkänt vilken version och datum. Bekräfta även de återställda historiska artiklarna före webbpubliceringen.
2. Efter godkänd webbversion, öppna marknadswebbens `/admin` som behörig Altura Nova-redaktör. Skapa eller uppdatera en post med rätt slug, utdrag, SEO-titel och metabeskrivning. Klistra in den godkända brödtexten i redigeraren och spara som **Utkast**. Kontrollera innehållet i redigerarens förhandsvisning. Kontrollera utloggat att ny artikel-URL ger 404 och saknas i guideindex och sitemap.
3. Välj **Schemalägg** och ange beslutad tid. Redigeraren tolkar klockslaget i webbläsarens lokala tidszon och sparar UTC. Kontrollera den visade tiden och att artikeln fortfarande är dold. Redaktören kan återställa posten till Utkast före publicering.
4. Supabase-policyn och serverläsningen släpper automatiskt igenom `scheduled` när `publish_at` passerats. En dynamisk förfrågan efter tidpunkten visar artikeln, indexerar den internt och tar med den i sitemap. Schemalagda rader behöver inte byta databasstatus till `published`. Kontrollera 200, canonical, titel, metabeskrivning, länkar och sitemap utloggat efter utsatt tid.

Den här rutinen behöver ingen ny schemaläggare. Om det dessutom behövs notifiering, revisionslogg för själva publiceringstillfället eller aktiv uppvärmning av cache, behövs en separat funktion. Det finns ingen särskild status för godkänd sakgranskning i admin. Dokumentera godkännandet i den redaktionella planen innan redaktören ändrar publiceringsstatus.

## URL-inventering

| Beslut | Adresser | Omfattning |
| --- | --- | --- |
| Behåll med ny inriktning | `/`, `/om`, `/kontakt`, `/blogg` | Ny ekonomitext, metadata och internlänkar. Kontakt använder de befintliga direkta kontaktvägarna. |
| Återställ | `/tjanster/redovisning`, `/blogg/byta-redovisningsbyra`, `/blogg/vanliga-bokforingsmisstag` | Återbruk av kanoniska adresser och relevanta delar av källtexten för ny sakgranskning. Äldre guider hämtas ur lokala källor tills en publicerad Altura Nova-post med samma slug finns. De kräver separat innehållsgodkännande eftersom de blir tillgängliga när webbversionen publiceras. |
| Lägg till | `/hubben` | Publik produktbeskrivning. Den skyddade appen ligger kvar under `/hub`. |
| Omdirigera med 308 | `/redovisning` → `/tjanster/redovisning`, `/ekonomiguider` → `/blogg`, `/tjanster/rapportering` → `/hubben#rapporter` | Rapporteringslänken leder till vad Hubben faktiskt visar om rapporterna. |
| Ta bort tidigare omdirigering | `/tjanster/radgivning` | Returnerar 404. Det finns ingen motsvarande erbjudandesida. |
| Behåll som direkta arkivadresser | `/mini`, `/exempel`, `/demo/*`, `/tjanster`, `/tjanster/{start,foretag,trygg}`, `/hemsida-for-{malare,konsultbolag,salong}` och befintliga webbartiklar under `/blogg/*` | Tillgängliga för gamla länkar. Tas ur den ekonomiinriktade navigationen, guideindexet och sitemap. Besluta om deras fortsatta hantering efter kontroll av trafik och externa länkar. |
| Behåll som 404 | Övriga historiska ekonomisluggar enligt listan nedan | Inga generella omdirigeringar. En gammal URL kan återställas när motsvarande text faktiskt finns och godkänts. |
| Behåll utanför index | `/hub/*`, `/admin/*`, nya guideutkast och framtida schemalagda guider | Skyddade vyer saknas i sitemap. Nya guider blir publika först genom den befintliga publiceringskontrollen. |

De övriga historiska adresserna under `/blogg/` är `vad-kostar-redovisning`, `bokforing-for-konsultbolag`, `nar-behover-man-manadsrapportering`, `vad-gor-en-redovisningskonsult-komplett-guide-for-foretagare`, `bokfora-sjalv-eller-anlita-redovisningskonsult-vad-lonar-sig`, `vad-ar-bokslut-komplett-guide-for-foretagare`, `nar-behover-man-en-redovisningskonsult-tecken-du-inte-bor-ignorera`, `vad-kostar-bokforing-for-enskild-firma-komplett-guide-2026`, `vad-kostar-en-redovisningskonsult-2026`, `vad-ingar-i-lopande-bokforing-komplett-guide-for-foretagare`, `vad-kostar-bokforing-for-aktiebolag-komplett-guide-2026` och `hur-ofta-bor-man-folja-upp-sin-ekonomi`.

Guideindexets ämnen är avgränsade till de två återställda guiderna och de sex i planen. När fler ämnen har beslutats, lägg till deras slug i `src/lib/economy-guides.ts` så att de listas på `/blogg` och i sitemap efter publiceringen. Den ordinarie artikeladressen under `/blogg/` fortsätter gälla.

Före lansering behöver Altura Nova godkänna tjänstebeskrivningen och sakgranska både de tre nya utkasten och de två återställda guiderna. Kontrollera utloggat att den avsedda marknadsdatabasen används, inklusive redaktörens åtkomst. Den här etappen publicerar eller schemalägger ingenting externt.
