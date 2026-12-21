# MatKlar (ReceptApp)

Svensk app för recept, veckoplan och inköpslista. React, TypeScript och Vite, med Supabase för synk i hushållet.

## Arbetssätt

- Svara på svenska. Användaren testar på telefon, så beskriv ändringar i vardagliga ord.
- Versionen höjs bara när ändringar läggs ut på `main`, en gång per utläggning och inte vid varje ändring på grenen. Höj den då i `src/version.ts` och `package.json`, och beskriv det användaren märker i `src/data/changelog.ts`, som visas under Nyheter. Där finns en post per dag: en kort text och den senaste versionen den dagen. Läggs en ny version ut samma dag ändras dagens post (version och text) i stället för att en ny läggs till. Om grenen redan har en högre version än `main` som inte är utlagd används den.
- Typkontroll: `npx tsc -p tsconfig.app.json --noEmit`. Före utläggning på `main`: kör `npm run build`, som Vercel gör. Den kontrollerar också `vite.config.ts` (med andra regler, t.ex. filändelse på importer), vilket appens typkontroll inte gör.
- Tolkningen av inklistrad recepttext kontrolleras mot 28 recepttexter med `npx tsx scripts/check-recipe-parser.ts`. Kör den när `parseRawRecipeText` ändras, och lägg till nya texter i `scripts/recipe-parser-cases.ts` när ett recept tolkas fel.
- Sökningen på startskärmen (ord, OCH/AND, ELLER/OR och parenteser, `src/utils/recipeSearch.ts`) kontrolleras med `npx tsx scripts/check-recipe-search.ts`. Kör den när sökningen ändras.
- Hämtning av recept från webblänk kontrolleras mot 14 testsidor (en engelsk med amerikanska mått, en med delarna bara i sidans data som hos Arla) och 15 sidor från bloggar och små sajter utan receptdata (Blogspot, Wix, tabeller, recept i löptext med mera, både direkt och som läsartjänsten ger dem) med `npx tsx scripts/check-web-scraper.mts`. Kör den när `src/services/webRecipeScraper.ts` ändras. Sidorna finns i `scripts/web-recipe-pages.ts` och `scripts/web-recipe-blogs.ts`, och sidor som läsartjänsten r.jina.ai ger tillbaka (som ICA:s, där appens egen server nekas) i `scripts/web-recipe-markdown.ts`. När telefonen inte når läsartjänsten frågar appens server den i stället (`api/fetch-recipe.ts?reader=`). När en riktig sida läses fel: skriv en liknande sida (inte kopierad) i `web-recipe-blogs.ts`.
- Vilka ingredienser orden i Gör så här syftar på, och därmed mängderna som visas där (`src/utils/stepIngredients.ts`), kontrolleras med `npx tsx scripts/check-step-ingredients.ts`. Kör den när uträkningen ändras, och lägg till receptet där när ett steg visar fel mängd.
- Tillagningstiden räknas ut från stegen när sidan eller texten inte anger någon, eller när stegens egna tider visar att den angivna är för kort (`src/utils/cookingTime.ts`). Kontrollera med `npx tsx scripts/check-cooking-time.ts` när uträkningen ändras.
- Näringsvärden räknade från ingredienser kontrolleras mot 36 recept från Arla med `npx tsx scripts/check-nutrition.ts` (lägg till `-v` för varje recept). Kör den när `src/utils/nutrition.ts` ändras. Värdena per 100 g kommer från Livsmedelsverkets livsmedelsdatabas (`src/data/livsmedel.ts`, numret i `lmv`, och för ord som tabellen inte känner ett bredare urval råvaror i `src/data/livsmedel-bas.ts`), och vikter per dl och styck från Livsmedelsverkets PM 2024 där det finns (märkt `PM 2024`). Livsmedel som databasen saknar, som hoisinsås, ostronsås och currypasta, har vanliga värden från förpackningar (märkt `förpackning`).
- Standardportioner: en ingrediens utan mängd ("Laxfilé", "Smör") får ett förslag under ingredienserna i receptformuläret, räknat efter antal portioner (det som inte äts per portion, som smör och stenbitsrom, anges för 4 portioner), som skrivs in i listan när man trycker på det. Mängderna per portion finns i `src/data/standardportioner.ts` och förslagen tas fram i `src/utils/standardPortionLines.ts`. Kontrollera med `npx tsx scripts/check-standard-portions.ts` när de ändras.
- En ingrediens kan kopplas till en färdig vara i Open Food Facts (Redigera recept, Näringsvärde). Sökningen går via `api/food-search.ts`, eftersom Open Food Facts sökning inte svarar webbläsare på andra sajter, och lokalt via `vite.config.ts`. Sökkoden finns i både `src/services/openFoodFacts.ts` och `api/food-search.ts` (en funktion i `api/` kan inte importera appens filer): håll dem lika. Kopplingarna sparas som dolda taggar (`__produkt:`).
- Timerns notis när appen inte är öppen: när en timer startar ber appen `api/timer.ts` att via Upstash QStash anropa `api/timer-fire.ts` när tiden är ute, som skickar en pushnotis (visas av `public/sw.js`). Telefonens del finns i `src/services/timerPush.ts`. Inställningar i Vercel: `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, `VAPID_PUBLIC_KEY` och `VAPID_PRIVATE_KEY` (och `QSTASH_URL` om Upstash anger en). Utan dem frågar appen inte om notiser och timern fungerar som förut.
- Kör appen utan Supabase när du testar, så att riktiga hushållsdata inte ändras.
- `.env.local` och `supabase-config.json` innehåller nycklar och ska inte läggas i Git.
- Mörkt läge: `src/styles/dark.css` tas fram av `python3 scripts/build-dark-theme.py` ur färgerna i klassnamnen. Kör skriptet när en ny färg används, och lägg till en mörk motsvarighet i skriptet om den saknas.
- Tangentbordet ska aldrig öppnas av sig självt när en ruta visas. Använd inte `autoFocus` och fokusera inte textfält när en ruta öppnas.

## Var saker finns

- Kategorier och basvaror: `detectAisle` och `isCommonPantryStaple` i `src/utils/parser/aisles.ts`. Tolkningen av ingredienser och recepttext ligger i `src/utils/parser/`, och `src/utils/ingredientParser.ts` exporterar allt därifrån.
- Hämtning från webblänk: `src/services/webRecipeScraper.ts`, med delarna i `src/services/scraper/`.
- Högtider (underkategorier som Jul, Påsk och Midsommar): `src/utils/holidays.ts`. Under Visa recept för högtider i filtret bockar man ur högtider vars recept inte ska visas. Det gäller receptlistan och all slumpning (startskärmen, en dag i veckoplanen och Slumpa veckan). Valet sparas bara på telefonen, är en egen inställning som inte räknas som filter och som Återställ inte ändrar. Egna högtider läggs till med Ny högtid under Högtid i receptformuläret. De egna högtiderna delas med hushållet i tabellen `household_holidays`, en rad per hushåll (`src/context/useCustomHolidays.ts` och `src/services/sync/holidays.ts`).
- Inköpslistans sammanslagning och valda kategorier: `src/utils/shoppingAggregator.ts`.
- Synk mot Supabase: `src/services/realtimeSync.ts`, med delarna per tabell i `src/services/sync/`. Tabellerna finns i `supabase_schema.sql`.
- Appens data och funktioner: `src/context/RecipeContext.tsx`. Det som läses in vid start finns i `initialState.ts` och sparandet på telefonen i `useLocalPersistence.ts`, i samma mapp.
- Receptsidans delar ligger i `src/components/recipes/detail/`.
- Ändringar i `supabase_schema.sql` måste användaren själv köra i Supabase.

## Publicering

Vercel bygger och publicerar varje ändring på `main` här till matklar.vercel.app. Det som hamnar på `main` går alltså direkt ut till användarna. Det äldre repot `ostermanjonatan-lab/Matklar` och dess adress på GitHub Pages uppdateras inte längre.
