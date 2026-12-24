'use strict';

const build = require('./package.json').build;
const url = String(process.env.MOSEN_UPDATE_FEED || 'https://github.com/OWNER/PRIVATE-SOURCE-PUBLIC-RELEASES/releases/latest/download/').trim();
if (!/^https:\/\//i.test(url)) throw new Error('MOSEN_UPDATE_FEED must be an HTTPS URL.');

module.exports = {
  ...build,
  publish: [{ provider: 'generic', url: url.endsWith('/') ? url : `${url}/` }]
};
