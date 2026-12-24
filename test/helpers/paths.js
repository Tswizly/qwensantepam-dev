// Shared paths. The tests assume this folder sits at <app root>/test.
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..', '..');

module.exports = {
  APP_DIR,
  APP_FORMS_DIR: path.join(APP_DIR, 'forms', 'app'),
  CONTACT_FORMS_DIR: path.join(APP_DIR, 'forms', 'contact'),
  TRANSLATIONS_DIR: path.join(APP_DIR, 'translations'),
  HARNESS_DEFAULTS: path.join(APP_DIR, 'harness.defaults.json'),
  app: (file) => path.join(APP_DIR, file),
};
