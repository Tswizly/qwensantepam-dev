// Summary layout asked for on 2026-12-23: referral first, red results before yellow, no blank last page.
const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const { APP_DIR } = require('../helpers/paths');

const SUMMARIES = ['ADT_Form014_Summary', 'ELD_Form012_Summary', 'CHD_Form009_Summary', 'YAA_Form009_Summary'];

describe('summary layout', () => {
  SUMMARIES.forEach(name => {
    const xml = fs.readFileSync(path.join(APP_DIR, 'forms/app', `${name}.xml`), 'utf8');
    const body = xml.slice(xml.indexOf('<h:body'));

    it(`${name}: red results come before yellow ones on the first page`, () => {
      const first = body.slice(body.indexOf('/data/summary_header"'));
      const page = first.slice(0, first.indexOf('appearance="field-list', 200) > 0 ? first.indexOf('appearance="field-list', 200) : undefined);
      const colours = [...page.matchAll(/appearance="h1 (red|yellow)"/g)].map(m => m[1]);
      expect(colours).to.include('red');
      expect(colours.lastIndexOf('red')).to.be.below(colours.indexOf('yellow'));
    });

    it(`${name}: prescription_summary shows nothing, so there is no blank last page`, () => {
      const controls = [...body.matchAll(/<(?:input|select1?|trigger)[^>]*ref="\/data\/prescription_summary\/[^"]*"/g)];
      expect(controls).to.deep.equal([]);
    });
  });

  ['en', 'fr', 'ht'].forEach(lang => {
    it(`has month names for visit dates in ${lang}`, () => {
      const text = fs.readFileSync(path.join(APP_DIR, 'translations', `messages-${lang}.properties`), 'utf8');
      for (let m = 1; m <= 12; m++) expect(text).to.match(new RegExp(`^contact_summary\\.month\\.${m} = \\S+`, 'm'));
    });
  });
});
