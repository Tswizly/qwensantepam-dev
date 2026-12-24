// The four "final summary" tasks: one per age band, shown once every condition
// form routed by triage is done, and gone once the summary is submitted.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { DAY, BASE_TIME, report, triage, contactWith } = require('../helpers/fixtures');

const SUMMARY = {
  CHD: { task: 'triage_final_summary_children', form: 'CHD_Form009_Summary', ages: [0, 5] },
  YAA: { task: 'triage_final_summary_youth', form: 'YAA_Form009_Summary', ages: [6, 17] },
  ADT: { task: 'triage_final_summary_adult', form: 'ADT_Form014_Summary', ages: [18, 64] },
  ELD: { task: 'triage_final_summary_elderly', form: 'ELD_Form012_Summary', ages: [65, 90] },
};
const summaryTasks = Object.values(SUMMARY).map(s => tasks.find(t => t.name === s.task));
const routeTasks = tasks.filter(t =>
  Array.isArray(t.appliesToType) && t.appliesToType.includes('TRI_Form001_Triage') &&
  !Object.values(SUMMARY).some(s => s.task === t.name));

const ALL_ROUTES = ['route_other', 'route_anemia', 'route_anemia_malnutrition', 'route_digestive', 'route_fever',
  'route_hypertension', 'route_pregnancy', 'route_respiratory', 'route_chronic_pain', 'route_skin', 'route_stroke',
  'route_uti_std', 'route_wound', 'route_vision', 'route_diabetes'];

// Names of the summary tasks that apply for this contact + triage report.
const summariesFor = (c, r) => summaryTasks.filter(t => t.appliesToType.includes(r.form) && t.appliesIf(c, r)).map(t => t.name);

// The condition forms the route tasks create for this triage report.
const routedForms = (c, r) => routeTasks.filter(t => t.appliesToType.includes(r.form) && t.appliesIf(c, r)).map(t => t.actions[0].form);

describe('Final summary tasks (tasks.js)', () => {
  it('each summary task opens its own summary form', () => {
    Object.values(SUMMARY).forEach(s => {
      const t = tasks.find(x => x.name === s.task);
      expect(t, s.task).to.exist;
      expect(t.actions[0].form).to.equal(s.form);
    });
  });

  Object.entries(SUMMARY).forEach(([band, s]) => {
    describe(`${band} (${s.ages[0]}-${s.ages[1]})`, () => {
      s.ages.forEach(age => {
        it(`age ${age}: only the ${band} summary applies when triage routes nowhere`, () => {
          const r = triage(age, []);
          expect(summariesFor(contactWith([r]), r)).to.deep.equal([s.task]);
        });
      });

      it('waits until the routed condition form is submitted', () => {
        const age = s.ages[0];
        const route = band === 'CHD' ? 'route_digestive' : 'route_skin';
        const r = triage(age, [route]);
        expect(summariesFor(contactWith([r]), r), 'before condition form').to.deep.equal([]);

        const [conditionForm] = routedForms(contactWith([r]), r);
        const done = report(conditionForm, {}, { reported_date: r.reported_date + 60 * 1000 });
        expect(summariesFor(contactWith([r, done]), r), 'after condition form').to.deep.equal([s.task]);
      });

      it('disappears once the summary form is submitted', () => {
        const r = triage(s.ages[0], []);
        const summary = report(s.form, {}, { reported_date: r.reported_date + 60 * 1000 });
        expect(summariesFor(contactWith([r, summary]), r)).to.deep.equal([]);
      });

      it('only follows the latest triage', () => {
        const oldTriage = triage(s.ages[0], [], {}, { reported_date: BASE_TIME - 2 * DAY });
        const newTriage = triage(s.ages[0], []);
        const c = contactWith([oldTriage, newTriage]);
        expect(summariesFor(c, oldTriage), 'old triage').to.deep.equal([]);
        expect(summariesFor(c, newTriage), 'new triage').to.deep.equal([s.task]);
      });

      it('does not count a condition form submitted before this triage', () => {
        const route = band === 'CHD' ? 'route_digestive' : 'route_skin';
        const r = triage(s.ages[0], [route]);
        const [conditionForm] = routedForms(contactWith([r]), r);
        const earlier = report(conditionForm, {}, { reported_date: r.reported_date - DAY });
        expect(summariesFor(contactWith([earlier, r]), r)).to.deep.equal([]);
      });

      it('is not shown for a muted contact', () => {
        const r = triage(s.ages[0], []);
        expect(summariesFor(contactWith([r], { muted: true }), r)).to.deep.equal([]);
      });

      it('lasts 30 days from triage', () => {
        const t = tasks.find(x => x.name === s.task);
        expect(t.events).to.deep.equal([{ start: 0, days: 0, end: 30 }]);
      });
    });
  });

  // The most important flow check: for every route and age, completing every
  // condition form that triage created must unlock the summary. If a summary
  // waits for a form that no task creates, the patient's visit can never finish.
  describe('every routed visit can reach its summary', () => {
    const AGES = [0, 5, 6, 11, 17, 18, 59, 60, 64, 65, 90];
    // Combinations that are blocked today. Each is covered by a failing test in
    // test/known-issues/summary-blocked.known-issue.js. Remove from here once fixed.
    const KNOWN_BLOCKED = ['6:route_pregnancy', '60:route_pregnancy', '64:route_pregnancy'];
    AGES.forEach(age => {
      ALL_ROUTES.filter(route => !KNOWN_BLOCKED.includes(`${age}:${route}`)).forEach(route => {
        it(`age ${age}, ${route}`, () => {
          const r = triage(age, [route]);
          const created = routedForms(contactWith([r]), r);
          const submitted = created.map((form, i) => report(form, {}, { reported_date: r.reported_date + (i + 1) * 60 * 1000 }));
          expect(summariesFor(contactWith([r, ...submitted]), r)).to.have.lengthOf(1);
        });
      });
    });
  });
});
