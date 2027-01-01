const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://ni18-in.github.io/ni18/';
const ROOT_DIR = __dirname;

const EXCLUDES = new Set([
  'google4f98659ea4f8d4fc.html',
  '404.html',
  'blog-template.html'
]);

const SKIP_DIRS = new Set(['.git', '.claude', 'components', 'images', 'scripts', 'node_modules']);

function getAllHtmlFiles(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        getAllHtmlFiles(path.join(dir, entry.name), list);
      }
    } else if (entry.name.endsWith('.html') && !EXCLUDES.has(entry.name)) {
      const fullPath = path.join(dir, entry.name);
      const stats = fs.statSync(fullPath);
      if (stats.size > 0) {
        list.push(fullPath);
      }
    }
  }
  return list;
}

function getPriority(relPath) {
  if (relPath === 'index.html') return '1.0';
  if (relPath === 'apps.html' || relPath === 'blogs.html' || relPath === 'c-dac-center-finder.html') return '0.9';
  if (relPath.startsWith('blogs/')) return '0.8';
  if (relPath === 'about.html' || relPath === 'contact.html') return '0.7';
  if (relPath === 'best-blogs.html') return '0.6';
  return '0.4';
}

const files = getAllHtmlFiles(ROOT_DIR).sort((a, b) => {
  const ra = path.relative(ROOT_DIR, a).replace(/\\/g, '/');
  const rb = path.relative(ROOT_DIR, b).replace(/\\/g, '/');
  if (ra === 'index.html') return -1;
  if (rb === 'index.html') return 1;
  return ra.localeCompare(rb);
});

const urls = files.map((file) => {
  const rel = path.relative(ROOT_DIR, file).replace(/\\/g, '/');
  const loc = rel === 'index.html' ? BASE_URL : BASE_URL + rel;
  const lastMod = fs.statSync(file).mtime.toISOString().split('T')[0];
  const priority = getPriority(rel);
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
});

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

fs.writeFileSync(path.join(ROOT_DIR, 'sitemap.xml'), sitemap, 'utf8');
console.log(`Sitemap generated with ${files.length} URLs.`);
