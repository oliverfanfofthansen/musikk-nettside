"use strict";

// Lokal utviklingsserver uten eksterne avhengigheter. Start med npm start.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = __dirname;
const port = Number(process.env.PORT || 5173);
const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".png": "image/png",
    ".svg": "image/svg+xml"
};

const server = http.createServer(async (request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
        response.writeHead(405, { Allow: "GET, HEAD" }).end();
        return;
    }
    try {
        const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
        const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
        const target = path.resolve(root, relativePath);
        const relative = path.relative(root, target);
        const segments = relative.split(path.sep);
        // Server bare nettstedets filer; skjul Git, verktøy og lokale konfigurasjoner.
        if (relative.startsWith("..") || path.isAbsolute(relative) || segments.some(segment => segment.startsWith(".")) ||
            !["index.html", "style.css", "script.js", "data.json"].includes(relative) && segments[0] !== "images") {
            response.writeHead(404).end("Not found");
            return;
        }
        const content = await fs.readFile(target);
        response.writeHead(200, {
            "Content-Type": types[path.extname(target).toLowerCase()] || "application/octet-stream",
            "Content-Length": content.length,
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff"
        });
        response.end(request.method === "HEAD" ? undefined : content);
    } catch (error) {
        response.writeHead(error.code === "ENOENT" || error.code === "EISDIR" ? 404 : 400).end("Not found");
    }
});

server.on("error", error => {
    console.error(error.code === "EADDRINUSE"
        ? "Port " + port + " er opptatt. Bruk serveren som kjører, eller velg en annen PORT."
        : error.message);
    process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
    console.log("Musikkbibliotek: http://127.0.0.1:" + port);
    console.log("La serveren kjøre mens du bruker siden. Stopp med Ctrl+C.");
});
