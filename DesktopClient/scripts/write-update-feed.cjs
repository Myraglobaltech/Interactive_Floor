const fs = require('node:fs');
const path = require('node:path');

const url = String(process.env.MOSEN_UPDATE_FEED || 'https://github.com/OWNER/PRIVATE-SOURCE-PUBLIC-RELEASES/releases/latest/download/').trim();
if (!/^https:\/\//i.test(url)) throw new Error('MOSEN_UPDATE_FEED must be an HTTPS URL.');
const out = path.join(__dirname, '..', 'build', 'update-feed.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ url: url.endsWith('/') ? url : `${url}/` }, null, 2));
