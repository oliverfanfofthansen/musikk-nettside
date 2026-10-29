"use strict";

// data.json er den eneste kilden til album, artister og sjangre.
const byId = id => document.getElementById(id);
const searchInput = byId("search");
const decadeSelect = byId("decade");
const sortSelect = byId("sort");
const genreFilters = byId("genre-filters");
const albumGrid = byId("album-grid");
const searchStatus = byId("search-status");
const albumDialog = byId("album-dialog");
const musicList = byId("music-list");
const controls = [searchInput, decadeSelect, sortSelect, byId("random-album")];

let albums = [];
let albumsById = new Map();
const albumCards = new Map();
let activeGenre = "all";
let loading = false;
let currentResults = [];
let activeIndex = -1;
let selectedAlbumId = null;

const PLACEHOLDER_IMAGE = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
    '<rect width="400" height="400" fill="#252031"/>' +
    '<circle cx="200" cy="200" r="140" fill="#151219" stroke="#5b4b73" stroke-width="3"/>' +
    '<circle cx="200" cy="200" r="48" fill="#b4a0ff"/>' +
    '<circle cx="200" cy="200" r="8" fill="#151219"/></svg>'
);

function setCover(image, src, alt, alternates = []) {
    const candidates = [...new Set([src, ...alternates, PLACEHOLDER_IMAGE])];
    let candidateIndex = 0;
    image.alt = alt;
    image.onerror = () => {
        candidateIndex += 1;
        if (candidateIndex >= candidates.length - 1) image.onerror = null;
        image.src = candidates[candidateIndex];
    };
    image.src = src;
}

