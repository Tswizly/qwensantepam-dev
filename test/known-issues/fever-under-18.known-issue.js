// KNOWN ISSUE: fever in patients under 18 has no follow-up.
// Child triage sets route_fever when temperature > 38, but no task follows unless
// another route (for example respiratory) is also chosen, and the child/youth
// summaries do not wait for any fever assessment. Haiti's guidelines call for a
// parasitological test (RDT) for every suspected malaria case, and in infants under
// 2 months a fever is a sign of possible serious bacterial infection.
// These tests FAIL until a fever follow-up exists for under-18s.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { triage, contactWith } = require('../helpers/fixtures');

const followUpsFor = (r) => tasks
  .filter(t => Array.isArray(t.appliesToType) && t.appliesToType.includes(r.form) && !/^triage_final_summary_/.test(t.name))
  .filter(t => t.appliesIf(contactWith([r]), r))
  .map(t => t.actions[0].form);

const summaryWaits = (r) => tasks
  .filter(t => /^triage_final_summary_/.test(t.name))
  .every(t => !t.appliesIf(contactWith([r]), r));

describe('KNOWN ISSUE: fever follow-up for under-18s', () => {
  [0, 3, 5, 6, 12, 17].forEach(age => {
    it(`age ${age}: a fever found at triage creates a follow-up task`, () => {
      expect(followUpsFor(triage(age, ['route_fever']))).to.not.be.empty;
    });
  });

  it('a febrile child summary waits for the fever follow-up', () => {
    expect(summaryWaits(triage(3, ['route_fever']))).to.equal(true);
  });
});
