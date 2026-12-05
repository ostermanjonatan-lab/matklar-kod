/**
 * What has changed, newest first, shown under Nyheter in Settings. Add a line here for changes
 * a user would notice; the version is the one the change came in.
 */
export interface ChangelogEntry {
  version: string;
  /** YYYY-MM-DD */
  date: string;
  items: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.0.238',
    date: '2026-12-05',
    items: ['Recept från ICA och liknande sidor går att hämta även när telefonen inte når tjänsten som läser sidan.'],
  },
  {
    version: '1.0.237',
    date: '2026-12-05',
    items: ['Slumpa visar receptet utan konfetti.'],
  },
  {
    version: '1.0.236',
    date: '2026-12-05',
    items: [
      'Tillagningstider över 90 minuter visas i timmar och minuter, till exempel 2 h 30 min.',
      'När du lägger till eller redigerar ett recept skriver du tiden i timmar och minuter.',
    ],
  },
  {
    version: '1.0.235',
    date: '2026-12-05',
    items: [
      'När ett recept läses in utan tillagningstid räknas tiden ut från stegen, med det som står i ugnen eller puttrar medan du gör annat.',
      'Om sidan anger en tid som stegen visar är för kort används tiden från stegen.',
    ],
  },
  {
    version: '1.0.234',
    date: '2026-12-05',
    items: [
      'Rutan om att lägga appen på hemskärmen visar appens ikon och namn, och när den stängs kommer den inte tillbaka på en månad.',
      'Instruktionen för att lägga appen på hemskärmen på iPhone är kortare och tydligare.',
      'Kategorierna i Slumpa visas som en vanlig lista.',
    ],
  },
  {
    version: '1.0.233',
    date: '2026-12-05',
    items: [
      'Receptkorten visar inte längre Foto eller PDF.',
      'En receptbild som inte går att ladda visar den grå rutan med kastrullen i stället för en trasig bild.',
      'Texterna när ett recept hämtas eller skannas säger vad som händer i vardagliga ord, och flera onödiga förklaringar är borttagna.',
    ],
  },
  {
    version: '1.0.232',
    date: '2026-12-04',
    items: [
      'Recept från bloggar och mindre sajter hämtas bättre från webblänk, också när ingredienserna står i löptext, i en tabell eller rad för rad. Menyer, kommentarer och fler recept efter receptet kommer inte med, och sajtens namn tas bort ur receptnamnet.',
      'Recept från Arla får sina delar, som Tomatsås och Till servering, och varumärken som Arla Köket® tas bort ur ingrediensernas namn.',
      '"4 eller 8 st" läses som 4–8 st, och köttfärslimpa hamnar under Middag i stället för Bröd.',
    ],
  },
  {
    version: '1.0.231',
    date: '2026-12-04',
    items: [
      'I Gör så här visar ett steg som bara säger till exempel "Tillsätt soja" mängden från den del av receptet som stegen runt omkring handlar om.',
      'Fotoskanning lägger beskrivningen av rätten i Anteckningar i stället för som första steg.',
    ],
  },
  {
    version: '1.0.230',
    date: '2026-12-04',
    items: [
      'När samma ingrediens finns i flera delar av ett recept, som soja i både sås och dressing, visar Gör så här mängden från den del steget handlar om.',
      '"Smaka" i ett steg får inte längre mängden från "Salt, eller efter smak".',
    ],
  },
  {
    version: '1.0.229',
    date: '2026-11-28',
    items: [
      'Ingrediensernas ordning kan ändras i Lägg till och Redigera recept. Tryck på Ändra ordning vid Ingredienser och dra i handtaget till vänster om raden.',
    ],
  },
  {
    version: '1.0.228',
    date: '2026-11-24',
    items: [
      'I Gör så här kan mängderna efter ingredienserna döljas med Dölj mängder vid rubriken. Valet sparas på telefonen.',
      'Fotoskanning läser skärmbilder av recept från Instagram, också utan receptnamn och med beskrivningen utfälld. Det som hör till Instagram, som Visa översättning och hälsningar till läsaren, tas bort.',
    ],
  },
  {
    version: '1.0.227',
    date: '2026-11-23',
    items: [
      'Bilder laddas snabbare. Små rutor hämtar mindre bilder, och en bild som telefonen redan har visas utan att hämtas igen.',
    ],
  },
  {
    version: '1.0.226',
    date: '2026-11-22',
    items: [
      'Månadsvyn i Planerare öppnar vid den här månaden igen. Den började ett år bakåt när appen startade eller fliken byttes.',
    ],
  },
  {
    version: '1.0.225',
    date: '2026-11-21',
    items: [
      'Statistik i Planerare visar hur ofta det blivit egna måltider. Hämtmat, Äta ute, Bortbjudna och Rester samlas på var sin rad, och ställen som "Hämtmat - Brödernas" räknas under raden.',
    ],
  },
  {
    version: '1.0.224',
    date: '2026-11-21',
    items: [
      'I ett öppnat recept står antalet ingredienser bredvid rubriken Ingredienser.',
    ],
  },
  {
    version: '1.0.223',
    date: '2026-11-20',
    items: [
      'Recept från engelska sidor får svenska mått: cups blir dl, ounces och pounds blir gram, °F blir °C och inches blir cm. Texten översätts inte.',
    ],
  },
  {
    version: '1.0.222',
    date: '2026-11-19',
    items: [
      'Portionerna du väljer för middag och lunch i planeraren hoppar inte längre tillbaka till standard, och de synkas i hushållet.',
      'När receptet för en middag tas bort försvinner också rätterna som hörde till middagen, så att de inte kommer med i inköpslistan.',
    ],
  },
  {
    version: '1.0.221',
    date: '2026-11-19',
    items: [
      'En middag med fler än tre rätter får bilden som ett rutnät: fyra rätter blir 2 x 2, fem blir två rutor över tre och så vidare.',
    ],
  },
  {
    version: '1.0.220',
    date: '2026-11-19',
    items: [
      'Ingredienser som du bockat av i ett öppnat recept kommer inte med när receptet läggs i inköpslistan.',
      'En middag i planeraren kan ha flera rätter, till exempel bakpotatis med olika röror. Tryck på Lägg till rätt under middagen. Varje rätt har egna portioner och kommer med i inköpslistan.',
      'En middag med flera rätter får bilden delad i en del per rätt, i dagvyn, veckan och månadsvyn. Trycker du på en rätts del i dagvyn öppnas det receptet.',
    ],
  },
  {
    version: '1.0.219',
    date: '2026-11-18',
    items: [
      'Receptets bild går att flytta och zooma. Tryck på Justera bild under Redigera recept och dra i bilden, eller nyp för att zooma. Utsnittet används i korten, planeraren och de små bilderna.',
    ],
  },
  {
    version: '1.0.218',
    date: '2026-11-18',
    items: [
      'Planeraren följer inställningen Portioner som standard: en middag på en dag som saknar middag får det antalet portioner. Byter du rätt behålls de portioner du valt.',
    ],
  },
  {
    version: '1.0.217',
    date: '2026-11-18',
    items: [
      'Ett recept öppnas alltid för 4 portioner, och kundvagnen på receptkortet lägger till ingredienser för 4 portioner, oavsett hur många receptet är skrivet för. Antalet ändras under Inställningar, Recept, Portioner som standard.',
    ],
  },
  {
    version: '1.0.216',
    date: '2026-11-18',
    items: [
      'Recepten kan sorteras på Lagat flest gånger och Lagat minst gånger. Det räknas från planeraren: de dagar före i dag som receptet var middag eller lunch.',
      'Ett öppnat recept har en knapp med en penna högst upp för att redigera receptet.',
      'Bröd är en egen kategori, med underkategorierna Matbröd & Limpor, Frallor & Småbröd, Surdeg, Focaccia & Flatbröd, Knäckebröd & Tunnbröd och Scones & Snabbröd. Bröd du sparat under Frukost visas där nu, och nya brödrecept hamnar där av sig själva.',
    ],
  },
  {
    version: '1.0.215',
    date: '2026-11-18',
    items: [
      'Näringsvärdet känner igen fler asiatiska ingredienser, som hoisinsås, ostronsås, gochujang, mirin, currypasta, rispapper, nori, kimchi, pak choi och kinakål. Fisksås, sweet chilisås, wasabi, vattenkastanjer och olika nudlar räknas nu som sig själva i stället för som något som liknar dem.',
    ],
  },
  {
    version: '1.0.214',
    date: '2026-11-18',
    items: [
      'Ingredienserna i ett recept kan delas upp under rubriker, till exempel Hoisin-köttfärs och Chilimajonnäs. Skriv rubriken med kolon på en egen rad i rutan för ingredienser, som Chilimajonnäs:. Rubrikerna följer med från webbsidor, inklistrad text och foton, och syns i den sparade bilden.',
    ],
  },
  {
    version: '1.0.213',
    date: '2026-11-18',
    items: [
      'Recept från matbloggar får inte längre lästiden som tillagningstid, till exempel 3 min när inlägget tar 3 minuter att läsa.',
    ],
  },
  {
    version: '1.0.212',
    date: '2026-11-15',
    items: [
      'Flera recept kan vara minimerade samtidigt, upp till sex. Svep åt sidan i rutan ovanför menyn för att byta mellan dem, eller tryck på prickarna. Det senast minimerade receptet visas först.',
    ],
  },
  {
    version: '1.0.211',
    date: '2026-11-15',
    items: [
      'Receptkorten visar en ikon för kategorin, som Varmrätt eller Efterrätt, och en klocka framför tiden. Tiden står i minuter, till exempel 90 min, så att svårighetsgraden alltid får plats. I listvyn visas kategorin bara som ikon.',
      'En lunch med rester visar fotot från receptet den kommer från, i stället för matlådan.',
    ],
  },
  {
    version: '1.0.210',
    date: '2026-11-15',
    items: [
      'Slumpa veckan, Spara bild och Töm vecka längst ner i planeraren har ikoner. Spara som bild heter nu Spara bild.',
    ],
  },
  {
    version: '1.0.209',
    date: '2026-11-15',
    items: [
      'En vecka i planeraren kan sparas som bild. Tryck på Spara som bild längst ner i Dag eller Vecka. Bilden har A4-format med en rad per dag, med middag och lunch, och går att skriva ut.',
    ],
  },
  {
    version: '1.0.208',
    date: '2026-11-13',
    items: [
      'Ett recept kan ha upp till 100 portioner, både när du ändrar antalet i receptet och när du sparar det. Förut gick det bara till 24.',
      'I planeraren visar den valda knappen sitt namn, till exempel Dag eller Månad, bredvid ikonen. Månadsvyn och statistiken har ingen egen rubrik överst längre.',
    ],
  },
  {
    version: '1.0.207',
    date: '2026-11-13',
    items: [
      'Statistiken på dator visar Oftast lagat och Sorter bredvid varandra.',
      'På dator går det gröna fältet högst upp ända ut till skärmens kanter på alla sidor, och raden under menyn börjar i samma kant som sidans innehåll.',
    ],
  },
  {
    version: '1.0.206',
    date: '2026-11-13',
    items: [
      'Statistiken har en egen knapp i planeraren, till vänster om Dag, Vecka och Månad. Tryck på den igen för att gå tillbaka till dagen.',
      'Receptbilden som sparas eller delas har inga linjer mellan ingredienserna och stegen.',
      'Planeraren hoppar inte längre ner till botten när du går från Månad tillbaka till Dag eller Vecka.',
      'På dator är toppen grön som på telefonen: menyn och raden under den med kategorier, vecka eller inköpslista är ett grönt fält.',
    ],
  },
  {
    version: '1.0.205',
    date: '2026-11-13',
    items: [
      'Statistik i planeraren, under den nya ikonen bredvid Dag, Vecka och Månad. Den visar vilka rätter ni lagat oftast och hur middagarna fördelar sig på fisk, kyckling, kött och vegetariskt, för de senaste 30 dagarna, månaden, året eller hela tiden. Bara dagar till och med i går räknas.',
    ],
  },
  {
    version: '1.0.204',
    date: '2026-11-13',
    items: [
      'Knapparna för Dag, Vecka och Månad i planeraren är kalenderikoner i stället för text. Håll musen över en knapp på dator för att se namnet.',
      'På dator finns ingen veckovy i planeraren längre, eftersom dagvyn redan visar veckans dagar bredvid dagen. Där väljer du mellan Dag och Månad. På telefonen finns Vecka kvar.',
    ],
  },
  {
    version: '1.0.203',
    date: '2026-11-13',
    items: [
      'Planeraren på dator: veckan visas som sju kolumner med stora bilder, rättens hela namn och lunchen under. På mellanstora skärmar visas en dag per rad.',
      'Månadsvyn på dator: en hel månad får plats på skärmen, månaden och veckodagarna står kvar överst när du skrollar, varje dag visar sitt datum och rättens namn syns när du håller musen över bilden.',
    ],
  },
  {
    version: '1.0.202',
    date: '2026-11-13',
    items: [
      'Sök på flera ingredienser samtidigt, till exempel kyckling kokosmjölk, så får du de recept som har allt du skrev. OCH (eller AND) gör samma sak. Med ELLER (eller OR) räcker det att receptet har ett av orden, till exempel lax eller torsk. Parenteser grupperar: (lax eller torsk) och citron.',
      'Svep åt sidan i veckovyn i planeraren för att byta vecka, på samma sätt som du byter dag i dagvyn.',
      'Pannkakor är borttaget från snabbvalen under Egen måltid i planeraren.',
    ],
  },
  {
    version: '1.0.201',
    date: '2026-11-13',
    items: [
      'Tryck på kategorin eller en underkategori i ett recept, till exempel Varmrätt eller Fisk, för att se alla recept som har den. Startskärmen visas då med det filtret valt.',
    ],
  },
  {
    version: '1.0.200',
    date: '2026-11-13',
    items: [
      'Bilderna i rutorna när du väljer middag tonas in mjukt över den förra bilden, i stället för att byta direkt.',
    ],
  },
  {
    version: '1.0.199',
    date: '2026-11-13',
    items: [
      'Planeraren har en månadsvy. Välj Månad uppe till höger för att se bilden på varje dags middag. Månaderna ligger under varandra, så du skrollar uppåt till de som varit och neråt till de som kommer. Tryck på en dag för att öppna den.',
    ],
  },
  {
    version: '1.0.198',
    date: '2026-11-13',
    items: [
      'Bilderna i rutorna när du väljer middag byts oftare och mer oregelbundet. Rutor som stått still länge byter gärna först, och två rutor bredvid varandra byter inte direkt efter varandra.',
    ],
  },
  {
    version: '1.0.197',
    date: '2026-11-13',
    items: [
      'När du väljer middag eller lunch i planeraren kan du välja hur lång tid rätten får ta: högst 15, 30 eller 45 minuter eller 1 timme. Tryck på samma tid igen för att visa alla.',
      'Bilderna i rutorna när du väljer middag byts lugnare: en ruta i taget, i slumpad ordning, med mjukare övertoning. Samma bild visas inte i två rutor samtidigt.',
      'Fotade receptsidor där ingredienserna står tätt intill texten läses bättre. Ingredienserna och stegen hålls isär, och ett ord som är avstavat vid radslut blir ett ord igen.',
    ],
  },
  {
    version: '1.0.195',
    date: '2026-11-12',
    items: [
      'Det är svårare att råka svepa bort en vara i inköpslistan. Raden måste dras halvvägs, och ett svep som avbryts tar aldrig bort något.',
    ],
  },
  {
    version: '1.0.194',
    date: '2026-11-12',
    items: [
      'En sparad lista som bild eller text har rubriken Inköpslista och listans namn, till exempel Inköpslista - Stugan. Under rubriken står bara datumet.',
    ],
  },
  {
    version: '1.0.193',
    date: '2026-11-12',
    items: [
      'Inköpslistan går att dela och spara som bild. Tryck på dela-knappen i Inköp.',
      'Receptbilden har formen av ett A4-ark, så den blir snygg utskriven, och har plats för hålslag i vänsterkanten.',
      'Receptbilden visar ikonen för svårighetsgrad.',
    ],
  },
  {
    version: '1.0.192',
    date: '2026-11-12',
    items: [
      'Rutnätet med kategorier när du väljer middag har rundade hörn längst ut.',
    ],
  },
  {
    version: '1.0.191',
    date: '2026-11-12',
    items: [
      'När du väljer middag eller lunch i planeraren visas kategorierna som ett rutnät med bilder.',
    ],
  },
  {
    version: '1.0.190',
    date: '2026-11-12',
    items: [
      'Specialkost står på samma rad som underkategorierna i ett öppnat recept, i gråblått.',
      'Med ett minimerat recept eller en timer igång går det att skrolla fram knapparna längst ner, som Töm hela listan.',
    ],
  },
  {
    version: '1.0.189',
    date: '2026-11-12',
    items: [
      'I ett öppnat recept syns huvudkategorin, till exempel Varmrätt, i mörkgrönt bland underkategorierna.',
    ],
  },
  {
    version: '1.0.188',
    date: '2026-11-12',
    items: [
      'Ett öppnat recept visar kategori och underkategorier som små etiketter under tiden, med specialkost i grönt på en egen rad.',
    ],
  },
  {
    version: '1.0.187',
    date: '2026-11-12',
    items: [
      'Under Inställningar, Nya underkategorier, finns förslag på de nya underkategorierna för recept som sparades innan de fanns. Du väljer vilka som ska sparas.',
    ],
  },
  {
    version: '1.0.186',
    date: '2026-11-12',
    items: [
      'Nya underkategorier: Pizza, Paj, Wraps & Bröd, Bowls, Medelhav & Mellanöstern, Grill, Bröd, Yoghurt & Fil, Marinader & Rubs, Proteinrikt och Barnvänligt.',
      'Några underkategorier har fått samma namn överallt, till exempel Sallader och Smoothies & Bowls. Kladdkaka ingår nu i Bakverk & Kakor.',
      'Ett öppnat recept visar kategori och underkategorier under bilden.',
      'Egna inköpslistor tas bort med papperskorgen på listans rad i Listor.',
    ],
  },
  {
    version: '1.0.185',
    date: '2026-11-12',
    items: [
      'Ett öppnat recept fyller hela skärmen på telefonen.',
    ],
  },
  {
    version: '1.0.184',
    date: '2026-11-12',
    items: [
      'Receptkorten visar svårighetsgraden med samma ikon som i receptet.',
      'Uppdateringar sker i tysthet. Inget meddelande visas längre när appen har uppdaterats.',
    ],
  },
  {
    version: '1.0.183',
    date: '2026-11-12',
    items: [
      'Receptkorten på startsidan är lägre, så att fler recept syns på en gång.',
    ],
  },
  {
    version: '1.0.182',
    date: '2026-11-12',
    items: [
      'Appen uppdateras av sig själv när du öppnar den igen, om inget recept eller någon ruta är öppen. Annars kommer en fråga som förut.',
    ],
  },
  {
    version: '1.0.181',
    date: '2026-11-11',
    items: [
      'Ungefärlig kostnad är borttagen.',
    ],
  },
  {
    version: '1.0.180',
    date: '2026-11-11',
    items: [
      'Ungefärlig kostnad: tryck på mängden i inköpslistan och skriv vad varan kostar. Listan och recepten visar sedan ungefär vad allt kostar. Det går att stänga av i Inställningar.',
      'Byt ut en ingrediens i ett recept, till exempel grädde mot havregrädde, utan att receptet ändras. Inköpslistan och näringsvärdet räknar med bytet.',
    ],
  },
  {
    version: '1.0.179',
    date: '2026-11-11',
    items: [
      'Fliken högst upp i Inköp heter som listan du har öppen. Tryck på den igen för att byta lista eller skapa en ny.',
      'Meddelanden högst upp sveps bort antingen uppåt eller åt sidan, inte snett.',
    ],
  },
  {
    version: '1.0.178',
    date: '2026-11-11',
    items: [
      'Har du sparade inköpslistor väljer du vilken lista ett recept ska läggas i när du lägger till det. Inköpslista är förvald.',
    ],
  },
  {
    version: '1.0.177',
    date: '2026-11-11',
    items: [
      'Du kan ha flera inköpslistor, till exempel en till stugan. Tryck på listans namn högst upp i Inköp för att byta lista eller skapa en ny. Recept och planeraren lägger fortfarande i Inköpslista.',
    ],
  },
  {
    version: '1.0.176',
    date: '2026-11-11',
    items: [
      'Tryck på mängden på en rad i inköpslistan för att ändra vara, mängd och enhet.',
      'Visas inköpslistan utan kategorier blir den också utan kategorier när du kopierar eller delar den.',
    ],
  },
  {
    version: '1.0.175',
    date: '2026-11-11',
    items: [
      'Trycker du på Recept när du redan är i recepten hoppar sidan till sökfältet och tangentbordet öppnas.',
    ],
  },
  {
    version: '1.0.174',
    date: '2026-11-10',
    items: [
      'När ett steg anger ett intervall, som ca 10-20 min, går tiden att välja med minus och plus innan timern startar.',
    ],
  },
  {
    version: '1.0.173',
    date: '2026-11-10',
    items: [
      'Under näringstabellen visar Visa per ingrediens vad varje ingrediens ger i energi, kolhydrater, protein och fett, och vad den räknats som.',
    ],
  },
  {
    version: '1.0.172',
    date: '2026-11-10',
    items: [
      'En ingrediens kan kopplas till en färdig vara från Open Food Facts under Redigera recept, Näringsvärde. Sök på namn eller streckkod, så används förpackningens näringsvärden.',
    ],
  },
  {
    version: '1.0.171',
    date: '2026-11-10',
    items: [
      'Näringsvärdet känner igen många fler livsmedel, nästan 700 råvaror från Livsmedelsverket, och flera felaktiga träffar är rättade, som sockerfri läsk och ostsås.',
      'Under näringstabellen står vilka ingredienser som inte räknats och varför. Saknas något med mängd syns en varning överst.',
      'Ingredienser i äldre recept där mängden hamnat i namnet, som 400 g krossade tomater, rättas när receptet öppnas.',
      'Ordet färg i ett steg markeras inte längre som färs.',
    ],
  },
  {
    version: '1.0.170',
    date: '2026-11-10',
    items: [
      'Näringsvärden som räknas från ingredienserna använder nu Livsmedelsverkets livsmedelsdatabas och deras uppmätta vikter per dl och styck, och stämmer bättre.',
      'Vikter som står i ingrediensen räknas med, som "à 0,5 g" och "(ca 300 g)".',
    ],
  },
  {
    version: '1.0.169',
    date: '2026-11-10',
    items: [
      'Näringsvärde per 100 g fylls i för sig i Redigera recept och ändrar inte portion eller hela rätten.',
    ],
  },
  {
    version: '1.0.168',
    date: '2026-11-10',
    items: [
      'Näringsvärdet går att skriva in under Redigera recept, per portion, per 100 g eller för hela rätten. De andra räknas ut av sig själva.',
      'Fotade receptsidor läses del för del: spalter, rutor och tabeller hålls isär, och berättelser, dryckestips och näringsrutor runt receptet hoppas över.',
    ],
  },
  {
    version: '1.0.167',
    date: '2026-11-10',
    items: [
      'Näringsvärde under Anteckningar i varje recept: per portion, per 100 g och för hela rätten. Recept från webbsidor får sidans värden, egna recept räknas ut från ingredienserna.',
      'Fotade recept med liten text eller ljus text på mörk botten läses bättre.',
      'Ett steg som "Stek i ca 8-10 minuter" delas inte längre i två.',
    ],
  },
  {
    version: '1.0.166',
    date: '2026-11-10',
    items: [
      'Recept från ica.se går att läsa in via länk.',
      'Recept från länk får med garnering utan mängd, som citronskivor, och tips blir inte ett eget steg.',
      '1 purjolök (à ca 300 g) blir 1 purjolök i stället för 300 g.',
    ],
  },
  {
    version: '1.0.165',
    date: '2026-11-10',
    items: [
      'Recept utan bild visas med en grå ruta och Ingen bild vald i stället för ett foto av en sallad.',
      'Ett fotograferat recept får inte längre fotot som bild.',
      'Egen måltid i Planerare visar namnet med en ikon som passar, som en matlåda för Rester och en påse för Hämtmat.',
    ],
  },
  {
    version: '1.0.164',
    date: '2026-11-09',
    items: [
      'Inklistrad recepttext hamnar i rätt rutor oftare, även med emojis, osynliga tecken, tabeller, kommalistor och rader som Laxfilé: 500 g.',
      'Drinkar och recept med bara en ingrediens går att läsa in från länk.',
      'Planeraren visar vilka måltider som redan finns i inköpslistan, och de läggs inte till en gång till.',
      'Samma vara i olika mått, som dl och msk eller g och kg, läggs ihop i inköpslistan.',
      '1 timme och 15 minuter i ett steg blir en timer.',
      'Stegen får inte längre dubbla nummer när receptet sparas.',
      'Maträttens namn står på en rad i planeraren.',
    ],
  },
  {
    version: '1.0.163',
    date: '2026-11-08',
    items: [
      'Recept från länk tappar inte längre tal i stegen, som 4:an i Dela varje potatisbulle i 4.',
      'Potatisbullar och liknande räknas som mat, inte efterrätt.',
    ],
  },
  {
    version: '1.0.162',
    date: '2026-11-08',
    items: [
      'I Gör så här visar tomaterna mängden för flera tomater och tomaten mängden för en, när receptet har båda. Rätter som tomatsalsa räknas inte som ingrediensen.',
    ],
  },
  {
    version: '1.0.161',
    date: '2026-11-08',
    items: [
      'Mängderna i Gör så här bryts i stället för att gå utanför skärmen, och visar bara ingrediensens namn utan till exempel gärna kvisttomater.',
      'Ord som jalapeños delas inte längre av mängden.',
    ],
  },
  {
    version: '1.0.160',
    date: '2026-11-08',
    items: [
      '4 stora tomater, 3 större potatisar och 3 st ägg tolkas rätt när du lägger till ett recept.',
      'Långa ord och webbadresser i ett öppnat recept bryts i stället för att hamna utanför skärmen.',
    ],
  },
  {
    version: '1.0.159',
    date: '2026-11-08',
    items: [
      'Appen gissar svårighetsgraden när ett recept läggs till, och för recept som saknar en. Den går att ändra.',
      'Svårighetsgraderna heter Lätt, Normal och Avancerad.',
    ],
  },
  {
    version: '1.0.158',
    date: '2026-11-08',
    items: [
      'Ljust läge är standard. Mörkt eller System väljs under Utseende i Inställningar.',
    ],
  },
  {
    version: '1.0.157',
    date: '2026-11-07',
    items: [
      'Utan kategorier i inköpslistan visar alla varor i en lista. Ordningen på avdelningarna ändras under butiksknappen.',
    ],
  },
  {
    version: '1.0.156',
    date: '2026-11-07',
    items: [
      'En rad som Salt och limejuice räknas inte längre som basvara. Bara rader där allt är basvaror gör det.',
      'De gröna topparna är mer genomskinliga när du skrollar.',
    ],
  },
  {
    version: '1.0.155',
    date: '2026-11-07',
    items: [
      'Större text i inköpslistan på den yttre skärmen.',
    ],
  },
  {
    version: '1.0.154',
    date: '2026-11-07',
    items: [
      'Inköpslistan på den yttre skärmen fungerar som den vanliga: avbockade varor står kvar överstrukna i sin avdelning, svep åt vänster tar bort en vara, och ett långt tryck öppnar en meny för att ändra eller ta bort.',
    ],
  },
  {
    version: '1.0.153',
    date: '2026-11-07',
    items: [
      'Inköpslistan på den yttre skärmen har grön topp med antal kvar, ikoner vid avdelningarna och kommentarer under varorna.',
      'På den yttre skärmen står en avbockad vara kvar en stund, så att ett nytt tryck ångrar. Skärmen hålls vaken medan listan är öppen.',
    ],
  },
  {
    version: '1.0.152',
    date: '2026-11-07',
    items: [
      'Veckoplan heter Planerare.',
      'Planeraren, inköpslistan och inställningarna har samma gröna, lite genomskinliga topp som receptlistan på telefonen.',
    ],
  },
  {
    version: '1.0.151',
    date: '2026-11-07',
    items: [
      'Receptlistans gröna topp är lite genomskinlig, som bottenmenyn.',
    ],
  },
  {
    version: '1.0.150',
    date: '2026-11-07',
    items: [
      'Sök och kategorier står kvar överst när receptlistan skrollas, och veckan står kvar överst i veckoplanen.',
    ],
  },
  {
    version: '1.0.149',
    date: '2026-11-07',
    items: [
      'Sökfältet och kategorierna i receptlistan ligger på grön bakgrund på telefonen.',
    ],
  },
  {
    version: '1.0.148',
    date: '2026-11-07',
    items: [
      'Svep en vara åt vänster i inköpslistan för att ta bort den. Ångra lägger tillbaka den.',
      'Alla knappar går att träffa på minst 44 × 44 pixlar, även de som ser mindre ut.',
      'Mindre bilder i listvyn för recept, så att namnen får mer plats.',
    ],
  },
  {
    version: '1.0.147',
    date: '2026-11-07',
    items: [
      'Lunch utan vald rätt visar en matlåda och Ingen lunch vald, med samma form som när en lunch är vald.',
      'Rättens namn får plats på två rader i veckovyn och på lunchraden, så långa namn syns hela.',
    ],
  },
  {
    version: '1.0.146',
    date: '2026-11-07',
    items: [
      'Meddelandena överst, som Ångra och Det finns en ny version, går att svepa bort uppåt eller åt sidan.',
      'En dag utan middag har samma form som en med middag, så knapparna inte flyttar sig när du väljer.',
    ],
  },
  {
    version: '1.0.145',
    date: '2026-11-07',
    items: [
      'Ändra namn, mängd och enhet på varor i inköpslistan, via de tre prickarna vid varan.',
      'Byt kategori i inköpslistan öppnas igen.',
    ],
  },
  {
    version: '1.0.144',
    date: '2026-11-07',
    items: [
      'Appen kommer ihåg kategori, filter, sortering och Dag eller Vecka i veckoplanen, även när den stängs.',
      'Hjärtat och Alla står still när kategorierna skrollas i sidled.',
      'Butik, Fäll ihop och Ordna står på samma rad i inköpslistan.',
    ],
  },
  {
    version: '1.0.143',
    date: '2026-11-07',
    items: [
      'Tryck på bilden i ett recept för att se den i helskärm. Dubbeltryck eller nyp för att zooma.',
      'Dagarna i veckovyn är lika höga med och utan middag, så inget hoppar när du väljer.',
    ],
  },
  {
    version: '1.0.142',
    date: '2026-11-07',
    items: [
      'I veckovyn öppnas valet av middag direkt för en tom dag, och du stannar kvar i veckan.',
      'Lunch läggs till och middagen tas bort, med papperskorgen, direkt från veckovyn.',
      'När någon bockar av en vara i inköpslistan syns det direkt hos de andra i hushållet.',
      'Inköpslistan hämtas på nytt när appen öppnas efter en stund.',
    ],
  },
  {
    version: '1.0.141',
    date: '2026-11-07',
    items: [
      'Bottenmenyn är ljusgrön längst ner och vit upptill, och plusknappen har ingen vit ring.',
    ],
  },
  {
    version: '1.0.140',
    date: '2026-11-07',
    items: [
      'Kött & Färs är uppdelat i Nöt, Fläsk, Lamm, Vilt och Färs. Recept som redan finns sorteras om efter namn och ingredienser.',
    ],
  },
  {
    version: '1.0.139',
    date: '2026-11-07',
    items: [
      'Recepten kan visas som en lista med liten bild. Byt vy med ikonen bredvid sorteringen.',
      'Favoriter är ett hjärta först i raden med kategorier.',
    ],
  },
  {
    version: '1.0.138',
    date: '2026-11-07',
    items: [
      'Nyheter och Användarvillkor under Om appen i Inställningar.',
      'Radera allt under Avancerat tar bort dina uppgifter ur databasen och från telefonen.',
      'En länk till MatKlar som delas i en chatt visar en bild och en kort beskrivning.',
      'Att ta bort ett hushåll tar nu bort det ur databasen också, inte bara från telefonen.',
    ],
  },
  {
    version: '1.0.137',
    date: '2026-11-07',
    items: [
      'Slumpa veckan i veckoplanen fyller dagarna som saknar middag.',
      'På bred skärm står receptets bild till vänster över ingredienserna, och kolumnerna skrollar var för sig.',
      'På bred skärm ligger timern och det minimerade receptet nere till höger.',
      'Grå platshållare medan recept och bilder laddas.',
      'Inköpslistan visas ensam och med stor text på den yttre skärmen på vikbara telefoner.',
      'Egna typsnitt, appikoner och en sida om personuppgifter.',
    ],
  },
  {
    version: '1.0.128',
    date: '2026-11-06',
    items: [
      'Mörkt läge, under Utseende i Inställningar.',
      'Sortera recepten, även på svårighetsgrad.',
      'Dela recept med en länk eller som bild till dem som inte är med i hushållet.',
      'Timern finns kvar när receptet stängs, och ett recept kan minimeras ovanför bottenmenyn.',
      'Mängderna står i parentes efter ingredienserna i Gör så här.',
      'Middag heter Varmrätt, eftersom den kan ätas både till lunch och middag.',
      'Inköpslistan från veckoplanen tar bara med dagar från i dag och framåt.',
      'Rester från middagen kan bli lunch nästa dag.',
      'Svårighetsgrad på recepten, och Slumpa med animation i veckoplanen.',
      'Appen säger till när det finns en ny version.',
    ],
  },
];