function normalize(text) {
    return String(text)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("nb")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

// Kontroller både datatyper, unike ID-er og referansene mellom listene.
function validateLibrary(data) {
    const validText = value => typeof value === "string" && value.trim().length > 0;
    const check = condition => {
        if (!condition) throw new Error("Ugyldig struktur i data.json.");
    };
    check(data && data.schemaVersion === 1);
    for (const key of ["artists", "genres", "albums"]) {
        check(Array.isArray(data[key]) && data[key].length > 0);
        const ids = new Set();
        for (const entry of data[key]) {
            check(entry && validText(entry.id) && !ids.has(entry.id));
            ids.add(entry.id);
            if (key !== "albums") check(validText(entry.name));
        }
    }
    const artistIds = new Set(data.artists.map(artist => artist.id));
    const genreIds = new Set(data.genres.map(genre => genre.id));
    for (const album of data.albums) {
        check(validText(album.title) && validText(album.description));
        check(Number.isInteger(album.year) && album.year >= 1900 && album.year <= 2100);
        check(artistIds.has(album.artistId));
        check(Array.isArray(album.genreIds) && album.genreIds.length > 0);
        check(new Set(album.genreIds).size === album.genreIds.length);
        check(album.genreIds.every(id => genreIds.has(id)));
        check(album.cover && validText(album.cover.src));
        if (album.cover.alternates !== undefined) {
            check(Array.isArray(album.cover.alternates) && album.cover.alternates.every(validText));
        }
    }
    check(data.collection && validText(data.collection.title));
    check(data.albums.some(album => album.id === data.collection.featuredAlbumId));
    return data;
}

async function loadMusic() {
    if (loading) return;
    loading = true;
    controls.forEach(control => { control.disabled = true; });
    byId("retry").disabled = true;
    byId("collection").setAttribute("aria-busy", "true");
    byId("error-message").hidden = true;
    searchStatus.textContent = "Henter album …";

    try {
        const response = await fetch("data.json");
        if (!response.ok) throw new Error("Kunne ikke hente data.json: " + response.status);
        const data = validateLibrary(await response.json());
        const artists = new Map(data.artists.map(artist => [artist.id, artist]));
        const genres = new Map(data.genres.map(genre => [genre.id, genre]));

        albums = data.albums.map(album => {
            const artist = artists.get(album.artistId);
            const albumGenres = album.genreIds.map(id => genres.get(id));
            return {
                ...album,
                artist,
                genres: albumGenres,
                searchText: normalize([
                    album.title, artist.name, album.year,
                    ...albumGenres.flatMap(genre => [genre.name, genre.id])
                ].join(" "))
            };
        });
        albumsById = new Map(albums.map(album => [album.id, album]));
        albumCards.clear();
        buildFilters(data.genres);
        const years = albums.map(album => album.year);
        byId("collection-summary").textContent =
            albums.length + " album  ·  " + artists.size + " artister  ·  " +
            Math.min(...years) + "–" + Math.max(...years);
        byId("total-count").textContent = albums.length + " album å oppdage";
        const featured = albumsById.get(data.collection.featuredAlbumId);
        const secondCover = albums.find(album => album.artistId !== featured.artistId) || featured;
        setCover(byId("hero-front-cover"), featured.cover.src, "", featured.cover.alternates);
        setCover(byId("hero-back-cover"), secondCover.cover.src, "", secondCover.cover.alternates);
        controls.forEach(control => { control.disabled = false; });
        renderAlbums();
    } catch (error) {
        console.error("Musikkbibliotek:", error);
        albumGrid.replaceChildren();
        closeList();
        byId("empty-state").hidden = true;
        byId("error-message").hidden = false;
        byId("reset-filters").hidden = true;
        byId("collection-summary").textContent = "Samlingen er midlertidig utilgjengelig.";
        searchStatus.textContent = "Kunne ikke hente album.";
        byId("error-detail").textContent = location.protocol === "file:"
            ? "Åpne siden via en lokal webserver, for eksempel Live Server i VS Code, slik at data.json kan lastes inn."
            : "Kontroller tilkoblingen og at data.json har riktig format. Prøv deretter igjen.";
    } finally {
        loading = false;
        byId("retry").disabled = false;
        byId("collection").setAttribute("aria-busy", "false");
    }
}

function buildFilters(genres) {
    genreFilters.replaceChildren();
    const availableGenres = genres.filter(genre => albums.some(album => album.genreIds.includes(genre.id)));
    if (!availableGenres.some(genre => genre.id === activeGenre)) activeGenre = "all";
    for (const genre of [{ id: "all", name: "Alle album" }, ...availableGenres]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "genre-button";
        button.dataset.genre = genre.id;
        button.textContent = genre.name;
        button.setAttribute("aria-pressed", String(genre.id === activeGenre));
        genreFilters.append(button);
    }

    const selectedDecade = decadeSelect.value;
    decadeSelect.replaceChildren(new Option("Alle tiår", "all"));
    const decades = [...new Set(albums.map(album => Math.floor(album.year / 10) * 10))];
    decades.sort((a, b) => a - b).forEach(decade => {
        decadeSelect.add(new Option(decade + "-tallet", String(decade)));
    });
    decadeSelect.value = decades.some(decade => String(decade) === selectedDecade) ? selectedDecade : "all";
}

// Behold sorteringen fra den andre grenen: ignorer innledende «The».
function sortTitle(title) {
    return title.replace(/^the\s+/i, "");
}

function getFilteredAlbums() {
    const terms = normalize(searchInput.value).split(/\s+/).filter(Boolean);
    const results = albums.filter(album =>
        terms.every(term => album.searchText.includes(term)) &&
        (activeGenre === "all" || album.genreIds.includes(activeGenre)) &&
        (decadeSelect.value === "all" || Math.floor(album.year / 10) * 10 === Number(decadeSelect.value))
    );
    const compareTitle = (a, b) => sortTitle(a.title).localeCompare(sortTitle(b.title), "nb") || a.title.localeCompare(b.title, "nb");
    const sorters = {
        title: compareTitle,
        artist: (a, b) => sortTitle(a.artist.name).localeCompare(sortTitle(b.artist.name), "nb") || a.year - b.year || compareTitle(a, b),
        newest: (a, b) => b.year - a.year || compareTitle(a, b),
        oldest: (a, b) => a.year - b.year || compareTitle(a, b)
    };
    if (sorters[sortSelect.value]) results.sort(sorters[sortSelect.value]);
    return results;
}

function createAlbumCard(album) {
    const article = document.createElement("li");
    article.className = "album-card";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "album-button";
    button.dataset.albumId = album.id;
    button.setAttribute("aria-label", "Se " + album.title + " av " + album.artist.name);
    button.setAttribute("aria-haspopup", "dialog");

    const coverWrap = document.createElement("span");
    coverWrap.className = "cover-wrap";
    const image = document.createElement("img");
    image.className = "album-cover";
    image.width = 400;
    image.height = 400;
    // Samlingen er liten og coverne er lokale: last alle ved åpning.
    // Da blir album nederst på siden også tilgjengelige med en gang.
    image.loading = "eager";
    image.decoding = "async";
    // Knappens navn beskriver albumet; coveret er dekorativt i kortet.
    setCover(image, album.cover.src, "", album.cover.alternates);
    const action = document.createElement("span");
    action.className = "cover-action";
    action.textContent = "↗";
    action.setAttribute("aria-hidden", "true");
    coverWrap.append(image, action);

    const meta = document.createElement("span");
    meta.className = "card-meta";
    const genre = document.createElement("span");
    genre.className = "card-genre";
    genre.textContent = album.genres[0].name.toLocaleUpperCase("nb");
    const year = document.createElement("span");
    year.textContent = album.year;
    meta.append(genre, year);
    const title = document.createElement("span");
    title.className = "album-title";
    title.textContent = album.title;
    const artist = document.createElement("span");
    artist.className = "card-artist";
    artist.textContent = album.artist.name;
    button.append(coverWrap, meta, title, artist);
    article.append(button);
    return article;
}

function renderAlbums() {
    const results = getFilteredAlbums();
    const fragment = document.createDocumentFragment();
    results.forEach(album => {
        if (!albumCards.has(album.id)) {
            albumCards.set(album.id, createAlbumCard(album));
        }
        // Gjenbruk bildet ved søk/sortering, så coveret slipper å lastes på nytt.
        fragment.append(albumCards.get(album.id));
    });
    albumGrid.replaceChildren(fragment);
    markSelected();
    byId("empty-state").hidden = results.length > 0;
    const hasFilters = searchInput.value.trim() !== "" || activeGenre !== "all" || decadeSelect.value !== "all";
    byId("reset-filters").hidden = !hasFilters && sortSelect.value === "collection";
    searchStatus.textContent = hasFilters
        ? "Viser " + results.length + " av " + albums.length + " album"
        : "Viser alle " + albums.length + " album";
    genreFilters.querySelectorAll("button").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.genre === activeGenre));
    });
}

