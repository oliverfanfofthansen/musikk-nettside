fetch("music.json")
    .then(response => response.json())
    .then(music => {
        console.log(music);
    });