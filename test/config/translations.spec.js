// Every label the app shows from tasks/targets has an English translation,
// and the three locale files stay well formed.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const targets = require('../../targets');
const { translations, LOCALES } = require('../helpers/config');

const taskTitles = [...new Set(tasks.map(t => t.title).filter(t => typeof t === 'string'))];
const targetKeys = [...new Set(targets.map(t => t.translation_key))];

describe('Translations', () => {
  const en = translations('en');

  it('every task title has an English translation', () => {
    taskTitles.forEach(key => {
      expect(en, key).to.have.property(key);
      expect(en[key], key).to.not.equal('');
    });
  });

  it('every target has an English translation', () => {
    targetKeys.forEach(key => {
      expect(en, key).to.have.property(key);
      expect(en[key], key).to.not.equal('');
    });
  });

  LOCALES.forEach(locale => {
    it(`messages-${locale}.properties parses and is not empty`, () => {
      expect(Object.keys(translations(locale)).length).to.be.greaterThan(100);
    });
  });
});
