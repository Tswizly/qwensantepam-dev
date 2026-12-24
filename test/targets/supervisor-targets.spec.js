// Supervisor targets (targets.js): what the supervisor's aggregate page counts.
require('../helpers/cht-global');
const { expect } = require('chai');
const targets = require('../../targets');
const extras = require('../../supervisor-extras');
const { BASE_TIME, report, triage, contactWith } = require('../helpers/fixtures');

const targetById = (id) => targets.find(t => t.id === id);

describe('supervisor targets', () => {
  it('billing, open-visit, rate and disease targets are on the supervisor aggregate page', () => {
    const aggregated = targets.filter(t => t.aggregate).map(t => t.id);
    expect(aggregated).to.include.members([
      'total_monthly_assessments', 'open_visits', 'positive_condition_rate', 'urgent_referral_rate',
      'condition_malaria', 'condition_hypertension', 'condition_cholera',
    ]);
  });

  it('every target icon exists in resources.json', () => {
    const resources = require('../../resources.json');
    targets.forEach(t => expect(resources, t.id).to.have.property(t.icon));
  });

  it('every field a disease target reads is saved by at least one summary form', () => {
    const fs = require('fs');
    const path = require('path');
    const xml = extras.SUMMARY_FORMS.map(f => fs.readFileSync(path.join(__dirname, '../../forms/app', `${f}.xml`), 'utf8')).join('');
    Object.values(extras.CONDITIONS).flatMap(c => c.fields || []).forEach(field => expect(xml).to.contain(`<${field}`));
  });

  it('billing id uses the local calendar day', () => {
    const r = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: new Date(2026, 5, 2, 21, 30).getTime() });
    expect(extras.getDailyPersonId(contactWith(), r)).to.equal('p1~2026-06-02');
  });

  it('open_visits counts a triage with no summary, and stops once the summary is filed', () => {
    const t = triage(30, ['route_fever']);
    const target = targetById('open_visits');
    expect(target.appliesIf(contactWith([t]), t)).to.equal(true);
    const summary = report('ADT_Form014_Summary', {}, { reported_date: BASE_TIME + 60000 });
    expect(target.appliesIf(contactWith([t, summary]), t)).to.equal(false);
  });

  it('disease targets read the right summary fields across age bands', () => {
    const cases = [
      ['condition_malaria', { _malaria_rapid_test_result: 'positive' }, true],
      ['condition_malaria', { _malaria_rapid_test_result: 'negative' }, false],
      ['condition_pneumonia', { _result_pneumonia_yellow: 'true' }, true],
      ['condition_pneumonia', { _result_psbi: 'true' }, true],
      ['condition_diarrhea', { _result_some_dehydration: 'true' }, true],
      ['condition_diarrhea', { _result_bloody_diarrhea: 'true' }, true],
      ['condition_cholera', { _result_cholera: 'true' }, true],
      ['condition_hypertension', { _result_hypertension_grade_1: 'false' }, false],
    ];
    cases.forEach(([id, fields, expected]) => {
      expect(targetById(id).appliesIf(contactWith(), report('ADT_Form014_Summary', fields)), `${id} ${JSON.stringify(fields)}`).to.equal(expected);
    });
  });

  it('urgent referral rate passes on urgent referral or emergency signs', () => {
    const t = targetById('urgent_referral_rate');
    expect(t.passesIf(contactWith(), report('CHD_Form009_Summary', { _result_urgent_referral: 'true' }))).to.equal(true);
    expect(t.passesIf(contactWith(), report('CHD_Form009_Summary', { _has_emergency_symptoms: 'true' }))).to.equal(true);
    expect(t.passesIf(contactWith(), report('CHD_Form009_Summary', { _result_urgent_referral: 'false' }))).to.equal(false);
  });
});
