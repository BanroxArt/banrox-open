// Tells IndexNow engines (Bing, Yandex, Naver...) that the sitemap URLs changed.
// Setup once: put a key in INDEXNOW_KEY and commit a file named <key>.txt containing the key at the site root.
import { readFileSync } from 'node:fs';
const key = process.env.INDEXNOW_KEY;
if (!key) { console.error('Set INDEXNOW_KEY'); process.exit(1); }
const urlList = [...readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const host = new URL(urlList[0]).host;
const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation: new URL(`${key}.txt`, urlList[0]).href, urlList }) });
console.log(res.status, res.statusText, `${urlList.length} URLs`);
if (!res.ok) process.exit(1);
