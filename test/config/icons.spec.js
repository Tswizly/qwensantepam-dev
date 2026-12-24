// Every icon named by a form, task, target or place type must exist in resources.json, with its file.
const { expect } = require('chai');
const fs = require('fs');
const path = require('path');
const { APP_DIR } = require('../helpers/paths');

const read = file => fs.readFileSync(path.join(APP_DIR, file), 'utf8');
const resources = JSON.parse(read('resources.json'));

describe('Icons', () => {
  it('every entry in resources.json has its file', () => {
    const missing = Object.values(resources).filter(f => !fs.existsSync(path.join(APP_DIR, 'resources', f)));
    expect(missing).to.deep.equal([]);
  });

  it('every form icon is a real icon in resources.json', () => {
    const dir = path.join(APP_DIR, 'forms', 'app');
    const bad = fs.readdirSync(dir).filter(f => f.endsWith('.properties.json')).filter(f => {
      const { icon } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      return !resources[icon] || icon === 'no_image_selected';
    });
    expect(bad).to.deep.equal([]);
  });

  ['tasks.js', 'supervisor-tasks.js', 'targets.js', 'app_settings/base_settings.json'].forEach(file => {
    it(`every icon in ${file} is in resources.json`, () => {
      const names = [...read(file).matchAll(/\bicon"?:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
      expect(names).to.not.be.empty;
      expect(names.filter(n => !resources[n])).to.deep.equal([]);
    });
  });
});
