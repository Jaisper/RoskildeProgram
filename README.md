# RoskildeProgram

Selvstændigt repository til indsamling og publicering af Roskilde Festivals programdata.

- Officiel kilde: https://www.roskilde-festival.dk/program
- Data: [data/2027/lineup.json](data/2027/lineup.json)
- Manuelle rettelser: [overrides/2027.json](overrides/2027.json)
- Schema: [schemas/lineup.schema.json](schemas/lineup.schema.json)

Krav: Node.js 20+. Kør `npm test` og `npm run sync`. Bemærk: Roskildes officielle programside returnerede HTTP 403 fra GitHub Actions ved seneste live-test (20.12.2026). Derfor er automatisk tidsplan midlertidigt deaktiveret; workflowet kan startes manuelt, men synkronisering er ikke driftsverificeret. Genaktiver først automatisk kørsel, når en stabil og tilladt datakilde er etableret. Synkroniseringen har sikkerhedsstop ved uventet datatab og bevarer eksisterende programfelter, når den officielle side ikke oplyser nye værdier.

Publiceret JSON: https://raw.githubusercontent.com/Jaisper/RoskildeProgram/main/data/2027/lineup.json
