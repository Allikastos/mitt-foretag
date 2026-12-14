# Publik webb-release 14 december 2026

Releasen för över den ekonomiinriktade publika webben till produktion. Grenen `claude/public-web-release` utgår från produktionscommiten `03aa61c` och innehåller bara publika webbfiler.

## Med i releasen

- Startsidan med arbetsfoto, entré, skrollflöde och vägvalen "Jag vill sköta bokföringen själv" och "Jag vill ha hjälp med bokföringen".
- `/hubben` (bokföringssystemet Altura Nova Hub), `/hubben/exempel` (statisk demonstration från rapport till kvitto), `/tjanster/redovisning`, `/om`, uppdaterade `/kontakt`, `/blogg`, `/integritet` (endast färgklasser) och 404-sidan.
- Mörkgrön profilfärg `#173f35` för de publika sidorna, huvudmenyn Bokföringssystem, Redovisning, Ekonomiguider och Om oss med Kontakt som knapp.
- `noindex, follow` på 13 äldre adresser för webbpaket och webbartiklar, ny sitemap, robots med separata regler för Production och Preview, strukturerad data och omdirigeringarna `/redovisning`, `/ekonomiguider` och `/tjanster/rapportering`.
- Guideutkasten i `docs/ekonomiguider/`. De är opublicerade.

## Inte med i releasen

- Inga databasmigrationer, inga ändringar i den inloggade Hubben, i `/api`, i `/admin` eller i Hubbens tema. `app/globals.css` behåller produktionens Hub-variabler och får bara nya regler för de publika sidorna.
- Inga nya produktfunktioner. Ingen ändring av integritetstexten, API-nycklar eller e-postkonfiguration.

## Återställning

Föregående produktionsdeployment i Vercel: `EzuZj8NqqFdqjo32gTEEzikMM6qL` (`mitt-foretag-3m2acaa6q-albins-projects-f227b45c.vercel.app`), commit `03aa61c` på `main`, publicerad 5 oktober 2026. Återställ genom att göra den till produktionsdeployment igen i Vercel (Instant Rollback eller Promote).

## Känt efter releasen

Sju publicerade webbartiklar i marknadsdatabasen (`seo-for-smaforetag`, `hemsidan-ger-inga-kunder`, `bygga-hemsida-sjalv-eller-anlita`, `hemsida-for-hantverkare`, `bra-startsida-foretag`, `hemsida-till-fast-pris`, `hemsida-for-smaforetag`) visas fortfarande med status 200 och utan noindex, men finns inte längre i guideindexet eller sitemap. Om de ska få noindex är ett separat beslut.
