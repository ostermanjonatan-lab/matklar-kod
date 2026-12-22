/**
 * What has changed, newest first, shown under Nyheter in Settings. One entry per day: a short
 * text about what a user would notice, and the last version put out that day. When another
 * version goes out the same day, change that day's version and text instead of adding an entry.
 */
export interface ChangelogEntry {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  text: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.0.253',
    date: '2026-12-22',
    text: 'Egna högtider delas nu med hushållet. Vilka högtider du har bockat ur i filtret gäller bara din telefon. Trycker du på Recept längre ner på sidan rullar den upp, och trycker du när du redan är högst upp öppnas sökrutan.',
  },
  {
    version: '1.0.252',
    date: '2026-12-21',
    text: 'Du kan lägga till egna högtider, som Valborg, med Ny högtid under Högtid när du redigerar ett recept. De kommer med i filtret under Visa recept för högtider, som de andra. Resten av filtret försvinner inte längre när du bockar ur en högtid.',
  },
  {
    version: '1.0.250',
    date: '2026-12-20',
    text: 'Recept kan märkas med en högtid, som Påsk, Midsommar, Kräftskiva, Jul eller Nyår, under Underkategorier. I Filtrera väljer du under Visa recept för högtider vilka högtiders recept som visas, både i receptlistan och när du slumpar. Valet sparas och påverkas inte av Återställ.',
  },
  {
    version: '1.0.247',
    date: '2026-12-15',
    text: 'När du skriver en egen måltid i planeraren är förslagen på underkategorier dolda tills du trycker på Visa förslag.',
  },
  {
    version: '1.0.246',
    date: '2026-12-14',
    text: 'Gör så här kan ha rubriker som ingredienserna. Skriv rubriken på en egen rad med kolon, som Tomatsås:, och recept från sidor som delar upp stegen får rubrikerna direkt. När en ingrediens saknar mängd föreslår formuläret en standardmängd efter antal portioner, både för det som äts per portion, som laxfilé och potatis, och för det som hör till hela receptet, som smör, stenbitsrom, lök, örter och kryddor. Förslagen fälls ut under ingredienserna och går jämnt ut per portion. En egen måltid i planeraren kan få underkategorier, som Fisk eller Kyckling, och räknas då med under Sorter i statistiken.',
  },
  {
    version: '1.0.242',
    date: '2026-12-10',
    text: 'Gör så här hittar fler ingredienser. Köttet, morötterna, köttfärsen, mjölet och sockret får sin mängd, långa varunamn som en grekisk yoghurt känns igen och salt i tomatsåsen tar saltet från tomatsåsens del. Löken är aldrig vitlöken, och ord som färsk eller rubriken Tomatsås får inte längre någon mängd.',
  },
  {
    version: '1.0.241',
    date: '2026-12-09',
    text: 'Gör så här visar rätt mängd oftare. Ett ord före ingrediensen avgör vilken som menas, som de soltorkade tomaterna, och löken, mjölken och chilin får sin egen mängd i stället för vitlökens, kokosmjölkens eller ingen alls.',
  },
  {
    version: '1.0.240',
    date: '2026-12-05',
    text: 'Recepten kan visas som rutnät på telefonen, med knappen bredvid sorteringen. Tillagningstiden räknas ut från stegen när sidan saknar den, tider över 90 minuter skrivs i timmar och minuter och recept från ICA går att hämta även när telefonen inte når tjänsten som läser sidan.',
  },
  {
    version: '1.0.232',
    date: '2026-12-04',
    text: 'Recept från bloggar, mindre sajter och Arla hämtas bättre från länk, med delar som Till servering. Gör så här visar mängden från rätt del när samma ingrediens finns i flera delar.',
  },
  {
    version: '1.0.229',
    date: '2026-11-28',
    text: 'Ingrediensernas ordning kan ändras i Lägg till och Redigera recept, med Ändra ordning vid Ingredienser.',
  },
  {
    version: '1.0.228',
    date: '2026-11-24',
    text: 'Mängderna i Gör så här kan döljas, och fotoskanning läser skärmbilder av recept från Instagram.',
  },
  {
    version: '1.0.227',
    date: '2026-11-23',
    text: 'Bilderna laddas snabbare.',
  },
  {
    version: '1.0.226',
    date: '2026-11-22',
    text: 'Månadsvyn i Planerare öppnar vid den här månaden igen.',
  },
  {
    version: '1.0.225',
    date: '2026-11-21',
    text: 'Statistiken i Planerare visar hur ofta det blivit egna måltider, och ett öppnat recept visar antalet ingredienser.',
  },
  {
    version: '1.0.223',
    date: '2026-11-20',
    text: 'Recept från engelska sidor får svenska mått, som dl, gram och °C.',
  },
  {
    version: '1.0.222',
    date: '2026-11-19',
    text: 'En middag i planeraren kan ha flera rätter, var och en med egna portioner, och bilden delas mellan dem. Portionerna du väljer står kvar och synkas i hushållet.',
  },
  {
    version: '1.0.219',
    date: '2026-11-18',
    text: 'Receptets bild går att flytta och zooma, ingredienserna kan delas upp under rubriker och Bröd är en egen kategori. Recepten kan sorteras på hur ofta de lagats, och ett recept öppnas med antalet portioner du valt som standard.',
  },
  {
    version: '1.0.212',
    date: '2026-11-15',
    text: 'Flera recept kan vara minimerade samtidigt, en vecka i planeraren kan sparas som bild och receptkorten visar en ikon för kategorin.',
  },
  {
    version: '1.0.208',
    date: '2026-11-13',
    text: 'Planeraren har en månadsvy och statistik över vad ni lagat, och på dator visas veckan som sju kolumner. Sökningen klarar flera ord, ELLER och parenteser, och kategorierna i ett recept går att trycka på.',
  },
  {
    version: '1.0.195',
    date: '2026-11-12',
    text: 'Inköpslistan går att dela och spara som bild, och receptbilden har A4-format. Det finns nya underkategorier, och ett öppnat recept fyller skärmen och visar kategorierna under bilden.',
  },
  {
    version: '1.0.181',
    date: '2026-11-11',
    text: 'Du kan ha flera inköpslistor och byta ut en ingrediens i ett recept utan att ändra receptet. En vara i inköpslistan ändras genom att trycka på mängden.',
  },
  {
    version: '1.0.174',
    date: '2026-11-10',
    text: 'Näringsvärdet räknas med Livsmedelsverkets värden, kan skrivas in själv och visas per ingrediens. Fotade recept läses del för del, recept från ica.se går att hämta och tiden för ett steg med intervall går att välja.',
  },
  {
    version: '1.0.164',
    date: '2026-11-09',
    text: 'Inklistrad recepttext hamnar oftare i rätt rutor, samma vara i olika mått läggs ihop i inköpslistan och planeraren visar vad som redan finns i listan.',
  },
  {
    version: '1.0.163',
    date: '2026-11-08',
    text: 'Appen gissar svårighetsgraden, som heter Lätt, Normal och Avancerad. Ljust läge är standard, och ingredienser och steg tolkas rätt i fler fall.',
  },
  {
    version: '1.0.157',
    date: '2026-11-07',
    text: 'Veckoplan heter Planerare, och appen har fått en grön topp. Inköpslistan synkas direkt i hushållet, varor sveps bort och listan fungerar på den yttre skärmen på vikbara telefoner. Recepten kan visas som lista, och Kött & Färs är uppdelat.',
  },
  {
    version: '1.0.128',
    date: '2026-11-06',
    text: 'Mörkt läge, sortering av recept, delning av recept, en timer som finns kvar när receptet stängs och rester som blir lunch nästa dag.',
  },
];
