# RoskildeProgram

Selvstændigt repository til indsamling og publicering af Roskilde Festivals programdata.

- Officiel kilde: https://www.roskilde-festival.dk/program
- Data: [data/2027/lineup.json](data/2027/lineup.json)
- Manuelle rettelser: [overrides/2027.json](overrides/2027.json)
- Schema: [schemas/lineup.schema.json](schemas/lineup.schema.json)

Krav: Node.js 20+. Kør `npm test` og `npm run sync`. Daglig GitHub Action kan også startes manuelt. Synkroniseringen har sikkerhedsstop ved uventet datatab og bevarer eksisterende programfelter, når den officielle side ikke oplyser nye værdier.

Publiceret JSON: https://raw.githubusercontent.com/Jaisper/RoskildeProgram/main/data/2027/lineup.json
