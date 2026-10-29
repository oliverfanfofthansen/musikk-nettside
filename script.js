let music = [];
let currentResults = [];
let activeIndex = -1;
let selectedKey = null;

const searchInput = document.getElementById("search");
const musicList = document.getElementById("music-list");
const searchStatus = document.getElementById("search-status");

const albumInfo = document.getElementById("album-info");
const albumImage = document.getElementById("album-image");
const albumTitle = document.getElementById("album-title");
const albumArtist = document.getElementById("album-artist");
const albumYear = document.getElementById("album-year");
const albumGenre = document.getElementById("album-genre");

const albumGrid = document.getElementById("album-grid");
const sortSelect = document.getElementById("sort");
const sortStatus = document.getElementById("sort-status");

const errorMessage = document.getElementById("error-message");

// Sorterer norske bokstaver riktig (æ, ø og å kommer sist i alfabetet)
const collator = new Intl.Collator("nb");

/* Bilde som vises hvis albumcoveret ikke finnes (ligger inne i koden, så det kan ikke feile) */
const PLACEHOLDER_IMAGE =
    "data:image/svg+xml," +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
        '<rect width="400" height="400" fill="#20202a"/>' +
        '<text x="200" y="250" font-size="160" text-anchor="middle" fill="#8b7cff">♪</text>' +
        "</svg>"
    );


/* ---------- HENT DATA ---------- */

async function loadMusic() {
    try {
        const response = await fetch("data.json");

        if (!response.ok) {
            throw new Error("Kunne ikke hente data.json");
        }

        music = await response.json();

        renderAlbumGrid();

        // Søkefeltet er låst til dataene er klare
        searchInput.disabled = false;
        searchInput.placeholder = "Søk på album, artist eller sjanger";
    } catch (error) {
        console.error(error);
        errorMessage.hidden = false;
    }
}

loadMusic();


/* ---------- SORTERING ---------- */

// "The Number of the Beast" skal sorteres under N, ikke T
function sortTitle(title) {
    return title.replace(/^the\s+/i, "");
}

// Returnerer en sortert kopi, slik at originalen (music) ikke endres
function sortAlbums(list, mode) {
    const sorted = [...list];

    sorted.sort((a, b) => {
        switch (mode) {

            case "artist":
                return (
                    collator.compare(sortTitle(a.artist), sortTitle(b.artist)) ||
                    a.year - b.year
                );

            case "year-asc":
                return (
                    a.year - b.year ||
                    collator.compare(sortTitle(a.album), sortTitle(b.album))
                );

            case "year-desc":
                return (
                    b.year - a.year ||
                    collator.compare(sortTitle(a.album), sortTitle(b.album))
                );

            default:
                return collator.compare(sortTitle(a.album), sortTitle(b.album));
        }
    });

    return sorted;
}

sortSelect.addEventListener("change", () => {
    renderAlbumGrid();

    sortStatus.textContent =
        "Sortert: " + sortSelect.selectedOptions[0].textContent;
});


/* ---------- LISTE MED ALLE ALBUM ---------- */

// Unik nøkkel for hvert album, brukt til å markere valgt album i listen
function albumKey(album) {
    return album.artist + "|" + album.album;
}

function renderAlbumGrid() {
    albumGrid.innerHTML = "";

    sortAlbums(music, sortSelect.value).forEach(album => {
        const li = document.createElement("li");

        const button = document.createElement("button");
        button.type = "button";
        button.classList.add("album-card");
        button.dataset.key = albumKey(album);

        // Tom alt-tekst: bildet er dekorativt, siden tittel og artist står som tekst ved siden av
        const cover = document.createElement("img");
        cover.classList.add("album-card-cover");
        cover.alt = "";
        cover.width = 200;
        cover.height = 200;
        cover.loading = "lazy";
        cover.addEventListener(
            "error",
            () => { cover.src = PLACEHOLDER_IMAGE; },
            { once: true }
        );
        cover.src = album.image;

        const title = document.createElement("span");
        title.classList.add("album-card-title");
        title.textContent = album.album;

        const meta = document.createElement("span");
        meta.classList.add("album-card-meta");
        meta.textContent = album.artist + " · " + album.year;

        button.append(cover, title, meta);

        button.addEventListener("click", () => {
            showAlbum(album);
            scrollToAlbum();
        });

        li.appendChild(button);
        albumGrid.appendChild(li);
    });

    markSelected();
}

// Markerer albumet som vises akkurat nå
function markSelected() {
    albumGrid.querySelectorAll(".album-card").forEach(card => {
        if (card.dataset.key === selectedKey) {
            card.setAttribute("aria-current", "true");
        } else {
            card.removeAttribute("aria-current");
        }
    });
}

// Ruller opp til albumet, men uten animasjon hvis brukeren har bedt om det
function scrollToAlbum() {
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    albumInfo.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start"
    });
}


/* ---------- SØK ---------- */

function normalize(text) {
    return String(text).toLowerCase().trim();
}

// Alle søkeord må treffe starten på et ord i album, artist, sjanger eller år
function matches(album, terms) {
    const words = normalize(
        `${album.album} ${album.artist} ${album.genre} ${album.year}`
    ).split(/\s+/);

    return terms.every(term =>
        words.some(word => word.startsWith(term))
    );
}

