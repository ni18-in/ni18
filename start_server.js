const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.resolve(__dirname);

const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
};

function send404(response) {
    const notFoundPath = path.join(ROOT_DIR, '404.html');
    fs.readFile(notFoundPath, (err, data) => {
        if (err) {
            response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            response.end('404 Not Found');
            return;
        }
        response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        response.end(data);
    });
}

const server = http.createServer((request, response) => {
    const rawUrl = (request.url || '/').split('?')[0].split('#')[0];
    let decodedPath;
    try {
        decodedPath = decodeURIComponent(rawUrl);
    } catch {
        response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('400 Bad Request');
        return;
    }

    // Handle the GitHub Pages /ni18/ prefix if present
    if (decodedPath === '/ni18') {
        decodedPath = '/';
    } else if (decodedPath.startsWith('/ni18/')) {
        decodedPath = decodedPath.slice(5);
    }

    if (decodedPath === '/' || decodedPath === '') {
        decodedPath = '/index.html';
    }

    // Prevent path traversal outside ROOT_DIR
    const safeRelative = path.normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.resolve(ROOT_DIR, '.' + path.sep + safeRelative);
    if (!filePath.startsWith(ROOT_DIR + path.sep) && filePath !== ROOT_DIR) {
        response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('403 Forbidden');
        return;
    }

    fs.stat(filePath, (statErr, stats) => {
        const target = !statErr && stats.isDirectory() ? path.join(filePath, 'index.html') : filePath;
        const ext = path.extname(target).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        fs.readFile(target, (error, content) => {
            if (error) {
                if (error.code === 'ENOENT') {
                    send404(response);
                } else {
                    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                    response.end('Internal Server Error');
                }
                return;
            }
            response.writeHead(200, { 'Content-Type': contentType });
            response.end(content);
        });
    });
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}/`);
});
