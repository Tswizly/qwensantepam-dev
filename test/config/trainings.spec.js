// In-app trainings: a title in the Reports tab, text in all three languages, and a picture for each card.
const { expect } = require('chai');
const fs = require('fs');
const path = require('path');
const { APP_DIR } = require('../helpers/paths');

const dir = path.join(APP_DIR, 'forms', 'training');
const settings = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'app_settings.json'), 'utf8'));
const trainings = fs.readdirSync(dir).filter(f => f.endsWith('.xml')).map(f => f.replace('.xml', ''));

describe('Trainings', () => {
  trainings.forEach(name => {
    const xml = fs.readFileSync(path.join(dir, `${name}.xml`), 'utf8');

    it(`${name} has a title for the Reports tab in every language`, () => {
      const form = settings.forms[`training:${name}`];
      expect(form, 'entry in app_settings/forms.json').to.be.an('object');
      expect(form.meta.code).to.equal(`training:${name}`);
      ['en', 'fr', 'ht'].forEach(locale => {
        const messages = fs.readFileSync(path.join(APP_DIR, 'translations', `messages-${locale}.properties`), 'utf8');
        expect(messages).to.match(new RegExp(`^${form.meta.translation_key} = .+`, 'm'));
      });
    });

    it(`${name} has text and an existing picture for every card in every language`, () => {
      const blocks = [...xml.matchAll(/<translation lang="(\w+)">([\s\S]*?)<\/translation>/g)];
      expect(blocks.map(b => b[1])).to.have.members(['en', 'fr', 'ht']);
      blocks.forEach(([, lang, block]) => {
        const texts = [...block.matchAll(/<text id="([^"]+)">([\s\S]*?)<\/text>/g)];
        expect(texts).to.not.be.empty;
        texts.forEach(([, id, text]) => expect(text, `${lang} ${id}`).to.match(/<value>\s*(?!-\s*<)[^<\s]/));
        [...block.matchAll(/jr:\/\/images\/([\w.]+)/g)].forEach(([, file]) =>
          expect(fs.existsSync(path.join(dir, `${name}-media`, 'images', file)), `${lang} ${file}`).to.equal(true));
      });
    });
  });
});

describe('Reports tab', () => {
  it('prescription_summary has a title, an icon and a name for every medicine', () => {
    const form = settings.forms.prescription_summary;
    const resources = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'resources.json'), 'utf8'));
    expect(resources).to.have.property(form.meta.icon);
    const fields = ['ADT_Form014', 'CHD_Form009', 'ELD_Form012', 'YAA_Form009'].flatMap(name => {
      const xml = fs.readFileSync(path.join(APP_DIR, 'forms', 'app', `${name}_Summary.xml`), 'utf8');
      const doc = xml.match(/<prescription_summary db-doc="true">[\s\S]*?<fields>([\s\S]*?)<\/fields>/)[1];
      return [...doc.matchAll(/<(\w+)[^>]*\/>/g)].map(m => m[1]);
    });
    expect(fields.length).to.be.above(90);
    ['en', 'fr', 'ht'].forEach(locale => {
      const messages = fs.readFileSync(path.join(APP_DIR, 'translations', `messages-${locale}.properties`), 'utf8');
      const keys = new Set(messages.split('\n').map(l => l.split(' = ')[0]));
      expect(keys.has(form.meta.translation_key)).to.equal(true);
      fields.forEach(f => expect(keys.has(`report.prescription_summary.${f}`), `${locale} ${f}`).to.equal(true));
    });
  });
});

describe('Stock form titles', () => {
  it('every stock form has a French title', () => {
    const formsDir = path.join(APP_DIR, 'forms', 'app');
    fs.readdirSync(formsDir).filter(f => /^stock_.*\.properties\.json$/.test(f)).forEach(f => {
      const { title } = JSON.parse(fs.readFileSync(path.join(formsDir, f), 'utf8'));
      const text = locale => title.find(t => t.locale === locale).content;
      expect(text('fr'), f).to.not.equal(text('en'));
    });
  });
});
