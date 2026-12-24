// ADT_Form004_Hypertension: blood pressure grading and hypertensive urgency.
//
// Rules as written in the current ADT_Form004_Hypertension.xlsx:
//   - BP >= 130/85 asks for a second reading; the LOWER of each reading is used.
//   - Urgency  = (systolic > 150 or diastolic > 110) AND at least one danger sign.
//   - Grade 3  = systolic > 180 or diastolic > 110 (and not urgency)
//   - Grade 2  = systolic > 150 or diastolic > 100
//   - Grade 1  = systolic >= 140 or diastolic >= 90
// The 150 systolic cut-off was confirmed as intentional by the app owner (2026-12-20).
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const { expectNoConsoleErrors } = createHarness;

const harness = createHarness();

const RESULT_FIELDS = ['_result_hypertensive_urgency', '_result_hypertension_grade_3', '_result_hypertension_grade_2', '_result_hypertension_grade_1'];

// Returns the one result field that is 'true', or 'none'.
async function assess(dangerSigns, first, second) {
  const bpPage = [dangerSigns, first[0], first[1]];
  if (second) bpPage.push(second[0], second[1]);
  const result = await harness.fillForm('ADT_Form004_Hypertension', ['register_hypertension'], bpPage, []);
  expect(result.errors, JSON.stringify(result.errors)).to.be.empty;
  const data = result.report.fields.data;
  const positives = RESULT_FIELDS.filter(f => data[f] === 'true');
  expect(positives.length, `more than one result: ${positives}`).to.be.at.most(1);
  return { result: positives[0] || 'none', data };
}

describe('ADT_Form004_Hypertension', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01');
    harness.subject = 'adult_patient';
  });
  afterEach(() => expectNoConsoleErrors(harness));

  it('normal BP: no result and no second reading', async () => {
    const { result, data } = await assess('', [120, 80]);
    expect(result).to.equal('none');
    expect(data._bp_remeasure).to.equal('false');
  });

  it('grade 1 at 140/90', async () => {
    expect((await assess('', [140, 90], [140, 90])).result).to.equal('_result_hypertension_grade_1');
  });

  it('grade 2 above 150 systolic', async () => {
    expect((await assess('', [160, 95], [158, 95])).result).to.equal('_result_hypertension_grade_2');
  });

  it('grade 3 above 180 systolic without danger signs', async () => {
    expect((await assess('', [190, 100], [188, 100])).result).to.equal('_result_hypertension_grade_3');
  });

  it('urgency: high BP with a danger sign', async () => {
    expect((await assess('headache', [160, 95], [160, 95])).result).to.equal('_result_hypertensive_urgency');
  });

  it('urgency wins over grade 3', async () => {
    expect((await assess('blurry_vision', [200, 120], [200, 120])).result).to.equal('_result_hypertensive_urgency');
  });

  // Regression test for the HIGH issue: any danger sign used to mean urgency,
  // whatever the blood pressure.
  it('a danger sign with normal BP is NOT urgency', async () => {
    expect((await assess('headache', [120, 80])).result).to.equal('none');
  });

  it('a danger sign with grade 1 BP is grade 1, not urgency', async () => {
    expect((await assess('vertigo', [145, 92], [145, 92])).result).to.equal('_result_hypertension_grade_1');
  });

  it('uses the lower of the two readings', async () => {
    const { result, data } = await assess('', [150, 95], [135, 85]);
    expect(data._bp_remeasure).to.equal('true');
    expect(result).to.equal('none');
  });
});
