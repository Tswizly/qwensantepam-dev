// Whole visits after the 2026-12-23 fixes: weight carry-over (C0), warnings (C7, C15), deaths (W6), supervisor task (W7).
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const drive = require('../helpers/drive');

const harness = createHarness();
const forms = tasks => tasks.map(t => t.emission.actions[0].form).sort();
const summaryValues = async (field) => harness.page.evaluate(n => {
  const el = document.querySelector(`[name$="/${n}"]`); return el && el.value;
}, field);

describe('Visits from start to finish', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => { await harness.clear(); harness.setNow('2026-06-01T09:00:00'); });

  it('C0 a 4 kg child gets the 4 kg dose, not the 10 kg one', async () => {
    harness.subject = 'child_patient';
    const t = await harness.fillForm('TRI_Form002_Child_Triage', ['triage'], ['no'], [4, 60, 37, 98, 30, 110, 'chd_skin'], ['yes', 'yes', 'yes', 'yes']);
    expect(t.errors).to.be.empty; harness.flush({ minutes: 5 });
    const [skin] = await harness.getTasks(); expect(skin.emission.actions[0].form).to.equal('CHD_Form003_SkinConditions');
    await harness.loadAction(skin);
    expect((await harness.fillForm(['crusts_lesions'], [])).errors).to.be.empty; harness.flush({ minutes: 5 });
    const [sum] = await harness.getTasks(); expect(sum.emission.actions[0].form).to.equal('CHD_Form009_Summary');
    expect(String(sum.emission.actions[0].content._child_weight)).to.equal('4');
    await harness.loadAction(sum);
    expect(await summaryValues('qty_paracetamol_syrup')).to.equal('15');
  });

  it('C0 a 20 kg youth gets the 20 kg dose', async () => {
    harness.subject = 'youth_patient';
    const t = await harness.fillForm('TRI_Form002_Child_Triage', ['triage'], ['no'], [20, 120, 37, 98, 18, 80, 'no', 'yaa_skin'], []);
    expect(t.errors).to.be.empty; harness.flush({ minutes: 5 });
    await harness.loadAction((await harness.getTasks())[0]);
    expect((await harness.fillForm(['crusts_lesions'], [])).errors).to.be.empty; harness.flush({ minutes: 5 });
    const [sum] = await harness.getTasks(); expect(sum.emission.actions[0].form).to.equal('YAA_Form009_Summary');
    expect(String(sum.emission.actions[0].content.patient_weight)).to.equal('20');
    await harness.loadAction(sum);
    expect(await summaryValues('cloxacillin_impetigo_qty')).to.equal('20');
  });

  it('C7 pregnancy warnings only for a pregnant patient', async () => {
    const run = preg => drive(harness, 'ADT_Form014_Summary', { subject: 'adult_female_patient', content: Object.assign({ _result_uti: 'true', _result_ring_worm: 'true', _result_ringworm: 'true' }, preg) });
    const yes = await run({ _pregnancy_form_purpose: 'perform_followup' }); const no = await run({});
    expect(yes.values.is_pregnant).to.equal('true'); expect(yes.shown.preg_warning_uti).to.equal(true);
    expect(yes.shown.preg_warning_ringworm).to.equal(true); expect(no.shown.preg_warning_uti).to.equal(false);
  });

  it('C15 two antibiotics: note appears, nothing is blocked', async () => {
    const content = { _result_gastritis_serious: 'true', _result_gastritis_not_serious: 'true', _h_pylori_rapid_test_result: 'positive', _result_pneumonia: 'true' };
    const one = await drive(harness, 'ADT_Form014_Summary', { subject: 'adult_patient', content, answers: { confirm_amoxicillin_500mg_pneu: 'confirmation' } });
    expect(one.shown.grp_multiple_antibiotics).to.equal(false);
    const two = await drive(harness, 'ADT_Form014_Summary', { subject: 'adult_patient', content, answers: { confirm_amoxicillin_500mg_pneu: 'confirmation', confirm_metronidazole_500mg_gastritis: 'confirmation' } });
    expect(two.values.antibiotics_given_count).to.equal('2'); expect(two.shown).to.include({ grp_multiple_antibiotics: true, res_multiple_antibiotics: true });
  });

  it('W6 no condition tasks after a death report; back after an undo', async () => {
    harness.subject = 'adult_patient';
    await harness.fillForm('TRI_Form001_Triage', ['triage'], ['no'], [120, 80, 37, 98, 16, 70, 70, 170, 'adt_skin'], []); harness.flush({ minutes: 5 });
    expect(await harness.getTasks()).to.have.lengthOf(1);
    const report = form => harness.pushMockedDoc({ _id: form, type: 'data_record', form, contact: { _id: 'nurse' }, patient_id: 'adult_patient', fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient' }, reported_date: Date.now() });
    report('GEN_Form005_DeathReport'); expect(await harness.getTasks(), 'after death').to.have.lengthOf(0);
    harness.flush({ minutes: 5 }); report('GEN_Form006_UndoDeathReport'); expect(await harness.getTasks(), 'after undo').to.have.lengthOf(1);
  });

  it('contact summary: drugs are not doubled, malaria follows the test', async () => {
    harness.subject = 'adult_patient';
    harness.pushMockedDoc({ _id: 's1', type: 'data_record', form: 'ADT_Form014_Summary', patient_id: 'adult_patient', reported_date: Date.now(),
      fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient', _malaria_rapid_test_result: 'positive', _result_risk_malaria: 'true', _result_hypoglycemia: 'true', total_paracetamol_500mg: '10', _data_paracetamol_500mg_distributed: '10' } });
    const text = JSON.stringify(await harness.getContactSummary('adult_patient'));
    expect(text).to.include('paracetamol 500mg: 10').and.include('condition.malaria').and.include('condition.hypoglycemia');
  });

  it('W7 incident: only the supervisor gets a follow-up task, and the form clears it', async () => {
    harness.subject = 'adult_patient';
    harness.pushMockedDoc({ _id: 'inc1', type: 'data_record', form: 'GEN_Form003_Incidence_Report', patient_id: 'adult_patient', reported_date: Date.now(),
      fields: { patient_id: 'adult_patient', patient_uuid: 'adult_patient', incidence_report: { incident_category_label: 'Test', incident_severity: 'high' } } });
    const nurse = await harness.getTasks({ userRoles: ['nurse'] }); expect(forms(nurse)).to.deep.equal([]);
    const [task] = await harness.getTasks({ userRoles: ['nurse_supervisor'] }); expect(task, 'supervisor task').to.not.equal(undefined);
    await harness.loadAction(task);
    const done = await harness.fillForm(['yes', 'phone', 'reviewed', 'resolved', '']);
    expect(done.errors).to.be.empty; expect(done.report.fields.followup_source_report_id).to.equal('inc1');
    expect(await harness.getTasks({ userRoles: ['nurse_supervisor'] }), 'after follow-up').to.deep.equal([]);
  });
});
