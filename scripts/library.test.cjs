"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "script.js"), "utf8");
const data = JSON.parse(fs.readFileSync(path.join(root, "data.json"), "utf8"));

function library() {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                value: id === "search" ? "" : id === "sort" ? "collection" : "all",
                addEventListener() {}
            });
            return elements.get(id);
        },
        addEventListener() {}
    };
    const context = vm.createContext({ document, console, data: structuredClone(data) });
    // Run production functions without starting the browser's initial fetch.
    vm.runInContext(source.replace(/loadMusic\(\);\s*$/, ""), context);
    vm.runInContext(`
        albums = data.albums.map(album => {
            const artist = data.artists.find(item => item.id === album.artistId);
            const genres = album.genreIds.map(id => data.genres.find(item => item.id === id));
            return { ...album, artist, genres, searchText: normalize([
                album.title, artist.name, album.year, ...genres.flatMap(genre => [genre.name, genre.id])
            ].join(" ")) };
        });
    `, context);
    return { elements, run: code => vm.runInContext(code, context) };
}

test("production validation accepts the combined catalog and rejects broken references", () => {
    const app = library();
    assert.equal(app.run("validateLibrary(data).albums.length"), data.albums.length);
    assert.throws(() => app.run('data.albums[0].artistId = "missing"; validateLibrary(data)'));
    assert.throws(() => library().run("data.albums.push(data.albums[0]); validateLibrary(data)"));
});

test("search combines words, punctuation, artist and year", () => {
    const app = library();
    app.elements.get("search").value = "Pink Floyd 1977";
    assert.equal(app.run("getFilteredAlbums().length"), 1);
    assert.equal(app.run("getFilteredAlbums()[0].id"), "animals");
    app.elements.get("search").value = "guns n' roses";
    assert.equal(app.run("getFilteredAlbums()[0].id"), "appetite-for-destruction");
    app.elements.get("search").value = "no-such-album-12345";
    assert.equal(app.run("getFilteredAlbums().length"), 0);
});

test("incoming genres work together with decade filters", () => {
    const app = library();
    app.run('activeGenre = "hard-rock"');
    app.elements.get("decade").value = "1970";
    assert.equal(app.run('getFilteredAlbums().some(album => album.id === "machine-head")'), true);
    assert.equal(app.run("getFilteredAlbums().every(album => album.year >= 1970 && album.year < 1980)"), true);
});

test("alphabetical sorting ignores leading The and leaves source order intact", () => {
    const app = library();
    app.run('albums = ["The Zebra", "Beta", "The Apple"].map(title => ({title, searchText:title}));');
    app.elements.get("sort").value = "title";
    assert.equal(app.run('getFilteredAlbums().map(album => album.title).join("|")'), "The Apple|Beta|The Zebra");
    assert.equal(app.run('albums.map(album => album.title).join("|")'), "The Zebra|Beta|The Apple");
});

test("year sorting works in both directions", () => {
    const app = library();
    app.elements.get("sort").value = "oldest";
    assert.equal(app.run("getFilteredAlbums()[0].year"), Math.min(...data.albums.map(album => album.year)));
    app.elements.get("sort").value = "newest";
    assert.equal(app.run("getFilteredAlbums()[0].year"), Math.max(...data.albums.map(album => album.year)));
});

test("a broken primary cover tries the incoming alternate before the placeholder", () => {
    const app = library();
    app.run('var image = {}; setCover(image, "missing.jpg", "Cover", ["alternate.jpg"]);');
    assert.equal(app.run("image.src"), "missing.jpg");
    app.run("image.onerror()");
    assert.equal(app.run("image.src"), "alternate.jpg");
    app.run("image.onerror()");
    assert.equal(app.run('image.src.startsWith("data:image/svg+xml,")'), true);
    assert.equal(app.run("image.onerror"), null);
});
