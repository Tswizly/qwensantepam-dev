// contact-summary.templated.js: the patient profile cards.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');

const harness = createHarness();
const DAY = 24 * 60 * 60 * 1000;

const cardFields = (summary, label) => {
  const card = summary.cards.find(c => c.label === label);
  expect(card, `card ${label}`).to.exist;
  return card.fields.map(f => f.value);
};

describe('Contact summary', () => {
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

  const summaryReport = (fields, daysAgo = 0) => ({
    _id: `summary-${Math.random()}`, type: 'data_record', form: 'ADT_Form014_Summary',
    reported_date: harness.getNow() - daysAgo * DAY,
    fields: Object.assign({ patient_id: 'adult_patient', patient_uuid: 'adult_patient' }, fields),
  });

  it('shows no assessments and no active conditions for a new patient', async () => {
    const summary = await harness.getContactSummary();
    expect(cardFields(summary, 'contact_summary.assessment_history')).to.deep.equal(['contact_summary.no_assessments_found']);
    expect(cardFields(summary, 'contact_summary.current_conditions')).to.deep.equal(['contact_summary.no_active_conditions']);
    expect(summary.context.alive).to.equal(true);
  });

  it('lists a recent hypertension grade under recent conditions', async () => {
    harness.pushMockedDoc(summaryReport({ _result_hypertension_grade_2: 'true' }, 3));
    const values = cardFields(await harness.getContactSummary(), 'contact_summary.current_conditions');
    expect(values.join(' | ')).to.match(/hypertension_grade_2|grade 2/i);
  });

  it('drops a temporary condition after 30 days', async () => {
    harness.pushMockedDoc(summaryReport({ _result_risk_malaria: 'true' }, 31));
    const values = cardFields(await harness.getContactSummary(), 'contact_summary.current_conditions');
    expect(values).to.deep.equal(['contact_summary.no_active_conditions']);
  });

  it('shows chronic conditions from the patient profile', async () => {
    harness.pushMockedDoc({ _id: 'chronic_patient', type: 'person', name: 'Chronic', date_of_birth: '1970-01-01', sex: 'male', chronic_hypertension: 'true', parent: { _id: 'zone', parent: { _id: 'area', parent: { _id: 'facility' } } } });
    harness.subject = 'chronic_patient';
    const values = cardFields(await harness.getContactSummary(), 'contact_summary.current_conditions');
    expect(values).to.include('condition.hypertension');
  });

  it('marks the patient deceased after a death report, and alive again after undo', async () => {
    harness.pushMockedDoc({ _id: 'death', type: 'data_record', form: 'GEN_Form005_DeathReport', reported_date: harness.getNow() - DAY, fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient' } });
    expect((await harness.getContactSummary()).context.alive).to.equal(false);
    harness.pushMockedDoc({ _id: 'undo', type: 'data_record', form: 'GEN_Form006_UndoDeathReport', reported_date: harness.getNow(), fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient' } });
    expect((await harness.getContactSummary()).context.alive).to.equal(true);
  });
});
