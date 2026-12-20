# RoskildeProgram · 2027

Selvstændig datakilde uden brugerflade. Hent [lineup.json](https://raw.githubusercontent.com/Jaisper/RoskildeProgram/main/data/2027/lineup.json). Git-historikken viser ændringer og tidligere versioner.

## Drift

Brug Node 24, curl og npm. Kør fra projektroden.

```sh
npm ci --ignore-scripts
npm test
npm run sync
npm test
git diff -- data/2027/lineup.json
```

CI tester uden livekald. [Live](https://github.com/Jaisper/RoskildeProgram/actions/workflows/sync-program.yml) kører dagligt kl. 05.17 UTC eller manuelt på main. Jobbet tester før og efter, committer kun ændret lineup og sammenligner GitHubs offentlige svar byte for byte. Cache kan udløse fejl efter et vellykket push. Kontrollér derfor commit og endpoint før genkørsel. Ved samtidige commits afvises et forældet push. Ingen force-push.

## Kilder og kontrakt

[Programmet](https://www.roskilde-festival.dk/program) leverer LineupOverview i Next.js JSON. parse5 finder scriptet. Vi læser musikprofilernes headline, superscript, subheader og eventuelle eksplicitte genres. Beskrivelser krediteres via descriptionSource og descriptionUrl. Historiske AI-resuméer og udokumenterede genrer indgår ikke. Sitemap bruges kun til kontrol. [Robots](https://www.roskilde-festival.dk/robots.txt) kontrolleres før indsamling. Ingen API-kald. Profiler læses én ad gangen med pause, timeout og højst to genforsøg ved midlertidige fejl.

[Schema](schemas/lineup.schema.json) er uændret. Ajv validerer Draft 2020-12. Derudover kontrolleres unikke nøgler, festival, år og referencer. Artist-ID følger profilens URL med to historiske aliaser for Emma Sehested Høeg og Patti Smith Quartet. Ved ændrede URL'er skal aliaslisten gennemgås. firstSeen angiver første observation i datasættet, ikke festivalens annonceringsdato.

ArticleHero.appearences er kilden til dato, scene og lokal spilletid. År 0001 betyder ukendt. Der udledes intet fra brødtekst, og en sluttid efter midnat kan være numerisk mindre end starten. Flere koncerter får egne ID'er og matches på programfelter. Uden stabile koncertnøgler hos udgiveren kræver samtidige flytninger manuel kontrol.

## Kvalitet og fejl

Ved første afstemning den 20. december 2026 blev 46 tidligere ID'er genkendt. G Jones B2B Eprom kom til. Tre udokumenterede poster (Celso Piña, Denzel Curry og Putumayo) blev frasorteret ved engangsimport. Oprindelige værdier findes i [arkivet](https://github.com/Jaisper/RoskildeProgram/tree/162db4d25cc31368588d5cb65cf416e349c6bba7). Ingen af de tre blev markeret aflyst.

Officielle værdier har førsteprioritet. Tidligere oplysninger bevares ved huller. [Manuelle felter](overrides/2027.json) udfylder resterende huller pr. koncert-ID eller kunstner-ID for første koncert. Live-loggen viser undtagelser. En rettelse af et allerede udfyldt felt kræver også kontrol af lineup. Brug kun status cancelled med evidence som link til festivalens bekræftelse. Programmet reagerer også på eksplicit cancelled=true eller etiketten Aflyst/Cancelled på koncerten. Genindsættelse kræver manuel kontrol.

Manglende profiler på listen logges og bevares. Over 20 % manglende kunstnere, HTTP-fejl, ukendt struktur, ugyldige referencer og tvetydige flytninger stopper kørslen før publicering. Kontrollér kilden og ret parser, aliaser eller data med tilhørende test. Ved behov kan en tidligere version gendannes med git restore fra et kendt godt commit og et nyt valideret commit. Ændringer af festivalens interne JSON kan kræve tilpasning, især når de fulde spilletider frigives.

Ved importen var 20 af de 25 manuelle datoer bekræftet. De fem øvrige ligger i [karantæne](overrides/unverified-2027.json) og læses aldrig af synkroniseringen. Den aktive fil er derfor oprindeligt tom. Under 40 profiler eller 20 daterede koncerter udløser også stop. Der er ingen garanti for registrering af aflysninger, der alene meddeles i nyheder eller fritekst. Kildens markering af nye navne indgår ikke i ID eller navn. Nye navne kan findes via firstSeen og versionshistorikken.

## NorthSide og Tinderbox 2027

[NorthSide JSON](https://raw.githubusercontent.com/Jaisper/RoskildeProgram/main/data/2027/northside/lineup.json) · [Tinderbox JSON](https://raw.githubusercontent.com/Jaisper/RoskildeProgram/main/data/2027/tinderbox/lineup.json)

Begge bruger samme schema. Workflowet northside.yml kører to uafhængige jobs dagligt 05.37 UTC. Lokalt køres node src/festivals.mjs med argumentet northside eller tinderbox. Kun den aktuelle fil pr. festival publiceres. Git bevarer versionshistorik.

[NorthSide](https://www.northside.dk/da/artists) bruger Nuxt-profilens heroTitle og heroSubtitle. [Tinderbox](https://www.tinderbox.dk/artister/) bruger profilens h1, single-artist__info og oversigtens Magicbox-sektion. Profilstien giver ID med understregning normaliseret til bindestreg. Korte beskrivelser kommer fra profilens indledning. Der søges ikke efter koncertoplysninger i brødtekst.

Disse to adaptere understøtter foreløbig én koncert pr. profil og kun Magicbox som kendt scene. Flere dage i et felt stopper publiceringen. Manglende observationer bevares, og ændrede URL'er skal kontrolleres manuelt. Festivalernes endelige tidsplaner kan kræve nye felter i parseren.
