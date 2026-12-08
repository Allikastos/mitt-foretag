# Altura Nova: strategisk riktning från 23 augusti 2026

> **Historik och ersatt Hub-prioritering:** Den 24 november 2026 ersattes
> detta dokuments kortsiktiga Hub-prioritering av beslutet att göra bokföring
> till Hubs huvudprogram. Den 8 december förbereddes en ekonomiinriktad
> marknadswebb lokalt. Webbpaketen och säljvalideringen nedan beskriver den
> tidigare inriktningen. Se [publiceringsplanen](ekonomiguider/publiceringsplan.md),
> [`product-vision-and-roadmap.md`](product-vision-and-roadmap.md) och
> [`implementation-status.md`](implementation-status.md) för den aktuella
> Hub-riktningen.

## Beslut

Altura Nova ska i första hand skapa verkliga intäkter genom att sälja moderna,
lättskötta hemsidor till företag i Sverige och Norden. Distribution, betalningsvilja och
verklig användning ska bevisas innan mer omfattande produktutveckling sker.

Denna beskrivning av Hubben är historisk från augusti 2026:

1. Altura Novas interna system för prospektering och kundleverans.
2. En möjlig begränsad kundportal och lead-/uppföljningsprodukt.
3. Ett valideringsexperiment som bara växer efter verklig efterfrågan.

Hubben ska inte nu utvecklas till en full konkurrent till Spiris eller Fortnox.
Befintlig bokföringskod bevaras isolerad bakom funktionsflaggor. Ingen ny OCR,
AI, bankkoppling, betalning, lön eller skarp bokföring prioriteras i denna fas.

## Primärt erbjudande

Altura Nova bygger moderna och mobilanpassade hemsidor åt företag, snabbt,
personligt och till ett tydligt fast pris. Hela processen ska kunna genomföras
digitalt oavsett var kunden finns. Första målgrupper är svenska och nordiska
tjänsteföretag, hantverkare, serviceföretag, konsulter, byråer, salonger
och behandlare med enkla marknadsföringsbehov.

Alla priser kommuniceras exklusive moms.

### Altura Start: introduktionspris 4 995 kr

- Modern ensideshemsida.
- Mobilanpassad design och tydliga kontaktvägar.
- Presentation av företaget och viktigaste tjänsterna.
- Kontaktformulär och grundläggande SEO.
- Hjälp med domän och publicering.
- En samlad korrigeringsomgång.
- Normal leveranstid 7-10 arbetsdagar efter komplett material och godkänd brief.

### Altura Företag: introduktionspris 7 995 kr

- Upp till fem tydligt avgränsade sidor.
- Kontaktformulär och eventuell karta.
- Grundläggande SEO.
- Hjälp att bearbeta befintliga texter och välja kundens bilder.
- Två samlade korrigeringsomgångar.
- Hjälp med domän och publicering.

### Altura Trygg: 299 kr per månad

- Hosting, teknisk drift och rimlig felsupport.
- Säkerhets- och beroendeunderhåll när Altura ansvarar för tekniken.
- Mindre innehållsändringar upp till cirka 30 minuter per månad.
- Outnyttjad tid sparas inte. Ny funktionalitet och större arbete offereras.

Priser och omfattning ska omprövas efter de första tre till fem betalande
uppdragen. Ingen billing ska implementeras nu.

## Publik webbplats

Besökaren ska inom cirka fem sekunder förstå målgrupp, leverans och prisnivå.
Webbplatsen ska innehålla erbjudande, tydligt märkta demokoncept, problem,
paket, process, personlig presentation, vanliga frågor, kontakt och integritet.

Demokoncept får aldrig framställas som riktiga kunder. Inga påhittade omdömen,
kundlogotyper eller resultat får användas. Kontaktuppgifter ska minimeras och
initialt skickas till verifierad e-post. Automatisk lagring i Hubben kräver ett
separat godkännande och en godkänd produktionsmiljö för Altura Hub.

## Sex veckors validering

- Intervjua minst 15 tjänsteföretag om verkliga tidigare problem.
- Kontakta minst 100 noggrant valda företag med tydligt webbplatsbehov.
- Sikta på minst 10 verkliga samtal, 5 behovsmöten eller demonstrationer och
  3 betalande kunder eller piloter.
- Följ antal relevanta besök, formulärinskick, samtal, offerter och vunna jobb.

Om problemen inte återkommer, betalningsviljan uteblir eller användningen inte
blir återkommande ska produktomfattningen minskas eller stoppas. Mer lokal
grundutveckling är inte ett substitut för kundbevis.

## Tekniska gränser

- Marknadswebben och Hubben får dela repository men ska hållas separerade i kod.
- Bidewind Consulting och Supabase-ref `zshdbqhuiuwjdpsavnml` får inte beröras.
- Hub-staging `jtposcdefsmromnouald` får bara innehålla syntetiska testdata.
- Ingen extern deployment, databasändring, betald tjänst eller push sker utan
  uttryckligt godkännande.
- Den tidigare Hub-planen 399 kr/mån plus 50 kr per extra användare är endast en
  framtida hypotes och ska inte publiceras som aktuellt erbjudande.

## Nästa produktbeslut

Efter de första tre till fem webbprojekten utvärderas faktisk tidsåtgång,
marginal, vanligaste kundfrågor och värdet av Altura Trygg. Först därefter tas
beslut om Hubben ska få en smal offert-, leverans- eller kundportalmodul.
