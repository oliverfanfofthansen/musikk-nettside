let music = [];

const searchInput = document.getElementById("search");
const musicList = document.getElementById("music-list");

const albumInfo = document.getElementById("album-info");
const albumImage = document.getElementById("album-image");
const albumTitle = document.getElementById("album-title");
const albumArtist = document.getElementById("album-artist");
const albumYear = document.getElementById("album-year");
const albumGenre = document.getElementById("album-genre");


fetch("data.json")
    .then(response => response.json())
    .then(data => {
        music = data;
    })
    .catch(error => {
        console.error("Kunne ikke hente JSON:", error);
    });


searchInput.addEventListener("input", () => {
    const searchText = searchInput.value.toLowerCase().trim();

    // Skjul albuminfo når brukeren begynner å søke igjen
    albumInfo.hidden = true;

    // Hvis søkefeltet er tomt, skjul listen
    if (searchText.length === 0) {
        musicList.hidden = true;
        musicList.innerHTML = "";
        return;
    }

   const results = music.filter(album => {
    const albumWords = album.album.toLowerCase().split(" ");
    const artistWords = album.artist.toLowerCase().split(" ");

    return albumWords.some(word => word.startsWith(searchText)) ||
           artistWords.some(word => word.startsWith(searchText));
});

    showSearchResults(results);
});


function showSearchResults(results) {
    musicList.innerHTML = "";

    if (results.length === 0) {
        const li = document.createElement("li");
        li.textContent = "Ingen album funnet";
        li.classList.add("no-results");

        musicList.appendChild(li);
        musicList.hidden = false;

        return;
    }

    results.forEach(album => {
        const li = document.createElement("li");

        const button = document.createElement("button");

        button.textContent = album.album + " – " + album.artist;

        button.addEventListener("click", () => {
            showAlbum(album);
        });

        li.appendChild(button);
        musicList.appendChild(li);
    });

    musicList.hidden = false;
}


function showAlbum(album) {
    albumTitle.textContent = album.album;
    albumArtist.textContent = album.artist;
    albumYear.textContent = album.year;
    albumGenre.textContent = album.genre;

    albumImage.src = album.image;
    albumImage.alt =
        "Albumcover for " + album.album + " av " + album.artist;

    // Skjul søkeresultatene
    musicList.hidden = true;

    // Vis albumet
    albumInfo.hidden = false;
}