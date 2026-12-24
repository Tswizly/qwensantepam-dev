// KNOWN ISSUE: CHEs must not open clinical forms at all. Only nurses (and nurse
// supervisors, who share can_conduct_assessment_forms) may. Confirmed by the app
// owner on 2026-12-20. These tests FAIL until the fix in the README is applied.
const { expect } = require('chai');
const { setRoles, resetRoles } = require('../helpers/cht-global');
const { appForms } = require('../helpers/config');
const { triage, report, contactWith } = require('../helpers/fixtures');

const CLINICAL_FORM = /^(CHD|YAA|ADT|ELD)_|^TRI_|^GEN_Form004_EditPersonPrompt$/;
const freshTasks = () => {
  delete require.cache[require.resolve('../../tasks')];
  return require('../../tasks');
};
const clinicalTasksFor = (roles, c, r) => {
  setRoles(roles);
  try {
    return freshTasks()
      .filter(t => Array.isArray(t.appliesToType) && t.appliesToType.includes(r.form) && t.appliesIf(c, r))
      .map(t => t.actions[0].form)
      .filter(f => CLINICAL_FORM.test(f));
  } finally {
    resetRoles();
  }
};

describe('KNOWN ISSUE: clinical forms are nurse-only', () => {
  it('every clinical form requires can_conduct_assessment_forms', () => {
    const open = appForms()
      .filter(f => f.properties && CLINICAL_FORM.test(f.id))
      .filter(f => !f.properties.context || f.properties.context.permission !== 'can_conduct_assessment_forms')
      .map(f => f.id);
    expect(open).to.deep.equal([]);
  });

  it('a CHE gets no condition-form or summary tasks after triage', () => {
    const r = triage(30, ['route_fever', 'route_skin']);
    expect(clinicalTasksFor(['che'], contactWith([r]), r)).to.deep.equal([]);
  });

  it('a CHE gets no chronic-condition prompt after a summary', () => {
    const r = report('ADT_Form014_Summary', { _result_hypertension_grade_1: 'true' });
    expect(clinicalTasksFor(['che'], contactWith([r]), r)).to.deep.equal([]);
  });

  it('nurses and nurse supervisors still get them', () => {
    const r = triage(30, ['route_fever']);
    ['nurse', 'nurse_supervisor'].forEach(role => {
      expect(clinicalTasksFor([role], contactWith([r]), r), role).to.include('ADT_Form003_Fever');
    });
  });
});
