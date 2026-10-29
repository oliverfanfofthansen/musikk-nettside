# Musikkbibliotek

En responsiv albumsamling i HTML, CSS og JavaScript, med 47 album fra 30 artister.
Alle albumdata ligger i `data.json`. Coverne ligger lokalt i `images/`;
siden trenger ingen ekstern musikk-API ved bruk.

## Kjør lokalt

Med Node.js installert, kjør følgende i prosjektmappen (ingen pakker trenger å installeres):

```sh
node server.cjs
```

Åpne [http://127.0.0.1:5173](http://127.0.0.1:5173).
La serveren kjøre mens du bruker siden; stopp med Ctrl+C når du er ferdig.
Du kan også bruke **Live Server** på `index.html` i VS Code.
Hvis npm er tilgjengelig, kan serveren også startes med `npm start`.
Direkte åpning med `file://` fungerer ikke med nettleserens henting av JSON.

Alle covere lastes ved åpning. Albumkortene gjenbrukes ved filtrering og sortering,
slik at de innlastede bildene beholdes.

Kjør `node scripts/check-data.cjs` for kontroll av ID-er og referanser, eksakte
filnavn og bildeformatet til alle coverfilene. `npm run check` utfører i tillegg
syntakskontroll og regresjonstester når npm er tilgjengelig.
Testene kan også kjøres direkte med `node scripts/library.test.cjs`.

## Datastruktur

- `schemaVersion`: versjonen av dataformatet.
- `collection`: navn og `featuredAlbumId` for albumet øverst på siden.
- `artists`: artister med unik `id` og `name`.
- `genres`: sjangre med unik `id` og `name`.
- `albums`: album som viser til artister og sjangre via ID-er.

Eksempel på et album:

```json
{
  "id": "master-of-puppets",
  "title": "Master of Puppets",
  "artistId": "metallica",
  "year": 1986,
  "genreIds": ["metal"],
  "cover": {
    "src": "images/Metallica_-_Master_of_Puppets_cover.jpg",
    "alternates": []
  },
  "description": "En kort beskrivelse av albumet."
}
```

For å legge til et album:

1. Legg coveret i `images/`. Filnavn og store/små bokstaver må stemme nøyaktig.
2. Legg til artisten i `artists` hvis den ikke finnes.
3. Bruk eksisterende sjanger-ID-er, eller legg til nye i `genres`.
4. Legg albumobjektet i `albums` med unik ID og referanser til artist og sjangre.

Sjangre, tiår, antall album og søkeresultater oppdateres automatisk.
Rekkefølgen i `albums` er sidens «Utvalgt rekkefølge».
Årstallet angir originalutgivelsen, også når coveret kommer fra en remastret utgave.

JavaScript validerer datastrukturen, unike ID-er og alle referanser før visning.
Ved feil vises en forklaring og mulighet til å prøve igjen.
Album uten tilgjengelig cover får et reservebilde.
Hvis `cover.alternates` inneholder lokale bildestier, prøves disse først når
hovedcoveret ikke kan lastes. Alternative covere fra den sammenslåtte katalogen er beholdt.

## Funksjoner

Søk på tvers av album, artist, sjanger og år, kombinert med sjanger- og tiårsfilter.
Søkeforslag viser uthevede treff og kan velges med piltaster og Enter.
Escape eller Tab lukker forslagslisten. Forslagene følger gjeldende filtre og sortering.
Sorter etter tittel, artist eller år. Åpne et album for detaljer, eller bruk
«Overrask meg» for et tilfeldig album fra hele samlingen.
Albumvinduet støtter tastaturnavigasjon og lukkes med Escape.
Sist valgte album markeres i galleriet. Alfabetisk sortering bruker norsk
rekkefølge og ignorerer innledende «The» i album- og artistnavn.

## Kilder

Opprinnelige og innkommende coverfiler er beholdt. Nedlastede covere er hentet fra
[Apple Music / iTunes](https://music.apple.com/); kildeadressen ligger i
`cover.sourceUrl` på de nye albumene. Coverrettighetene tilhører de respektive rettighetshaverne.
Beskrivelsene er skrevet for dette biblioteket.

Utgivelsesinformasjon er kontrollert mot blant annet
[Metallicas diskografi](https://www.metallica.com/releases/?srule=old-to-new),
[Pink Floyds diskografi](https://archive.pinkfloyd.com/music/albums),
[Nirvanas diskografi](https://www.nirvana.com/music/) og albumoppføringene hos Apple Music.