function markSelected() {
    albumGrid.querySelectorAll("button[data-album-id]").forEach(button => {
        if (button.dataset.albumId === selectedAlbumId) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
    });
}

// Forslagslisten og galleriet bruker samme filtrering og sortering.
function appendHighlighted(parent, text, terms) {
    text.split(/(\s+)/).forEach(part => {
        const normalized = normalize(part);
        const term = terms.find(value => normalized.startsWith(value));
        if (!term) {
            parent.append(part);
            return;
        }
        const mark = document.createElement("mark");
        mark.textContent = part.slice(0, term.length);
        parent.append(mark, part.slice(term.length));
    });
}

function setActive(index) {
    const options = musicList.querySelectorAll('[role="option"][data-album-id]');
    options.forEach(option => option.setAttribute("aria-selected", "false"));
    activeIndex = index;
    if (index < 0 || !options[index]) {
        searchInput.removeAttribute("aria-activedescendant");
        return;
    }
    options[index].setAttribute("aria-selected", "true");
    searchInput.setAttribute("aria-activedescendant", options[index].id);
    options[index].scrollIntoView({ block: "nearest" });
}

function closeList() {
    musicList.hidden = true;
    searchInput.setAttribute("aria-expanded", "false");
    setActive(-1);
}

function updateResults() {
    const terms = normalize(searchInput.value).split(/\s+/).filter(Boolean);
    musicList.replaceChildren();
    currentResults = [];
    setActive(-1);
    if (!terms.length) {
        closeList();
        return;
    }
    currentResults = getFilteredAlbums();
    if (!currentResults.length) {
        const empty = document.createElement("li");
        empty.className = "no-results";
        empty.setAttribute("role", "option");
        empty.setAttribute("aria-disabled", "true");
        empty.setAttribute("aria-selected", "false");
        empty.textContent = "Ingen album funnet";
        musicList.append(empty);
    }
    currentResults.forEach(album => {
        const option = document.createElement("li");
        option.id = "result-" + album.id;
        option.dataset.albumId = album.id;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        const main = document.createElement("span");
        main.className = "result-main";
        const title = document.createElement("span");
        title.className = "result-album";
        appendHighlighted(title, album.title, terms);
        const artist = document.createElement("span");
        artist.className = "result-artist";
        appendHighlighted(artist, album.artist.name, terms);
        const year = document.createElement("span");
        year.className = "result-year";
        year.textContent = album.year;
        main.append(title, artist);
        option.append(main, year);
        musicList.append(option);
    });
    musicList.hidden = false;
    searchInput.setAttribute("aria-expanded", "true");
}

