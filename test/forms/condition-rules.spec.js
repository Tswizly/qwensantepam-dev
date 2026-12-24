// Clinical rules fixed on 2026-12-23 (report items C1-C19), checked in the compiled condition forms.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const drive = require('../helpers/drive');

const harness = createHarness();
const person = (id, dob, sex = 'female') => ({ _id: id, type: 'person', name: 'Test Baby', date_of_birth: dob, sex, parent: { _id: 'zone', parent: { _id: 'area', parent: { _id: 'facility' } } } });
const F = 'ADT_Form003_Fever', DG = 'ADT_Form002_DigestiveConditions', PR = 'ADT_Form005_Pregnancy', RS = 'ADT_Form006_RespiratoryConditions', CR = 'CHD_Form002_RespiratoryInfections';
const run = (form, subject, answers, content) => drive(harness, form, { subject, answers, content });

describe('Clinical rules in the condition forms', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01T09:00:00');
    harness.pushMockedDoc(person('newborn', '2026-05-12'));
  });

  const sugar = { diabetes_symptoms: 'tiredness', hereditary_diabetes: 'no', time_of_last_meal: 'yes' };
  [[53, 'true'], [54, 'false'], [100, 'false']].forEach(([v, exp]) => it(`C5 blood sugar ${v}: critically low = ${exp}`, async () => {
    const r = await run('ADT_Form001_Diabetes', 'adult_patient', { ...sugar, blood_glucose: v });
    expect(r.values._result_hypoglycemia).to.equal(exp);
    expect(r.shown.null_results_group).to.equal(exp === 'false');
  }));

  const baby = { infant_convulsions: 'no', infant_feeding: 'normal', infant_movement: 'normal', infant_infection_signs: 'none', child_coughing: 'no' };
  [[37.2, 'false'], [37.9, 'false'], [38, 'true'], [35.2, 'true'], [36, 'false']].forEach(([t, exp]) => it(`C1 newborn ${t} C: serious infection = ${exp}`, async () => {
    const r = await run(CR, 'newborn', { ...baby, fever_presence: 'yes', child_temperature: t });
    expect(r.values._result_psbi).to.equal(exp);
  }));

  const resp = { adult_coughing: 'no', breathing_rate: 16, fever: 'no', wheezing: 'no', respiratory_distress: 'no', weight_loss: 'no', night_sweats: 'no', recurring_condition: 'no', tb_exposure: 'no' };
  it('C2 no symptoms is not flu', async () => expect((await run(RS, 'adult_patient', resp)).values._result_flu_like_syndrome).to.equal('false'));
  it('C2 cough alone is flu-like', async () => expect((await run(RS, 'adult_patient', { ...resp, adult_coughing: 'yes' })).values._result_flu_like_syndrome).to.equal('true'));

  const fup = { form_purpose: 'perform_followup', followup_prenatal_clinic: 'yes', bp_systolic: 120, bp_diastolic: 80 };
  [
    ['typed 24 weeks', { confirm_pregnancy_duration_approximation: 24 }, '24', 'greater20'],
    ['typed 20 weeks', { confirm_pregnancy_duration_approximation: 20 }, '20', 'greater20'],
    ['typed 10 weeks', { confirm_pregnancy_duration_approximation: 10 }, '10', 'less20'],
    ['last period 2025-12-15', { confirm_pregnancy_duration_menstruation: '2025-12-15' }, '24', 'greater20'],
    ['last period 2026-03-20', { confirm_pregnancy_duration_menstruation: '2026-03-20' }, '10', 'less20'],
  ].forEach(([name, dur, weeks, which]) => it(`C3 follow-up, ${name}, bleeding = threatened miscarriage ${which}`, async () => {
    const r = await run(PR, 'adult_female_patient', { ...fup, ...dur, concerning_pregnancy_symptoms: 'bleeding' });
    expect(r.values.pregnancy_weeks).to.equal(weeks);
    expect(r.values._confirm_pregnancy_duration_approximation).to.equal(weeks);
    expect(r.values[`_result_threatened_miscarriage_${which}`]).to.equal('true');
    expect(r.values[`_result_threatened_miscarriage_${which === 'less20' ? 'greater20' : 'less20'}`]).to.equal('false');
    expect(r.shown.results_group).to.equal(true);
    expect(r.shown.null_results_group).to.equal(false);
  }));
  it('C3 typed 24 weeks are kept when the form is filled page by page and submitted', async () => {
    harness.subject = 'adult_female_patient';
    const r = await harness.fillForm(PR, ['perform_followup'], ['', '24', 'yes'], ['120', '80', '37', 'bleeding']);
    expect(r.errors).to.deep.equal([]);
    expect(r.report.fields.perform_followup_group.confirm_pregnancy_duration_approximation).to.equal('24');
    expect(r.report.fields.data._pregnancy_weeks).to.equal('24');
    expect(r.report.fields.data._result_threatened_miscarriage_greater20).to.equal('true');
  });
  it('C3 follow-up with typed 24 weeks and no symptoms = no result', async () => {
    const r = await run(PR, 'adult_female_patient', { ...fup, confirm_pregnancy_duration_approximation: 24 });
    expect(r.shown.null_results_group).to.equal(true);
  });

  const reg = { form_purpose: 'register_pregnancy', pregnancy_test_viability: 'no', reg_followup_prenatal_clinic: 'yes' };
  it('C3 bleeding at registration, 10 weeks: threatened miscarriage under 20', async () => {
    const r = await run(PR, 'adult_female_patient', { ...reg, register_last_menstruation: '2026-03-20', bp_systolic: 120, bp_diastolic: 80, concerning_pregnancy_symptoms: 'bleeding' });
    expect(r.values).to.include({ _result_threatened_miscarriage_less20: 'true', _result_threatened_miscarriage_greater20: 'false' });
    expect(r.shown.null_results_group).to.equal(false);
  });
  it('C4 diastolic alone counts from exactly 20 weeks', async () => {
    const r = await run(PR, 'adult_female_patient', { ...reg, register_last_menstruation: '2026-01-12', bp_systolic: 120, bp_diastolic: 95 });
    expect(r.values.pregnancy_weeks).to.equal('20');
    expect(r.values._result_gestational_hypertension_no_serious).to.equal('true');
  });
  it('C17 a healthy registration shows a No Results page', async () => {
    const r = await run(PR, 'adult_female_patient', { ...reg, register_last_menstruation: '2026-03-20', bp_systolic: 120, bp_diastolic: 80 });
    expect(r.shown.null_results_group).to.equal(true);
  });

  const stool = { stool_consistency: 'watery', stool_color: 'yellowish', suspect_blood: 'no', mucus_in_stool: 'no', stool_frequency: 'very_frequent', stool_symptom_duration: 3, nausea: 'no', tenesmus: 'no', vomiting: 'no', epigastric_pain: 'no' };
  it('C6 watery with blood for 3 days: bloody diarrhea', async () => {
    const r = await run(DG, 'adult_patient', { ...stool, suspect_blood: 'yes' });
    expect(r.values).to.include({ _result_bloody_diarrhea: 'true', _result_acute_diarrhea: 'false' });
    expect(r.shown.results_group).to.equal(true);
  });
  it('watery without blood stays acute diarrhea', async () => expect((await run(DG, 'adult_patient', stool)).values).to.include({ _result_bloody_diarrhea: 'false', _result_acute_diarrhea: 'true' }));
  it('C9 vomiting alone is not appendicitis, a painful belly is', async () => {
    expect((await run(DG, 'adult_patient', { ...stool, vomiting: 'yes', time_of_last_stool: '2026-06-01T06:00' })).values._result_appendicitis_cholecystitis).to.equal('false');
    expect((await run(DG, 'adult_patient', { ...stool, abdomin_descriptors: 'painful_to_touch' })).values._result_appendicitis_cholecystitis).to.equal('true');
  });

  const fev = { fever_presence: 'yes', temperature: 38.5, fever_recurrance: 'no', malaria_symptoms: 'chills' };
  [[{ rapid_test: 'yes', rapid_test_result: 'positive' }, 'res_malaria_positive'], [{ rapid_test: 'yes', rapid_test_result: 'positive', malaria_danger_signs: 'convulsions' }, 'res_malaria_severe'],
    [{ rapid_test: 'yes', rapid_test_result: 'negative' }, 'res_malaria_negative'], [{ rapid_test: 'yes', rapid_test_result: 'unclear' }, 'res_malaria_unclear'], [{ rapid_test: 'no' }, 'res_malaria_not_tested']]
    .forEach(([a, note]) => it(`C8 only ${note} is shown`, async () => {
      const r = await run(F, 'adult_patient', { ...fev, ...a });
      const all = ['res_malaria_positive', 'res_malaria_severe', 'res_malaria_negative', 'res_malaria_unclear', 'res_malaria_not_tested'].filter(n => r.shown[n]);
      expect(all).to.deep.equal([note]);
      expect(r.values._malaria_danger_signs).to.equal(note === 'res_malaria_severe' ? 'true' : 'false');
    }));

  [['CHD_Form003_SkinConditions', 'child_patient', ['rash', 'web_space_wrists', 'face_spared']], ['YAA_Form003_SkinConditions', 'youth_patient', ['rash_torso', 'rash_web', 'face_spared']], ['ADT_Form007_SkinConditions', 'adult_patient', ['rash', 'web_space_and_wrists', 'face_spared']]]
    .forEach(([form, who, signs]) => it(`C19 ${form}: any one sign is scabies`, async () => {
      for (const s of signs) expect((await run(form, who, { skin_symptoms: s })).values._result_scabies, s).to.equal('true');
    }));

  ['CHD_Form003_SkinConditions/child_patient', 'YAA_Form003_SkinConditions/youth_patient', 'ADT_Form007_SkinConditions/adult_patient'].forEach(k => it(`C19 ${k}: itching alone is ringworm at every age`, async () => {
    const [form, who] = k.split('/');
    expect((await run(form, who, { skin_symptoms: 'itching' })).values.calc_ring_worm).to.equal('true');
  }));

  it('C16 impossible vitals are refused', async () => {
    const r = await run('TRI_Form001_Triage', 'adult_patient', { intake_mode: 'triage', has_emergency_symptoms: 'no', bp_systolic: 500, bp_diastolic: 30, temperature: 98.6, pulse_ox: 110 });
    expect(r.invalid).to.include.members(['bp_systolic', 'bp_diastolic', 'temperature', 'pulse_ox']);
    const ok = await run('TRI_Form001_Triage', 'adult_patient', { intake_mode: 'triage', has_emergency_symptoms: 'no', bp_systolic: 300, bp_diastolic: 40, temperature: 37.5, pulse_ox: 98 });
    expect(ok.invalid).to.deep.equal([]);
  });
  it('W11 child fever: the note stays, the Fever Form line is gone', async () => {
    const r = await run('TRI_Form002_Child_Triage', 'child_patient', { intake_mode: 'triage', has_emergency_symptoms: 'no', weight: 12, height: 80, temperature: 39 });
    expect(r.shown).to.include({ note_fever_exception: true }); expect(r.shown).to.not.have.property('note_fever');
  });
  it('triage blood pressure is shown and a big difference is flagged', async () => {
    const c = { _triage_bp_systolic: '150', _triage_bp_diastolic: '95' };
    const r = await run('ADT_Form004_Hypertension', 'adult_patient', { form_purpose: 'register_hypertension', bp_systolic: 120, bp_diastolic: 80 }, c);
    expect(r.text.triage_bp_note).to.contain('150/95'); expect(r.shown.triage_bp_differs).to.equal(true);
  });
  it('T2 place of death shows in French and Creole', async () => {
    for (const [l, w] of [['fr', 'Domicile'], ['ht', 'Lakay']]) {
      await drive(harness, 'GEN_Form005_DeathReport', { subject: 'adult_patient', language: l });
      expect(await harness.page.evaluate(() => [...document.querySelectorAll('.option-label.active')].map(e => e.textContent).join('|'))).to.contain(w);
    }
  });
});
