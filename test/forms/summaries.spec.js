// Summary forms: medicine amounts by weight and one-condition-at-a-time sections (report items C0, C5-C8, C12-C15).
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const drive = require('../helpers/drive');

const harness = createHarness();
const A = 'ADT_Form014_Summary', E = 'ELD_Form012_Summary', C = 'CHD_Form009_Summary', Y = 'YAA_Form009_Summary';
const run = (form, subject, content, answers = {}, language) => drive(harness, form, { subject, content, answers, language });

describe('Summary forms', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => { await harness.clear(); harness.setNow('2026-06-01T09:00:00'); });

  [[4, '15'], [9, '30'], [12, '45'], [18, '60']].forEach(([kg, ml]) => it(`child ${kg} kg gets ${ml} ml paracetamol syrup`, async () => {
    const r = await run(C, 'child_patient', { _child_weight: String(kg), _result_pneumonia: 'true' });
    expect(r.values.qty_paracetamol_syrup).to.equal(ml);
    expect(r.shown).to.include({ grp_weight: false, weight_used_note: true });
    expect(r.text.weight_used_note).to.contain(`${kg} kg`);
  }));
  it('child without a triage weight: the nurse is asked, and the entered weight is used', async () => {
    const r = await run(C, 'child_patient', { _result_pneumonia: 'true' }, { weight_entered: 5 });
    expect(r.shown.grp_weight).to.equal(true); expect(r.values.qty_paracetamol_syrup).to.equal('15');
  });
  [[20, '5', '20'], [48, '14', '40'], [65, '18', '40']].forEach(([kg, p, x]) => it(`youth ${kg} kg gets ${p} paracetamol and ${x} cloxacillin`, async () => {
    const r = await run(Y, 'youth_patient', { patient_weight: String(kg), _result_tonsillitis: 'true', _result_impetigo: 'true' });
    expect(r.values.paracetamol_tonsillitis_qty).to.equal(p); expect(r.values.cloxacillin_impetigo_qty).to.equal(x);
    expect(r.shown.grp_weight).to.equal(false);
  }));
  it('youth without a triage weight is asked for it', async () => {
    const r = await run(Y, 'youth_patient', { _result_tonsillitis: 'true' }, { weight_entered: 30 });
    expect(r.shown.grp_weight).to.equal(true); expect(r.values.paracetamol_tonsillitis_qty).to.equal('9');
  });
  [[A, 'adult_female_patient'], [Y, 'youth_patient']].forEach(([form, who]) => {
    const mildFields = ['res_preg_htn_mild', 'res_preg_htn_mild_protocol', 'grp_gestational_htn_mild'];
    const sevFields = ['res_preg_htn_sev', 'res_preg_htn_sev_protocol', 'grp_gestational_htn_sev'];
    const M = '_result_gestational_hypertension_no_serious', S = '_result_gestational_hypertension_serious';
    [
      ['severe (both flags, as the pregnancy form sends them)', { [M]: 'true', [S]: 'true' }, false, true, 'sev', 1],
      ['mild', { [M]: 'true', [S]: 'false' }, true, false, 'mild', 30],
      ['mild, severe flag missing', { [M]: 'true' }, true, false, 'mild', 30],
    ].forEach(([name, flags, mild, sev, drug, total]) => it(`${form}: pregnancy blood pressure ${name}`, async () => {
      const r = await run(form, who, flags, { [`confirm_nifedipine_20mg_gest_${drug}`]: 'confirmation' });
      mildFields.forEach(n => expect(r.shown[n], n).to.equal(mild));
      sevFields.forEach(n => expect(r.shown[n], n).to.equal(sev));
      expect(r.shown.res_urgent_ref).to.equal(sev);
      expect(Number(r.values.total_nifedipine_20mg)).to.equal(total);
      if (!mild) expect(Number(r.values._data_nifedipine_20mg_gest_mild_distributed || 0)).to.equal(0);
    }));
    it(`${form}: no pregnancy blood pressure result shows neither page`, async () => {
      const r = await run(form, who, { [M]: 'false', [S]: 'false' });
      [...mildFields, ...sevFields].forEach(n => expect(r.shown[n], n).to.equal(false));
    });
  });
  it('salbutamol only with a wheeze', async () => {
    expect((await run(C, 'child_patient', { _child_weight: '9', _result_pneumonia: 'true' })).shown.confirm_salbutamol_syrup_pneu).to.equal(false);
    expect((await run(C, 'child_patient', { _child_weight: '9', _result_pneumonia: 'true', _wheezing: 'true' })).shown.confirm_salbutamol_syrup_pneu).to.equal(true);
  });
  [A, E].forEach(form => {
    const who = form === A ? 'adult_patient' : 'elderly_patient';
    it(`${form}: low sugar page, not an urgent referral`, async () => {
      const r = await run(form, who, { _result_hypoglycemia: 'true' });
      expect(r.shown).to.include({ grp_hypoglycemia: true, res_hypoglycemia: true, res_urgent_ref: false });
    });
    it(`${form}: bloody diarrhea is listed`, async () => expect((await run(form, who, { _result_bloody_diarrhea: 'true' })).shown.res_bloody_diarrhea).to.equal(true));
    [['positive', 'false', 'res_malaria_pos', false], ['positive', 'true', 'res_malaria_severe', true], ['negative', 'false', 'res_malaria_neg', false], ['unclear', 'false', 'res_malaria_unclear', false], ['false', 'false', 'res_malaria_not_tested', false]]
      .forEach(([t, d, note, urgent]) => it(`${form}: malaria test ${t}, danger ${d}: ${note}`, async () => {
        const r = await run(form, who, { _result_risk_malaria: 'true', _malaria_rapid_test_result: t, _malaria_danger_signs: d });
        expect(['res_malaria_pos', 'res_malaria_severe', 'res_malaria_neg', 'res_malaria_unclear', 'res_malaria_not_tested'].filter(n => r.shown[n])).to.deep.equal([note]);
        expect(r.shown.res_urgent_ref).to.equal(urgent);
      }));
  });

  const noCodes = (r, where) => Object.keys(r.text).filter(n => r.shown[n]).forEach(n => {
    expect(r.text[n], `${where} ${n}`).to.not.match(/\b[a-z]+_[a-z_]+\b|NO_LABEL|\bNaN\b|undefined/);
  });
  const fields = (form) => [...new Set(require('fs').readFileSync(require('path').join(__dirname, '../../forms/app', `${form}.xml`), 'utf8').match(/<_result_\w+/g))].map(s => s.slice(1));
  [[A, 'adult_female_patient'], [E, 'elderly_patient'], [C, 'child_patient'], [Y, 'youth_patient']].forEach(([form, who]) => {
    ['en', 'fr', 'ht'].forEach(lang => it(`${form} in ${lang}: every section on, no raw codes on screen`, async () => {
      const content = Object.fromEntries(fields(form).map(f => [f, 'true']));
      Object.assign(content, { _child_weight: '9', patient_weight: '30', _result_risk_malaria: 'true', _malaria_rapid_test_result: 'unclear', _has_emergency_symptoms: 'false' });
      const r = await run(form, who, content, {}, lang);
      expect(Object.values(r.shown).filter(Boolean).length).to.be.above(60);
      noCodes(r, form);
    }));
  });
});
