// Age routing: which condition-form task a triage report creates, for each
// route flag and each age. This is the contract between the triage forms and
// tasks.js. If you change an age band on purpose, change EXPECTED below too.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { triage, contactWith } = require('../helpers/fixtures');

const TRIAGE_FORMS = ['TRI_Form001_Triage', 'TRI_Form002_Child_Triage'];
const SUMMARY_TASKS = ['triage_final_summary_children', 'triage_final_summary_youth', 'triage_final_summary_adult', 'triage_final_summary_elderly'];

// Condition-form tasks only (the summary tasks are tested in summary-tasks.spec.js).
const routeTasks = tasks.filter(t =>
  t.appliesTo === 'reports' &&
  Array.isArray(t.appliesToType) && t.appliesToType.some(f => TRIAGE_FORMS.includes(f)) &&
  !SUMMARY_TASKS.includes(t.name));

// Ages at and around every band edge used in the app.
const AGES = [0, 5, 6, 10, 11, 17, 18, 59, 60, 64, 65, 90];

const band = (age) => {
  if (age <= 5) return 'CHD';
  if (age <= 17) return 'YAA';
  if (age <= 64) return 'ADT';
  return 'ELD';
};

// EXPECTED[route](age) => list of forms whose task should appear.
// Lines marked [CONFIRM] encode current behaviour that we have not yet confirmed
// is clinically intended.
const EXPECTED = {
  route_other: (a) => ({ CHD: ['CHD_Form007_Other'], YAA: ['YAA_Form007_Other'], ADT: ['ADT_Form012_Other'], ELD: ['ELD_Form013_Other'] })[band(a)],
  route_anemia: (a) => (a >= 18 ? ['ADT_Form013_Anemia'] : a >= 6 ? ['YAA_Form008_Malnutrition_Anemia'] : []),
  route_anemia_malnutrition: (a) => (a <= 5 ? ['CHD_Form008_Malnutrition_Anemia'] : a <= 17 ? ['YAA_Form008_Malnutrition_Anemia'] : []),
  route_digestive: (a) => ({ CHD: ['CHD_Form001_DigestiveConditions'], YAA: ['YAA_Form001_DigestiveConditions'], ADT: ['ADT_Form002_DigestiveConditions'], ELD: ['ADT_Form002_DigestiveConditions'] })[band(a)],
  // Current behaviour: no fever follow-up under 18 (owner confirmed there is no child fever form).
  // The gap is tracked in test/known-issues/fever-under-18.known-issue.js; update this line when it is fixed.
  route_fever: (a) => (a >= 18 ? ['ADT_Form003_Fever'] : []),
  route_hypertension: (a) => (a >= 18 ? ['ADT_Form004_Hypertension'] : []),
  // [CONFIRM] Pregnancy follow-up stops at 59 (triage only asks pregnancy status for ages 11-59).
  route_pregnancy: (a) => (a >= 11 && a <= 59 ? ['ADT_Form005_Pregnancy'] : []),
  route_respiratory: (a) => ({ CHD: ['CHD_Form002_RespiratoryInfections'], YAA: ['YAA_Form002_RespiratoryConditions'], ADT: ['ADT_Form006_RespiratoryConditions'], ELD: ['ELD_Form006_RespiratoryConditions'] })[band(a)],
  route_chronic_pain: (a) => (a >= 65 ? ['ELD_Form001_ChronicPain'] : []),
  route_skin: (a) => ({ CHD: ['CHD_Form003_SkinConditions'], YAA: ['YAA_Form003_SkinConditions'], ADT: ['ADT_Form007_SkinConditions'], ELD: ['ADT_Form007_SkinConditions'] })[band(a)],
  // A stroke route opens both the stroke form and the hypertension form.
  route_stroke: (a) => (a >= 18 ? ['ADT_Form004_Hypertension', 'ADT_Form008_Stroke'] : []),
  // [CONFIRM] No UTI/STD form for ages 0-5.
  route_uti_std: (a) => ({ CHD: [], YAA: ['YAA_Form004_UTIandSTD'], ADT: ['ADT_Form009_UTIandSTD'], ELD: ['ELD_Form009_UTIandSTD'] })[band(a)],
  route_wound: (a) => ({ CHD: ['CHD_Form005_Wounds'], YAA: ['YAA_Form006_Wounds'], ADT: ['ADT_Form011_Wounds'], ELD: ['ELD_Form011_Wounds'] })[band(a)],
  route_vision: (a) => ({ CHD: ['CHD_Form004_Vision'], YAA: ['YAA_Form005_Vision'], ADT: ['ADT_Form010_Vision'], ELD: ['ELD_Form010_Vision'] })[band(a)],
  route_diabetes: (a) => (a >= 18 ? ['ADT_Form001_Diabetes'] : []),
};

function formsCreatedBy(report, contactOverrides = {}) {
  const c = contactWith([report], contactOverrides);
  return routeTasks
    .filter(t => t.appliesToType.includes(report.form) && t.appliesIf(c, report))
    .map(t => t.actions[0].form)
    .sort();
}

describe('Task routing by age (tasks.js)', () => {
  Object.keys(EXPECTED).forEach(route => {
    describe(route, () => {
      AGES.forEach(age => {
        const expected = EXPECTED[route](age).slice().sort();
        it(`age ${age} -> ${expected.length ? expected.join(', ') : 'no task'}`, () => {
          expect(formsCreatedBy(triage(age, [route]))).to.deep.equal(expected);
        });
      });
    });
  });

  it('creates no condition task when no route flag is set', () => {
    AGES.forEach(age => expect(formsCreatedBy(triage(age, [])), `age ${age}`).to.deep.equal([]));
  });

  it('creates one task per route when several routes are set', () => {
    const forms = formsCreatedBy(triage(30, ['route_fever', 'route_diabetes', 'route_skin']));
    expect(forms).to.deep.equal(['ADT_Form001_Diabetes', 'ADT_Form003_Fever', 'ADT_Form007_SkinConditions']);
  });

  it('creates no condition tasks for a muted contact', () => {
    AGES.forEach(age => {
      expect(formsCreatedBy(triage(age, Object.keys(EXPECTED)), { muted: true }), `age ${age}`).to.deep.equal([]);
    });
  });

  it('every route task opens a form that exists in forms/app', () => {
    const fs = require('fs');
    const { APP_FORMS_DIR } = require('../helpers/paths');
    routeTasks.forEach(t => t.actions.forEach(a => {
      expect(fs.existsSync(`${APP_FORMS_DIR}/${a.form}.xml`), `${t.name} -> ${a.form}`).to.equal(true);
    }));
  });

  it('every route task is due and visible on the day of triage only', () => {
    routeTasks.forEach(t => {
      expect(t.events, t.name).to.deep.equal([{ start: 0, days: 0, end: 0 }]);
    });
  });
});
