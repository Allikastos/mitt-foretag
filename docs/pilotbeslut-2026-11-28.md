# Beslutsförslag: första bokföringspiloten

**Status:** För beslut

**Underlag:** Lokal pilotutvärdering 2026-11-28 och produktrevision 2026-11-27.

## Förslag

Avgränsa första riktiga pilotversionen till enskild firma, kontantmetoden och SEK. Ägarens direkta bokföringsrätt ska vara separat från ägarrollen, uttryckligen tilldelad per företag, återkallelig och av som standard. Ägaren ska kunna spara manuella utkast. Granskningsflödet ska finnas kvar för poster som skickas för granskning, med faktisk granskare registrerad före bokföring. Bokförda verifikationer förblir låsta och rättas genom en separat, spårbar post.

Piloten aktiveras företag för företag först efter godkända kontroller i en produktionslik miljö och verksamhetsbeslut enligt nedan. Den lokala verifieringen visar teknisk grund, inte i sig godkännande för verklig bokföring.

## Omfattning och löften

Piloten omfattar manuell registrering, utkast, valbart granskningsflöde, separat tilldelad direktbokföringsrätt, företagsavgränsning och rapportering från bokförda poster. Moms visas endast som begränsat underlag när klassificeringen är tillräcklig.

Piloten lovar ännu inte stöd för aktiebolag eller andra bolagsformer, periodiserad redovisning, fullständig eller deklarationsklar momsrapport, bankintegration/avstämning, automatisk bokföring, bokslut, export eller skatteinlämning.

EU-köpta tjänster med omvänd betalningsskyldighet, inklusive Google Workspace-fakturor med 0 % moms på fakturan, stöds inte i pilotens regelmotor eller momsunderlag. Sådana fakturor får inte bokföras som vanliga momsfria inköp eller vanliga svenska inköp med 25 % moms. Om Altura Novas fullständiga bokföring för 2026 ska göras i Hubben krävs ett separat beslut om begränsat stöd för EU-köpta tjänster. Stödet byggs inte nu. Frågan är öppen i linje med pausen för ny funktionsutveckling och kräver extern redovisningsgranskning före verklig bokföring. Detta omfattar inte bredare EU-handel.

## Bekräftade uppgifter för Altura Nova

- Altura Nova använder bokslutsmetoden (kontantmetoden).
- Företaget är momsregistrerat och redovisar moms årsvis.
- MacBooken köptes den 6 april 2026. Skatteverket har svarat att inköpsdatumet ska anges som första momsdag så att registreringsuppgifterna ändras.

## Grind före aktivering

- Beslutad behörighetsmatris och verifierade tilldelnings-, återkallelse-, rollbytes- och företagsgränsfall för direktbokföring och granskning.
- Godkända tester av periodspärr, kontovalidering, balansering, nummerserie, samtidiga omförsök/idempotens samt separata revisionsspår för utförare och granskare.
- Säker rättelsemodell där bokförda poster är oföränderliga, plus verifierad åtkomst till verifikationer, underlag och rapporter per företag.
- Produktionslik end-to-end-verifiering med syntetiska data, granskning av fel- och återställningsflöden samt redovisningsmässig och juridisk bedömning av regler och kundlöften.
- Dokumenterad aktivering och återkallelse per pilotföretag, med tydlig status för utkast, granskning, bokföring och begränsade momsunderlag.

## Öppna beslut

Fastställ om granskning ska krävas per post eller konfigureras per roll/företag och vem som får granska, bokföra, rätta och administrera åtkomst. Besluta vilka serier som ska stödjas och vem som administrerar dem, samt rättelseflödets detaljer. Bestäm om underlag kan kopplas till flera utkast/verifikationer. Fastställ pilotens föreslagna målgrupp och bokföringsmetod. Bekräfta momsregistrering och redovisningsperiod för eventuella andra deltagare. Avgör separat om begränsat stöd för EU-köpta tjänster behövs för Altura Novas fullständiga bokföring för 2026. Det kräver extern redovisningsgranskning och ingår inte i nuvarande pilot.

**Rekommendation:** Godkänn denna smala pilotram som beslutsunderlag. Aktivera inte verklig bokföring förrän grindkontrollerna passerat och öppna beslut dokumenterats.
