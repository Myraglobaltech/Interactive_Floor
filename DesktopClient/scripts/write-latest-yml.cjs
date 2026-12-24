'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const pkg = require('../package.json');
const releaseDir = path.join(__dirname, '..', 'release');
const fileName = `Mo-SEN-Studio-Setup-${pkg.version}.exe`;
const installerPath = path.join(releaseDir, fileName);
if (!fs.existsSync(installerPath)) throw new Error(`Installer not found: ${installerPath}`);

const contents = fs.readFileSync(installerPath);
const sha512 = crypto.createHash('sha512').update(contents).digest('base64');
const size = contents.length;
const releaseDate = new Date().toISOString();
const yaml = [
  `version: ${pkg.version}`,
  'files:',
  `  - url: "${fileName}"`,
  `    sha512: "${sha512}"`,
  `    size: ${size}`,
  `path: "${fileName}"`,
  `sha512: "${sha512}"`,
  `releaseDate: "${releaseDate}"`,
  ''
].join('\n');
fs.writeFileSync(path.join(releaseDir, 'latest.yml'), yaml);
console.log(`Wrote update metadata for ${fileName}`);