function refreshResults() {
    renderAlbums();
    if (!musicList.hidden) updateResults();
}

function resetFilters() {
    searchInput.value = "";
    activeGenre = "all";
    decadeSelect.value = "all";
    sortSelect.value = "collection";
    closeList();
    renderAlbums();
    searchInput.focus();
}

function showAlbum(album) {
    selectedAlbumId = album.id;
    markSelected();
    closeList();
    byId("album-title").textContent = album.title;
    byId("album-artist").textContent = album.artist.name;
    byId("album-artist-detail").textContent = album.artist.name;
    byId("album-year").textContent = album.year;
    byId("album-description").textContent = album.description;
    setCover(byId("album-image"), album.cover.src, "Albumcover for " + album.title + " av " + album.artist.name, album.cover.alternates);
    byId("album-genres").replaceChildren(...album.genres.map(genre => {
        const tag = document.createElement("span");
        tag.className = "genre-tag";
        tag.textContent = genre.name;
        return tag;
    }));
    // showModal gir fokusfelle, Escape-lukking og tilbakeføring av fokus.
    albumDialog.showModal();
}

searchInput.addEventListener("input", () => {
    renderAlbums();
    updateResults();
});
searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) updateResults();
});
searchInput.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (musicList.hidden) updateResults();
        if (!currentResults.length) return;
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive(activeIndex < 0
            ? (step > 0 ? 0 : currentResults.length - 1)
            : (activeIndex + step + currentResults.length) % currentResults.length);
    } else if (event.key === "Enter" && !musicList.hidden) {
        const album = currentResults[activeIndex] || (currentResults.length === 1 ? currentResults[0] : null);
        if (album) {
            event.preventDefault();
            showAlbum(album);
        }
    } else if (event.key === "Escape" || event.key === "Tab") closeList();
});
musicList.addEventListener("click", event => {
    const option = event.target.closest("li[data-album-id]");
    if (option) showAlbum(albumsById.get(option.dataset.albumId));
});
document.addEventListener("click", event => {
    if (!event.target.closest(".search-container")) closeList();
});
decadeSelect.addEventListener("change", refreshResults);
sortSelect.addEventListener("change", () => {
    refreshResults();
    byId("sort-status").textContent = "Sortert: " + sortSelect.selectedOptions[0].textContent;
});
genreFilters.addEventListener("click", event => {
    const button = event.target.closest("button[data-genre]");
    if (!button) return;
    activeGenre = button.dataset.genre;
    refreshResults();
});
albumGrid.addEventListener("click", event => {
    const button = event.target.closest("button[data-album-id]");
    if (button) showAlbum(albumsById.get(button.dataset.albumId));
});
byId("random-album").addEventListener("click", () => {
    if (albums.length) showAlbum(albums[Math.floor(Math.random() * albums.length)]);
});
byId("reset-filters").addEventListener("click", resetFilters);
byId("empty-reset").addEventListener("click", resetFilters);
byId("close-dialog").addEventListener("click", () => albumDialog.close());
byId("retry").addEventListener("click", loadMusic);
albumDialog.addEventListener("click", event => {
    if (event.target !== albumDialog) return;
    const rect = albumDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        albumDialog.close();
    }
});

loadMusic();
