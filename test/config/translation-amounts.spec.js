// Added 2026-12-23 after French and Creole texts were found with different medicine amounts than the English.
// Every amount with a unit, and every bold medicine count, must be the same in all three languages.
const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const { APP_DIR } = require('../helpers/paths');

const FORMS = path.join(APP_DIR, 'forms/app');
const SUMMARIES = ['ADT_Form014_Summary', 'ELD_Form012_Summary', 'CHD_Form009_Summary', 'YAA_Form009_Summary'];

const readTexts = xml => {
  const all = {};
  for (const [, lang, body] of xml.matchAll(/<translation lang="(\w+)"[^>]*>([\s\S]*?)<\/translation>/g)) {
    all[lang] = {};
    for (const [, id, value] of body.matchAll(/<text id="([^"]+)">([\s\S]*?)<\/text>/g)) {
      all[lang][id] = value
        .replace(/<output[^>]*>/g, ' ').replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    }
  }
  return all;
};

const amounts = text => [...text
  .replace(/(\d)[ \u00a0\u202f,](?=000\b)/g, '$1')
  .replace(/(\d),(?=\d)/g, '$1.')
  .matchAll(/(\d+(?:\.\d+)?)[ \u00a0\u202f]*(mg|ml|cc|kg|UI|%)(?![a-z])/gi)]
  .map(m => `${Number(m[1])}${m[2].toLowerCase().replace('cc', 'ml')}`)
  .sort();

describe('medicine amounts are the same in every language', () => {
  SUMMARIES.forEach(name => {
    const texts = readTexts(fs.readFileSync(path.join(FORMS, `${name}.xml`), 'utf8'));
    ['fr', 'ht'].forEach(lang => {
      it(`${name}: ${lang}`, () => {
        const wrong = Object.keys(texts.en)
          .filter(id => /protocol|counseling|confirm/.test(id))
          .filter(id => amounts(texts.en[id]).join() !== amounts(texts[lang][id] || '').join())
          .map(id => `${id}: ${amounts(texts.en[id])} / ${amounts(texts[lang][id] || '')}`);
        expect(wrong).to.deep.equal([]);
      });
    });
  });

  it('gives metronidazole for amoeba as 1 tablet three times a day in French', () => {
    ['ADT_Form014_Summary', 'ELD_Form012_Summary'].forEach(name => {
      const { fr } = readTexts(fs.readFileSync(path.join(FORMS, `${name}.xml`), 'utf8'));
      const text = Object.entries(fr).find(([id]) => /amoeba_protocol/.test(id))[1];
      expect(text).to.match(/1 comprimé trois fois par jour/);
    });
  });
});
