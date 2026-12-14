# Vad är skillnaden mellan kontantmetoden och faktureringsmetoden?

- **Status** · Redaktionsutkast 2026-12-09. Sakgranskare och granskningsdatum återstår.
- **Mål-URL** · `/blogg/kontantmetoden-och-faktureringsmetoden`
- **Metabeskrivning** · Se när fakturan, betalningen och momsen bokförs med kontantmetoden och faktureringsmetoden. Exempel med en faktura på 1 250 kr.

## Direktsvar

Med faktureringsmetoden bokför du normalt fakturan när den skickas eller tas emot och betalningen som en separat händelse. Med kontantmetoden bokför du normalt fakturan när den betalas. Vid räkenskapsårets slut bokför du även de fakturor som då fortfarande är obetalda.

## Exempel: faktura i april, betalning i maj

Ett fiktivt företag får en svensk leverantörsfaktura på 1 250 kr och betalar den i maj. Kostnaden exklusive moms är 1 250 / 1,25 = 1 000 kr och den avdragsgilla ingående momsen är 250 kr. April och maj ligger inom samma räkenskapsår.

- **Faktureringsmetoden, april:** Debitera kostnad 1 000 kr och ingående moms 250 kr. Kreditera leverantörsskuld 1 250 kr.
- **Faktureringsmetoden, maj:** Debitera leverantörsskuld 1 250 kr och kreditera bank 1 250 kr. Kvarvarande skuld är 0 kr. Momsen har redan bokförts i april.
- **Kontantmetoden, maj:** Debitera kostnad 1 000 kr och ingående moms 250 kr. Kreditera bank 1 250 kr. Fakturan sparas från april och finns tillgänglig för betalning.

För en kundfaktura med faktureringsmetoden bokför du normalt en kundfordran när du ställer ut fakturan. Inbetalningen reglerar sedan fordran. Med kontantmetoden bokför du normalt försäljningen när kunden betalar.

## Villkor och årsskifte

Kontrollera den metod företaget använder oavsett företagsform. Enligt Skatteverket kan företag med en årsomsättning på högst tre miljoner kronor normalt välja bokslutsmetoden för moms. Obetalda fakturor tas med i bokslutet och deras moms i den sista momsperioden för beskattningsåret. När en sådan faktura betalas nästa år reglerar du den befintliga skulden eller fordran utan att räkna momsen igen. Särskilda regler kan påverka till exempel förskott och vissa gränsöverskridande affärer.

I det avgränsade lokala Hub-provet för ett pilotgodkänt AB med faktureringsmetoden bokfördes den svenska leverantörsfakturan och helbetalningen som två länkade verifikationer. Skulden gick från 1 250 kr till 0 kr och momsunderlaget fick 250 kr en gång.

## Källor

- [Skatteverket om när moms ska deklareras](https://www.skatteverket.se/foretag/moms/deklareramoms/narskajagdeklareramoms.html)
- [Bokföringsnämndens vägledning om löpande bokföring](https://www.bfn.se/wp-content/uploads/vl13-2-bokforing.pdf)
