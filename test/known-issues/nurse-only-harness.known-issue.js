// KNOWN ISSUE (harness): same rule as nurse-only.known-issue.js, through the compiled tasks.
// Needs `npm run compile-app-settings` after the fix.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');

const harness = createHarness();

describe('KNOWN ISSUE: CHE sees no clinical tasks (compiled app)', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01T09:00:00');
    harness.subject = 'adult_patient';
  });

  it('after a nurse triages a fever, the CHE in the same zone has no tasks for the patient', async () => {
    await harness.fillForm('TRI_Form001_Triage', ['triage'], ['no'], [120, 80, 37, 98, 16, 70, 70, 170, 'adt_fever'], []);
    expect(await harness.getTasks({ userRoles: ['nurse'] }), 'nurse').to.have.lengthOf(1);
    expect(await harness.getTasks({ user: 'che_user', userRoles: ['che'] }), 'che').to.deep.equal([]);
  });
});
