// Helper functions shared by tasks.js.
const { expect } = require('chai');
const extras = require('../../nools-extras');
const { DAY, BASE_TIME, report, triage, contactWith } = require('../helpers/fixtures');

describe('nools-extras.js', () => {
  describe('getField', () => {
    it('reads nested fields and returns undefined for missing paths', () => {
      const r = report('X', { a: { b: 'c' } });
      expect(extras.getField(r, 'a.b')).to.equal('c');
      expect(extras.getField(r, 'a.z.q')).to.equal(undefined);
    });
  });

  describe('isAlive', () => {
    it('is false once date_of_death is set', () => {
      expect(extras.isAlive(contactWith([]))).to.be.ok;
      expect(extras.isAlive(contactWith([], { date_of_death: BASE_TIME }))).to.not.be.ok;
    });
  });

  describe('getEncounterFieldValue', () => {
    const { getEncounterFieldValue } = extras;

    it('finds a field with or without the leading underscore', () => {
      expect(getEncounterFieldValue([report('X', { _result_x: 'true' })], 'result_x')).to.equal('true');
      expect(getEncounterFieldValue([report('X', { result_x: 'true' })], '_result_x')).to.equal('true');
    });

    it('finds fields saved inside the data group', () => {
      expect(getEncounterFieldValue([report('X', { data: { _rapid_test_result: 'positive' } })], '_rapid_test_result')).to.equal('positive');
    });

    it('skips empty strings and falls back to the default', () => {
      expect(getEncounterFieldValue([report('X', { _x: '' })], '_x')).to.equal('false');
      expect(getEncounterFieldValue([report('X', {})], '_x', 'none')).to.equal('none');
      expect(getEncounterFieldValue([], '_x')).to.equal('false');
    });

    it('returns the first report that has the field', () => {
      const reports = [report('A', { _x: 'first' }), report('B', { _x: 'second' })];
      expect(getEncounterFieldValue(reports, '_x')).to.equal('first');
    });

    // GUESS: when two condition forms in one visit save the same field (for example
    // _referral_needed), the first report in contact.reports wins, whatever its date.
    // That order is not guaranteed by CHT. Confirm whether "latest wins" was intended.
    it('[CONFIRM] does not sort by date (first in list wins)', () => {
      const later = report('A', { _x: 'later' }, { reported_date: BASE_TIME + DAY });
      const earlier = report('B', { _x: 'earlier' }, { reported_date: BASE_TIME });
      expect(getEncounterFieldValue([later, earlier], '_x')).to.equal('later');
    });
  });

  describe('isLatestTriageEncounter', () => {
    it('is true only for the newest triage of either type', () => {
      const adult = triage(30, [], {}, { reported_date: BASE_TIME });
      const child = triage(10, [], {}, { reported_date: BASE_TIME + DAY });
      const c = contactWith([adult, child]);
      expect(extras.isLatestTriageEncounter(c, adult)).to.equal(false);
      expect(extras.isLatestTriageEncounter(c, child)).to.equal(true);
    });
  });

  describe('isFormSubmittedInEncounter', () => {
    it('counts forms between this triage and the next one', () => {
      const t1 = triage(30, [], {}, { reported_date: BASE_TIME });
      const inside = report('ADT_Form003_Fever', {}, { reported_date: BASE_TIME + 1000 });
      const after = report('ADT_Form001_Diabetes', {}, { reported_date: BASE_TIME + 2 * DAY });
      const c = contactWith([t1, inside, after]);
      expect(extras.isFormSubmittedInEncounter(c, t1, BASE_TIME + DAY, ['ADT_Form003_Fever'])).to.equal(true);
      expect(extras.isFormSubmittedInEncounter(c, t1, BASE_TIME + DAY, ['ADT_Form001_Diabetes'])).to.equal(false);
      expect(extras.isFormSubmittedInEncounter(c, t1, null, ['ADT_Form001_Diabetes'])).to.equal(true);
    });
  });

  describe('hasConditionOnContact', () => {
    const { hasConditionOnContact } = extras;
    it('accepts the yes/true/1 flag forms', () => {
      ['yes', 'true', true, '1', 1].forEach(v => {
        expect(hasConditionOnContact(contactWith([], { chronic_hypertension: v }), 'chronic_hypertension', 'hypertension'), String(v)).to.equal(true);
      });
    });
    it('falls back to the chronic_conditions list', () => {
      expect(hasConditionOnContact(contactWith([], { chronic_conditions: 'diabetes asthma' }), 'chronic_asthma', 'asthma')).to.equal(true);
      expect(hasConditionOnContact(contactWith([], { chronic_conditions: 'diabetes' }), 'chronic_asthma', 'asthma')).to.equal(false);
      expect(hasConditionOnContact(undefined, 'chronic_asthma', 'asthma')).to.equal(false);
    });
  });
});
