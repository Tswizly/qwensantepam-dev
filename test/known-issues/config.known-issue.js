// KNOWN ISSUES in configuration files. These FAIL today on purpose.
// Run with `npm run known-issues`. When one passes, move it into test/config
// and delete the matching exception there.
require('../helpers/cht-global');
const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { appForms, formXml } = require('../helpers/config');
const { app, APP_FORMS_DIR } = require('../helpers/paths');

describe('KNOWN ISSUE: configuration', () => {
  it('summary tasks only copy fields that some form saves', () => {
    const src = fs.readFileSync(app('tasks.js'), 'utf8');
    const copied = [...new Set([...src.matchAll(/getEncounterFieldValue\(\s*encounterReports\s*,\s*'([^']+)'/g)].map(m => m[1]))];
    const saved = new Set();
    fs.readdirSync(APP_FORMS_DIR).filter(f => f.endsWith('.xml') && !/Summary/.test(f)).forEach(f => {
      for (const m of fs.readFileSync(path.join(APP_FORMS_DIR, f), 'utf8').matchAll(/<bind nodeset="[^"]*\/([A-Za-z0-9_]+)"/g)) saved.add(m[1]);
    });
    const orphan = copied.filter(f => { const b = f.replace(/^_/, ''); return !saved.has(f) && !saved.has(b) && !saved.has(`_${b}`); });
    expect(orphan).to.deep.equal([]);
  });

  // Triage saves the answer at emergency_triage_group/has_emergency_symptoms and the
  // flag at _has_emergency_symptoms = 'true'. The adult and youth summary tasks only
  // check fields.has_emergency_symptoms === 'true', which never exists (see
  // test/forms/triage.spec.js). Low impact today because emergency triage sets no routes.
  it('adult and youth summary tasks read the emergency flag the triage form saves', () => {
    const src = fs.readFileSync(app('tasks.js'), 'utf8');
    expect(src).to.not.match(/has_emergency_symptoms === 'true'\) return true/);
  });

  // [GUESS] Places in this app use `type: 'clinic'` (see json_docs), but several
  // stock form expressions only check `contact_type`. stock_count checks both.
  it('[GUESS] stock form expressions accept places that use `type` as well as `contact_type`', () => {
    const offenders = appForms()
      .filter(f => f.hasXml && /^stock_/.test(f.id) && f.properties && f.properties.context && f.properties.context.expression)
      .filter(f => /contact_type ===/.test(f.properties.context.expression) && !/\.type ===/.test(f.properties.context.expression))
      .map(f => f.id);
    expect(offenders).to.deep.equal([]);
  });

  it('no TODO placeholder text is left in summary forms shown to nurses', () => {
    const withTodo = ['ADT_Form014_Summary', 'ELD_Form012_Summary', 'YAA_Form009_Summary', 'CHD_Form009_Summary', 'TRI_Form002_Child_Triage']
      .filter(id => /<value>[^<]*\bTODO\b/.test(formXml(id)));
    expect(withTodo).to.deep.equal([]);
  });
});
