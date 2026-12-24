// The contract between condition forms, the summary tasks and the summary forms.
//
// 1. Every hidden input a summary form reads (/data/_xxx with no calculation) must
//    be filled by its task's modifyContent. Otherwise the summary silently shows
//    the wrong branch (this is how "malaria positive" showed as negative).
// 2. Every field modifyContent copies must be saved by some triage/condition form.
require('../helpers/cht-global');
const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { formXml } = require('../helpers/config');
const { APP_FORMS_DIR, app } = require('../helpers/paths');

const SUMMARIES = {
  triage_final_summary_children: 'CHD_Form009_Summary',
  triage_final_summary_youth: 'YAA_Form009_Summary',
  triage_final_summary_adult: 'ADT_Form014_Summary',
  triage_final_summary_elderly: 'ELD_Form012_Summary',
};

// Known gaps covered by failing tests in test/known-issues/config.known-issue.js.
const KNOWN_UNPRODUCED_FIELDS = ['_result_urgent_referral', '_result_chronic_pain', '_result_referral_needed'];

const contentKeys = (taskName) => {
  const t = tasks.find(x => x.name === taskName);
  const content = {};
  t.actions[0].modifyContent(content, { contact: { _id: 'p' }, reports: [] }, { fields: {}, reported_date: 0 });
  return Object.keys(content);
};

const summaryInputs = (formId) => [...formXml(formId).matchAll(/<bind nodeset="\/data\/(_[A-Za-z0-9_]+)"([^>]*)>/g)]
  .filter(m => !/calculate=/.test(m[2]))
  .map(m => m[1]);

const fieldsSavedByConditionForms = () => {
  const names = new Set();
  fs.readdirSync(APP_FORMS_DIR).filter(f => f.endsWith('.xml') && !/Summary/.test(f)).forEach(f => {
    const xml = fs.readFileSync(path.join(APP_FORMS_DIR, f), 'utf8');
    for (const m of xml.matchAll(/<bind nodeset="[^"]*\/([A-Za-z0-9_]+)"/g)) names.add(m[1]);
  });
  return names;
};

describe('Summary data contract', () => {
  Object.entries(SUMMARIES).forEach(([taskName, formId]) => {
    it(`${formId}: every hidden input is filled by ${taskName}`, () => {
      const provided = contentKeys(taskName);
      const missing = summaryInputs(formId).filter(input => !provided.includes(input));
      expect(missing, 'inputs the summary reads but the task never fills').to.deep.equal([]);
    });
  });

  it('every field the summary tasks copy is saved by a triage or condition form', () => {
    const src = fs.readFileSync(app('tasks.js'), 'utf8');
    const copied = new Set([...src.matchAll(/getEncounterFieldValue\(\s*encounterReports\s*,\s*'([^']+)'/g)].map(m => m[1]));
    const saved = fieldsSavedByConditionForms();
    const orphan = [...copied].filter(f => {
      const bare = f.replace(/^_/, '');
      return !saved.has(f) && !saved.has(bare) && !saved.has(`_${bare}`);
    }).filter(f => !KNOWN_UNPRODUCED_FIELDS.includes(f));
    expect(orphan, 'fields copied from forms that no form saves').to.deep.equal([]);
  });

  it('the Fever form saves the malaria result under the name tasks.js reads', () => {
    const fever = formXml('ADT_Form003_Fever');
    expect(fever).to.match(/nodeset="\/data\/data\/_rapid_test_result"/);
    const src = fs.readFileSync(app('tasks.js'), 'utf8');
    expect(src).to.match(/_malaria_rapid_test_result\s*=\s*getEncounterFieldValue\(\s*encounterReports\s*,\s*'_rapid_test_result'/);
  });
});
