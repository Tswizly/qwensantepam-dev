// targets.js: assessment counts on the Targets tab.
require('../helpers/cht-global');
const { expect } = require('chai');
const targets = require('../../targets');
const { DAY, BASE_TIME, report, contactWith } = require('../helpers/fixtures');

const SUMMARY_FORMS = ['CHD_Form009_Summary', 'YAA_Form009_Summary', 'ADT_Form014_Summary', 'ELD_Form012_Summary'];
const byId = (id) => targets.find(t => t.id === id);

describe('targets.js', () => {
  it('has unique target ids', () => {
    const ids = targets.map(t => t.id);
    expect(new Set(ids).size).to.equal(ids.length);
  });

  it('total counts all four summary forms and each band counts only its own', () => {
    expect(byId('total_monthly_assessments').appliesToType).to.have.members(SUMMARY_FORMS);
    expect(byId('assessments_chd').appliesToType).to.deep.equal(['CHD_Form009_Summary']);
    expect(byId('assessments_yaa').appliesToType).to.deep.equal(['YAA_Form009_Summary']);
    expect(byId('assessments_adt').appliesToType).to.deep.equal(['ADT_Form014_Summary']);
    expect(byId('assessments_eld').appliesToType).to.deep.equal(['ELD_Form012_Summary']);
  });

  describe('idType (one count per patient per day)', () => {
    const idType = byId('total_monthly_assessments').idType;

    it('gives the same id for two summaries for one patient on one day', () => {
      const a = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: BASE_TIME });
      const b = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: BASE_TIME + 60 * 60 * 1000 });
      expect(idType(contactWith(), a)).to.equal(idType(contactWith(), b));
    });

    it('gives different ids on different days or for different patients', () => {
      const a = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: BASE_TIME });
      const nextDay = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: BASE_TIME + DAY });
      const other = report('ADT_Form014_Summary', { patient_id: 'p2' }, { reported_date: BASE_TIME });
      expect(idType(contactWith(), a)).to.not.equal(idType(contactWith(), nextDay));
      expect(idType(contactWith(), a)).to.not.equal(idType(contactWith(), other));
    });

    it('falls back to the contact id when the report has no patient_id', () => {
      const c = contactWith([], { _id: 'contact-x' });
      const r = report('ADT_Form014_Summary', { patient_id: undefined });
      expect(idType(c, r)).to.equal('contact-x~2026-06-01');
    });

    // GUESS: the day is cut at midnight UTC, which is 19:00 or 20:00 in Haiti.
    // A visit at 21:00 local time counts towards the next day. Confirm if that matters.
    it('[CONFIRM] splits days at midnight UTC, not Haiti local time', () => {
      const lateEvening = report('ADT_Form014_Summary', { patient_id: 'p1' }, { reported_date: Date.UTC(2026, 5, 2, 1, 0, 0) });
      expect(idType(contactWith(), lateEvening)).to.equal('p1~2026-06-02');
    });
  });

  describe('sex split', () => {
    it('female and male targets only count their own sex', () => {
      const female = report('ADT_Form014_Summary', { patient_sex: 'female' });
      const male = report('ADT_Form014_Summary', { patient_sex: 'male' });
      expect(byId('assessments_female').appliesIf(contactWith(), female)).to.equal(true);
      expect(byId('assessments_female').appliesIf(contactWith(), male)).to.equal(false);
      expect(byId('assessments_male').appliesIf(contactWith(), male)).to.equal(true);
      expect(byId('assessments_male').appliesIf(contactWith(), female)).to.equal(false);
    });
  });
});
