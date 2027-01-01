const fs = require('fs');
const path = require('path');

const HOST = 'ni18-in.github.io';
const BASE_URL = `https://${HOST}/ni18/`;
const KEY = '40376e9081b680d69426d886cbb10255';
const KEY_LOCATION = `${BASE_URL}${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/IndexNow';
const SITEMAP_PATH = path.join(__dirname, '..', 'sitemap.xml');

function getUrlsFromSitemap() {
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((m) => m[1].trim())
    .filter((u) => u.startsWith(BASE_URL));
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const explicitUrls = args.filter((a) => !a.startsWith('--'));
  const urlList = explicitUrls.length > 0 ? explicitUrls : getUrlsFromSitemap();

  if (urlList.length === 0) {
    console.error('No URLs found to submit.');
    process.exit(1);
  }

  const invalid = urlList.filter((u) => !u.startsWith(BASE_URL));
  if (invalid.length > 0) {
    console.error(`All URLs must start with ${BASE_URL}. Invalid:\n${invalid.join('\n')}`);
    process.exit(1);
  }

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList
  };

  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    console.log(`\nDry run complete (${urlList.length} URLs).`);
    return;
  }

  // Verify the hosted key file is reachable before notifying IndexNow.
  const keyCheck = await fetch(KEY_LOCATION);
  const keyBody = keyCheck.ok ? (await keyCheck.text()).trim() : '';
  if (!keyCheck.ok || keyBody !== KEY) {
    console.error(
      `IndexNow key file is not live yet at ${KEY_LOCATION} (HTTP ${keyCheck.status}).\n` +
      `Commit and push ${KEY}.txt to GitHub Pages first, wait ~1-2 minutes, then re-run this script.`
    );
    process.exit(1);
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  if (res.status === 200 || res.status === 202) {
    console.log(`IndexNow accepted ${urlList.length} URLs (HTTP ${res.status}).`);
    return;
  }

  console.error(`IndexNow submission failed (HTTP ${res.status}): ${text || res.statusText}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
