const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const componentsDir = path.join(rootDir, 'components');
const blogsDir = path.join(rootDir, 'blogs');

const headerTemplate = fs.readFileSync(path.join(componentsDir, 'header.html'), 'utf8').trim();
const footerTemplate = fs.readFileSync(path.join(componentsDir, 'footer.html'), 'utf8').trim();

const LOCAL_PAGES = [
  'index.html',
  'about.html',
  'apps.html',
  'blogs.html',
  'contact.html',
  'c-dac-center-finder.html',
  'best-blogs.html',
  'privacy-policy.html',
  'terms-of-service.html',
  '404.html'
];

function adjustPaths(html, depth) {
  if (depth === 0) return html;
  const prefix = '../'.repeat(depth);
  const pageList = LOCAL_PAGES.map(p => p.replace(/\./g, '\\.')).join('|');
  const hrefRe = new RegExp(`href="(${pageList})(#[a-zA-Z0-9_\\-]+)?"`, 'g');
  return html
    .replace(hrefRe, (_, page, hash) => `href="${prefix}${page}${hash || ''}"`)
    .replace(/src="(images\/[^"]+|script\.js)"/g, (_, asset) => `src="${prefix}${asset}"`);
}

function markActiveNav(headerHtml, pageName, isBlog) {
  const target = isBlog ? 'blogs.html' : pageName;
  // Clear any existing aria-current="page"
  let out = headerHtml.replace(/\saria-current="page"/g, '');
  // Match exact href (no hash) inside nav-link or drawer-link
  const escaped = target.replace(/\./g, '\\.');
  const re = new RegExp(`(href="(?:\\.\\.\\/)*${escaped}"\\s+class="(?:nav-link|drawer-link)")`, 'g');
  out = out.replace(re, '$1 aria-current="page"');
  return out;
}

function syncFile(filePath, depth) {
  if (!fs.existsSync(filePath)) return false;
  let content = fs.readFileSync(filePath, 'utf8');
  if (!content.trim()) return false;

  const pageName = path.basename(filePath);
  const isBlog = depth > 0;
  const localHeader = markActiveNav(adjustPaths(headerTemplate, depth), pageName, isBlog);
  const localFooter = adjustPaths(footerTemplate, depth);

  let updated = content;

  // Replace between explicit build markers if present
  if (updated.includes('<!-- NI18:HEADER:START -->') && updated.includes('<!-- NI18:HEADER:END -->')) {
    updated = updated.replace(
      /<!-- NI18:HEADER:START -->[\s\S]*?<!-- NI18:HEADER:END -->/,
      `<!-- NI18:HEADER:START -->\n${localHeader}\n<!-- NI18:HEADER:END -->`
    );
  }

  if (updated.includes('<!-- NI18:FOOTER:START -->') && updated.includes('<!-- NI18:FOOTER:END -->')) {
    updated = updated.replace(
      /<!-- NI18:FOOTER:START -->[\s\S]*?<!-- NI18:FOOTER:END -->/,
      `<!-- NI18:FOOTER:START -->\n${localFooter}\n<!-- NI18:FOOTER:END -->`
    );
  }

  if (updated !== content) {
    fs.writeFileSync(filePath, updated, 'utf8');
    console.log(`Synced: ${path.relative(rootDir, filePath)}`);
    return true;
  }
  return false;
}

let count = 0;
for (const file of LOCAL_PAGES) {
  if (syncFile(path.join(rootDir, file), 0)) count++;
}

if (fs.existsSync(blogsDir)) {
  for (const file of fs.readdirSync(blogsDir).filter(f => f.endsWith('.html'))) {
    if (syncFile(path.join(blogsDir, file), 1)) count++;
  }
}

console.log(`Build complete (${count} file(s) updated).`);
