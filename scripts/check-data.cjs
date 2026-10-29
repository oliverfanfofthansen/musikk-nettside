"use strict";

// Kontroller katalogen og de faktiske coverfilene før nye album tas i bruk.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "data.json"), "utf8"));
assert.equal(data.schemaVersion, 1, "Ukjent dataversjon");

for (const key of ["albums", "artists", "genres"]) {
    assert(Array.isArray(data[key]) && data[key].length, "Mangler " + key);
    assert.equal(new Set(data[key].map(item => item.id)).size, data[key].length, "Dupliserte ID-er i " + key);
    assert(data[key].every(item => typeof item.id === "string" && item.id.trim()), "Ugyldig ID i " + key);
}
assert(data.albums.some(album => album.id === data.collection.featuredAlbumId), "Ukjent utvalgt album");
const artists = new Set(data.artists.map(artist => artist.id));
const genres = new Set(data.genres.map(genre => genre.id));
const imageNames = fs.readdirSync(path.join(root, "images"));
const albumKeys = new Set();

for (const album of data.albums) {
    assert(album.id && album.title && album.description, "Ufullstendig album");
    assert(artists.has(album.artistId), "Ukjent artist: " + album.id);
    assert(Number.isInteger(album.year), "Ugyldig år: " + album.id);
    const key = album.artistId + "|" + album.title.toLocaleLowerCase("nb");
    assert(!albumKeys.has(key), "Duplisert album: " + album.id);
    albumKeys.add(key);
    assert(album.genreIds.length && album.genreIds.every(id => genres.has(id)), "Ukjent sjanger: " + album.id);
    assert.equal(new Set(album.genreIds).size, album.genreIds.length, "Duplisert sjanger: " + album.id);
    if (album.cover.alternates !== undefined) assert(Array.isArray(album.cover.alternates), "Ugyldige alternative covere");
    for (const src of [album.cover.src, ...(album.cover.alternates || [])]) {
        assert(src.startsWith("images/"), "Cover må ligge lokalt: " + album.id);
        const filename = src.slice("images/".length);
        assert(imageNames.includes(filename), "Mangler cover eller feil bokstavstørrelse: " + src);
        const image = fs.readFileSync(path.join(root, "images", filename));
        const jpeg = image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
        const png = image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        const webp = image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
        assert(jpeg || png || webp, "Filen er ikke et støttet bilde: " + src);
    }
}

console.log("OK: " + data.albums.length + " album, " + artists.size + " artister og alle lokale coverfiler kontrollert.");
