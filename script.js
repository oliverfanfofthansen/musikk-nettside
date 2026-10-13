let music = [];


const searchInput = document.getElementById("search");
const musicList = document.getElementById("music-list");
const searchStatus = document.getElementById("search-status");

const albumInfo = document.getElementById("album-info");
const albumImage = document.getElementById("album-image");
const albumTitle = document.getElementById("album-title");
const albumArtist = document.getElementById("album-artist");
const albumYear = document.getElementById("album-year");
const albumGenre = document.getElementById("album-genre");

const errorMessage = document.getElementById("error-message");


/* ---------- HENT DATA ---------- */

fetch("data.json")

    .then(response => {

        if (!response.ok) {
            throw new Error("Kunne ikke hente data.json");
        }

        return response.json();
    })

    .then(data => {

        music = data;

    })

    .catch(error => {

        console.error(error);

        errorMessage.hidden = false;

    });


/* ---------- SØK ---------- */

searchInput.addEventListener("input", () => {

    const searchText =
        searchInput.value
            .toLowerCase()
            .trim();


    albumInfo.hidden = true;


    if (searchText === "") {

        clearSearchResults();

        return;

    }


    const results = music.filter(album => {

        return (
            startsWithWord(album.album, searchText) ||
            startsWithWord(album.artist, searchText)
        );

    });


    showSearchResults(results);

});


/* ---------- SJEKK STARTEN AV HVERT ORD ---------- */

function startsWithWord(text, searchText) {

    const words =
        text
            .toLowerCase()
            .split(/\s+/);


    return words.some(word =>
        word.startsWith(searchText)
    );

}


/* ---------- VIS SØKERESULTAT ---------- */

function showSearchResults(results) {

    musicList.innerHTML = "";


    if (results.length === 0) {

        const li = document.createElement("li");

        li.textContent = "Ingen album funnet";
        li.classList.add("no-results");

        musicList.appendChild(li);

        musicList.hidden = false;

        searchStatus.textContent = "0 treff";

        return;

    }


    results.forEach(album => {

        const li = document.createElement("li");

        const button = document.createElement("button");

        button.type = "button";


        const textContainer =
            document.createElement("span");

        textContainer.classList.add("result-main");


        const albumName =
            document.createElement("span");

        albumName.classList.add("result-album");
        albumName.textContent = album.album;


        const artistName =
            document.createElement("span");

        artistName.classList.add("result-artist");
        artistName.textContent = album.artist;


        const year =
            document.createElement("span");

        year.classList.add("result-year");
        year.textContent = album.year;


        textContainer.appendChild(albumName);
        textContainer.appendChild(artistName);

        button.appendChild(textContainer);
        button.appendChild(year);


        button.addEventListener("click", () => {

            showAlbum(album);

        });


        li.appendChild(button);

        musicList.appendChild(li);

    });


    musicList.hidden = false;


    if (results.length === 1) {

        searchStatus.textContent = "1 treff";

    } else {

        searchStatus.textContent =
            results.length + " treff";

    }

}


/* ---------- VIS ALBUM ---------- */

function showAlbum(album) {

    albumTitle.textContent = album.album;
    albumArtist.textContent = album.artist;
    albumYear.textContent = album.year;
    albumGenre.textContent = album.genre;


    albumImage.src = album.image;

    albumImage.alt =
        "Albumcover for " +
        album.album +
        " av " +
        album.artist;


    searchInput.value = album.album;

    musicList.hidden = true;

    searchStatus.textContent = "";

    albumInfo.hidden = false;

}


/* ---------- TØM SØK ---------- */

function clearSearchResults() {

    musicList.innerHTML = "";

    musicList.hidden = true;

    searchStatus.textContent = "";

}


/* ---------- ESC LUKKER SØKERESULTAT ---------- */

searchInput.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        clearSearchResults();

        searchInput.blur();

    }

});