function updateResults() {
    const terms = normalize(searchInput.value)
        .split(/\s+/)
        .filter(Boolean);

    if (terms.length === 0) {
        clearSearchResults();
        return;
    }

    const results = sortAlbums(
        music.filter(album => matches(album, terms)),
        sortSelect.value
    );

    showSearchResults(results, terms);
}

searchInput.addEventListener("input", () => {
    albumInfo.hidden = true;
    updateResults();
});

// Åpne listen igjen når man klikker i feltet
searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim() !== "") {
        updateResults();
    }
});


/* ---------- UTHEV TREFF ---------- */

// Bygger teksten med DOM-metoder (ikke innerHTML), så den er trygg
function appendHighlighted(parent, text, terms) {
    text.split(/(\s+)/).forEach(part => {
        const lower = part.toLowerCase();
        const term = terms.find(t => lower.startsWith(t));

        if (!term) {
            parent.append(part);
            return;
        }

        const mark = document.createElement("mark");
        mark.textContent = part.slice(0, term.length);

        parent.append(mark, part.slice(term.length));
    });
}


/* ---------- VIS SØKERESULTAT ---------- */

function setListOpen(open) {
    musicList.hidden = !open;
    searchInput.setAttribute("aria-expanded", String(open));
}

function showSearchResults(results, terms) {
    musicList.innerHTML = "";
    currentResults = results;
    setActive(-1);

    if (results.length === 0) {
        const li = document.createElement("li");
        li.textContent = "Ingen album funnet";
        li.classList.add("no-results");

        musicList.appendChild(li);
        setListOpen(true);

        searchStatus.textContent = "0 treff";
        return;
    }

    results.forEach((album, index) => {
        const li = document.createElement("li");
        li.id = `result-${index}`;
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", "false");

        const textContainer = document.createElement("span");
        textContainer.classList.add("result-main");

        const albumName = document.createElement("span");
        albumName.classList.add("result-album");
        appendHighlighted(albumName, album.album, terms);

        const artistName = document.createElement("span");
        artistName.classList.add("result-artist");
        appendHighlighted(artistName, album.artist, terms);

        const year = document.createElement("span");
        year.classList.add("result-year");
        year.textContent = album.year;

        textContainer.append(albumName, artistName);
        li.append(textContainer, year);

        li.addEventListener("click", () => showAlbum(album));

        musicList.appendChild(li);
    });

    setListOpen(true);

    searchStatus.textContent =
        results.length === 1 ? "1 treff" : `${results.length} treff`;
}


/* ---------- TASTATURNAVIGASJON ---------- */

function setActive(index) {
    const options = musicList.querySelectorAll('[role="option"]');

    options.forEach(option =>
        option.setAttribute("aria-selected", "false")
    );

    activeIndex = index;

    if (index < 0 || !options[index]) {
        searchInput.removeAttribute("aria-activedescendant");
        return;
    }

    const option = options[index];

    option.setAttribute("aria-selected", "true");
    searchInput.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
}

function moveActive(step) {
    const count = currentResults.length;

    if (count === 0) {
        return;
    }

    if (activeIndex === -1) {
        setActive(step > 0 ? 0 : count - 1);
        return;
    }

    setActive((activeIndex + step + count) % count);
}

searchInput.addEventListener("keydown", event => {
    switch (event.key) {

        case "ArrowDown":
            event.preventDefault();

            if (musicList.hidden) {
                updateResults();
            }

            moveActive(1);
            break;

        case "ArrowUp":
            event.preventDefault();
            moveActive(-1);
            break;

        case "Enter":
            if (musicList.hidden) {
                break;
            }

            if (activeIndex >= 0) {
                event.preventDefault();
                showAlbum(currentResults[activeIndex]);
            } else if (currentResults.length === 1) {
                event.preventDefault();
                showAlbum(currentResults[0]);
            }
            break;

        case "Escape":
            closeList();
            break;
    }
});


/* ---------- VIS ALBUM ---------- */

function useFallbackImage() {
    albumImage.src = PLACEHOLDER_IMAGE;
}

function showAlbum(album) {
    albumTitle.textContent = album.album;
    albumArtist.textContent = album.artist;
    albumYear.textContent = album.year;
    albumGenre.textContent = album.genre;

    // Hvis bildet ikke finnes, bytt til placeholder (kjøres maks én gang per album)
    albumImage.addEventListener("error", useFallbackImage, { once: true });
    albumImage.src = album.image;

    albumImage.alt =
        "Albumcover for " + album.album + " av " + album.artist;

    searchInput.value = album.album;

    selectedKey = albumKey(album);
    markSelected();

    closeList();

    albumInfo.hidden = false;
}


/* ---------- LUKK / TØM LISTEN ---------- */

// Lukker bare listen, men beholder teksten i søkefeltet
function closeList() {
    setListOpen(false);
    setActive(-1);
    searchStatus.textContent = "";
}

function clearSearchResults() {
    musicList.innerHTML = "";
    currentResults = [];
    closeList();
}


/* ---------- KLIKK UTENFOR LUKKER LISTEN ---------- */

document.addEventListener("click", event => {
    if (!event.target.closest(".search-container")) {
        closeList();
    }
});