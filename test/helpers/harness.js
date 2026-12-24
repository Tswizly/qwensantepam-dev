// One Harness instance per spec file, configured for this app.
// The harness drives the real compiled XForms and the compiled app_settings.json
// in a headless Chrome, so run `npm test` (compile-forms + compile-app-settings,
// then the tests) or the two compile scripts before these tests, or they test stale files.
const { expect } = require('chai');
const Harness = require('cht-conf-test-harness');
const { APP_DIR, HARNESS_DEFAULTS } = require('./paths');

// Chrome refuses to start as root without --no-sandbox (CI containers, Docker).
const runningAsRoot = typeof process.getuid === 'function' && process.getuid() === 0;

function createHarness(overrides = {}) {
  return new Harness(Object.assign({
    directory: APP_DIR,
    harnessDataPath: HARNESS_DEFAULTS,
    headless: true,
    args: runningAsRoot ? ['--no-sandbox'] : [],
    verbose: false,
    logFormErrors: false,
  }, overrides));
}

// Console noise that is expected in CHT forms and not a defect:
// forms carry both /data/source and /data/inputs/source.
const BENIGN = [/bindJsonToXml: Using the matcher ">[a-z_]+, >inputs>[a-z_]+" we found 2 elements/];

function expectNoConsoleErrors(harness) {
  const errors = harness.consoleErrors
    .map(e => (e && typeof e.text === 'function' ? e.text() : String(e)))
    .filter(text => !BENIGN.some(re => re.test(text)));
  expect(errors, 'browser console errors').to.deep.equal([]);
}

module.exports = createHarness;
module.exports.expectNoConsoleErrors = expectNoConsoleErrors;
