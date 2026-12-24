// Configuration problems found on 2026-12-20 and fixed since. These keep them from coming back.
require('../helpers/cht-global');
const fs = require('fs');
const { expect } = require('chai');
const tasks = require('../../tasks');
const targets = require('../../targets');
const { appForms, translations } = require('../helpers/config');
const { app } = require('../helpers/paths');

describe('configuration problems that were fixed', () => {
  it('no stray stock properties files without a form (stock_recieved, stock_return, stock_returned)', () => {
    const strays = appForms().filter(f => f.properties && !f.hasXml).map(f => f.id);
    expect(strays).to.deep.equal([]);
  });

  it('every task and target icon is defined in resources.json', () => {
    const resources = JSON.parse(fs.readFileSync(app('resources.json'), 'utf8'));
    const icons = [...new Set([...tasks.map(t => t.icon), ...targets.map(t => t.icon)].filter(Boolean))];
    expect(icons.filter(i => !(i in resources))).to.deep.equal([]);
  });

  ['fr', 'ht'].forEach(locale => {
    it(`every task title and target has a ${locale} translation`, () => {
      const t = translations(locale);
      const keys = [...new Set([...tasks.map(x => x.title), ...targets.map(x => x.translation_key)].filter(k => typeof k === 'string'))];
      expect(keys.filter(k => !t[k])).to.deep.equal([]);
    });
  });

  it('translation key typo "indicence" is fixed', () => {
    const f = appForms().find(x => x.id === 'GEN_Form003_Incidence_Report');
    expect(f.properties.title).to.not.include('indicence');
  });
});
