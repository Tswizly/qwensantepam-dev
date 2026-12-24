// End-to-end visit: triage -> condition-form task -> summary task -> summary form,
// using the compiled forms and the compiled tasks in app_settings.json.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const { expectNoConsoleErrors } = createHarness;

const harness = createHarness();
const NORMAL_ADULT_VITALS = [120, 80, 37, 98, 16, 70, 70, 170];
const feverPage = ['yes', 38, 3, 'yes', 'chills'];

const taskForms = (tasks) => tasks.map(t => t.emission.actions[0].form).sort();

describe('Visit flow (triage to summary)', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01T09:00:00');
    harness.subject = 'adult_patient';
  });
  afterEach(() => expectNoConsoleErrors(harness));

  async function triageWithFever() {
    const triage = await harness.fillForm('TRI_Form001_Triage', ['triage'], ['no'], [...NORMAL_ADULT_VITALS, 'adt_fever'], []);
    expect(triage.errors).to.be.empty;
    // Real visits take minutes; reports with identical timestamps confuse task resolution.
    harness.flush({ minutes: 5 });
    return triage;
  }

  it('adult fever: Fever task first, then the adult summary', async () => {
    await triageWithFever();
    expect(taskForms(await harness.getTasks())).to.deep.equal(['ADT_Form003_Fever']);

    const [feverTask] = await harness.getTasks();
    await harness.loadAction(feverTask);
    const fever = await harness.fillForm(feverPage, ['yes', 'negative'], [], ['yes']);
    expect(fever.errors).to.be.empty;

    expect(taskForms(await harness.getTasks())).to.deep.equal(['ADT_Form014_Summary']);
  });

  // Regression for the HIGH malaria bug, end to end: the rapid test result must
  // reach the summary form and open the matching treatment section.
  [['positive', { pos: true, neg: false }], ['negative', { pos: false, neg: true }]].forEach(([testResult, expected]) => {
    it(`a ${testResult} malaria test opens the ${testResult} section of the adult summary`, async () => {
      await triageWithFever();
      await harness.loadAction((await harness.getTasks())[0]);
      await harness.fillForm(feverPage, testResult === 'positive' ? ['yes', testResult, ''] : ['yes', testResult], [], ['yes']);
      harness.flush({ minutes: 5 });

      const [summaryTask] = await harness.getTasks();
      expect(summaryTask.emission.actions[0].form).to.equal('ADT_Form014_Summary');
      expect(summaryTask.emission.actions[0].content._malaria_rapid_test_result).to.equal(testResult);

      await harness.loadAction(summaryTask);
      const shown = await harness.page.evaluate(() => {
        const visible = (name) => {
          const el = document.querySelector(`[name="/data/${name}"]`);
          return !!el && !el.classList.contains('disabled');
        };
        return { pos: visible('grp_malaria_pos'), neg: visible('grp_malaria_neg') };
      });
      expect(shown).to.deep.equal(expected);
    });
  });

  it('the Fever task is not offered to a different age band', async () => {
    harness.subject = 'youth_patient';
    await harness.fillForm('TRI_Form002_Child_Triage', ['triage'], ['no'], [40, 150, 38.5, 98, 18, 80, 'no', ''], []);
    const forms = taskForms(await harness.getTasks());
    expect(forms).to.not.include('ADT_Form003_Fever');
    expect(forms).to.include('YAA_Form009_Summary');
  });

  it('the summary task clears once the summary is submitted', async () => {
    await harness.fillForm('TRI_Form001_Triage', ['triage'], ['no'], [...NORMAL_ADULT_VITALS, ''], []);
    harness.flush({ minutes: 5 });
    const [summaryTask] = await harness.getTasks();
    expect(summaryTask.emission.actions[0].form).to.equal('ADT_Form014_Summary');
    // Submit a summary report directly; filling the whole summary form is out of scope here.
    harness.pushMockedDoc({ form: 'ADT_Form014_Summary', type: 'data_record', reported_date: harness.getNow(), fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient' } });
    expect(await harness.getTasks()).to.be.empty;
  });

  it('a missed Fever task disappears after its due day', async () => {
    await triageWithFever();
    expect(await harness.getTasks()).to.have.lengthOf(1);
    harness.flush({ days: 2 });
    // [CONFIRM] Condition tasks are only visible on the triage day and the day after.
    // Once the Fever task expires, the summary waits for a form nobody is asked to fill.
    expect(taskForms(await harness.getTasks())).to.deep.equal([]);
  });
});
