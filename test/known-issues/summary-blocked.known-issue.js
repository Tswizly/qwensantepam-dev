// KNOWN ISSUE: visits where the summary task can never appear.
// These tests describe the behaviour we want and FAIL today. Run with
// `npm run known-issues`. When one passes, move it into test/tasks and
// remove it from KNOWN_BLOCKED in test/tasks/summary-tasks.spec.js.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { report, triage, contactWith } = require('../helpers/fixtures');

const summaryTasks = tasks.filter(t => /^triage_final_summary_/.test(t.name));
const routeTasks = tasks.filter(t => Array.isArray(t.appliesToType) && t.appliesToType.includes('TRI_Form001_Triage') && !/^triage_final_summary_/.test(t.name));

function summaryAppearsAfterAllRoutedForms(age, route) {
  const r = triage(age, [route]);
  const created = routeTasks.filter(t => t.appliesIf(contactWith([r]), r)).map(t => t.actions[0].form);
  const submitted = created.map((form, i) => report(form, {}, { reported_date: r.reported_date + (i + 1) * 60000 }));
  const c = contactWith([r, ...submitted]);
  return summaryTasks.some(t => t.appliesIf(c, r));
}

describe('KNOWN ISSUE: summary blocked by pregnancy routing', () => {
  // Adult triage lets a nurse pick the pregnancy form by hand (manual select) for
  // ages 18-64, but adult_triage_route_pregnancy only fires up to 59, while the
  // adult summary still waits for ADT_Form005_Pregnancy.
  [60, 64].forEach(age => {
    it(`age ${age}: manual-select pregnancy does not block the adult summary`, () => {
      expect(summaryAppearsAfterAllRoutedForms(age, 'route_pregnancy')).to.equal(true);
    });
  });

  // Youth summary waits for the pregnancy form from age 6, but the youth pregnancy
  // task starts at 11. Triage only asks about pregnancy above 10, so this is hard to
  // reach today, but the two rules should agree.
  it('age 6: youth summary and youth pregnancy task agree on the age band', () => {
    expect(summaryAppearsAfterAllRoutedForms(6, 'route_pregnancy')).to.equal(true);
  });
});
