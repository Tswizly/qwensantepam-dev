// Loads the app's config files once for the static (no-browser) tests.
const fs = require('fs');
const path = require('path');
const { APP_DIR, APP_FORMS_DIR, TRANSLATIONS_DIR } = require('./paths');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

const baseSettings = readJson(path.join(APP_DIR, 'app_settings', 'base_settings.json'));

function appForms() {
  const files = fs.readdirSync(APP_FORMS_DIR);
  const ids = new Set(files
    .filter(f => /\.(xml|xlsx|properties\.json)$/.test(f))
    .map(f => f.replace(/\.(xml|xlsx|properties\.json)$/, '')));
  return [...ids].sort().map(id => ({
    id,
    hasXml: files.includes(`${id}.xml`),
    hasXlsx: files.includes(`${id}.xlsx`),
    properties: files.includes(`${id}.properties.json`) ? readJson(path.join(APP_FORMS_DIR, `${id}.properties.json`)) : undefined,
  }));
}

function formXml(formId) {
  return fs.readFileSync(path.join(APP_FORMS_DIR, `${formId}.xml`), 'utf8');
}

// Parses a .properties translation file into { key: value }.
function translations(locale) {
  const file = path.join(TRANSLATIONS_DIR, `messages-${locale}.properties`);
  const out = {};
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach(line => {
    if (!line || /^\s*[#!]/.test(line)) return;
    const idx = line.indexOf('=');
    if (idx < 0) return;
    out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  });
  return out;
}

const LOCALES = ['en', 'fr', 'ht'];

module.exports = { readJson, baseSettings, appForms, formXml, translations, LOCALES };
