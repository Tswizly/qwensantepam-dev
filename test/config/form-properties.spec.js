// forms/app/*.properties.json: every form is complete and its context rules
// match the age bands used by triage and tasks.
const { expect } = require('chai');
const { appForms, translations } = require('../helpers/config');


const AGE_NOW = new Date('2026-06-01T12:00:00Z');
const dobForAge = (age) => {
  const d = new Date(AGE_NOW);
  d.setUTCFullYear(d.getUTCFullYear() - age);
  d.setUTCMonth(d.getUTCMonth() - 1); // a month past the birthday
  return d.toISOString().slice(0, 10);
};
const ageInYears = (contact) => {
  const dob = new Date(contact.date_of_birth);
  let age = AGE_NOW.getUTCFullYear() - dob.getUTCFullYear();
  const m = AGE_NOW.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && AGE_NOW.getUTCDate() < dob.getUTCDate())) age--;
  return age;
};
// Evaluates a context expression the way CHT does for a person of this age.
// eslint-disable-next-line no-new-func
const evaluate = (expr, age) => new Function('contact', 'ageInYears', 'summary', 'user', `return (${expr});`)(
  { type: 'person', date_of_birth: dobForAge(age) }, ageInYears, { alive: true }, {});

const BANDS = {
  CHD: [0, 5],
  YAA: [6, 17],
  ELD: [65, 120],
};

describe('Form properties (forms/app)', () => {
  const forms = appForms();

  it('every compiled form has a properties file', () => {
    forms.filter(f => f.hasXml).forEach(f => expect(f.properties, f.id).to.exist);
  });

  it('every properties file has a compiled form', () => {
    forms.filter(f => f.properties).forEach(f => {
      expect(f.hasXml, `${f.id}.xml`).to.equal(true);
    });
  });

  it('every form has an xlsx source next to the xml', () => {
    forms.filter(f => f.hasXml).forEach(f => expect(f.hasXlsx, `${f.id}.xlsx`).to.equal(true));
  });

  it('every translated form title exists in English', () => {
    const en = translations('en');
    forms.filter(f => f.properties && typeof f.properties.title === 'string').forEach(f => {
      expect(en, f.id).to.have.property(f.properties.title);
    });
  });

  it('condition and summary forms open only from tasks (person: false)', () => {
    forms.filter(f => /^(CHD|YAA|ADT|ELD)_/.test(f.id) && f.properties).forEach(f => {
      expect(f.properties.context.person, f.id).to.equal(false);
      expect(f.properties.context.place, f.id).to.equal(false);
    });
  });

  describe('age bands in context expressions', () => {
    Object.entries(BANDS).forEach(([prefix, [min, max]]) => {
      forms.filter(f => f.id.startsWith(`${prefix}_`) && f.properties).forEach(f => {
        it(`${f.id} allows ages ${min}-${max} only`, () => {
          [min, max].forEach(age => expect(evaluate(f.properties.context.expression, age), `age ${age}`).to.equal(true));
          if (min > 0) expect(evaluate(f.properties.context.expression, min - 1), `age ${min - 1}`).to.equal(false);
          expect(evaluate(f.properties.context.expression, max + 1), `age ${max + 1}`).to.equal(prefix === 'ELD');
        });
      });
    });

    forms.filter(f => /^ADT_/.test(f.id) && f.properties && f.id !== 'ADT_Form005_Pregnancy').forEach(f => {
      it(`${f.id} allows adults from 18 and not 17`, () => {
        expect(evaluate(f.properties.context.expression, 18)).to.equal(true);
        expect(evaluate(f.properties.context.expression, 17)).to.equal(false);
      });
    });

    it('adult triage is 18+ and child triage is 0-17, with no gap or overlap', () => {
      const adult = forms.find(f => f.id === 'TRI_Form001_Triage').properties.context.expression;
      const child = forms.find(f => f.id === 'TRI_Form002_Child_Triage').properties.context.expression;
      for (let age = 0; age <= 100; age++) {
        expect(evaluate(adult, age) !== evaluate(child, age), `age ${age}`).to.equal(true);
        expect(evaluate(adult, age), `age ${age}`).to.equal(age >= 18);
      }
    });

    it('death report shows for living people and undo for deceased', () => {
      const death = forms.find(f => f.id === 'GEN_Form005_DeathReport').properties.context.expression;
      const undo = forms.find(f => f.id === 'GEN_Form006_UndoDeathReport').properties.context.expression;
      expect(death).to.equal('summary.alive');
      expect(undo).to.equal('!summary.alive');
    });
  });
});
