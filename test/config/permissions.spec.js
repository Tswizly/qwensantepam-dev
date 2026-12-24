// Roles and permissions in app_settings/base_settings.json.
// Lists marked [CONFIRM] are our reading of who should do what; adjust them to
// your policy, then any change to permissions must be a deliberate test change.
const { expect } = require('chai');
const { baseSettings, appForms } = require('../helpers/config');

const { roles, permissions } = baseSettings;
const OFFLINE_ROLES = ['nurse_supervisor', 'nurse', 'che'];
const holders = (perm) => (permissions[perm] || []).slice().sort();

describe('Permissions (base_settings.json)', () => {
  it('every role named in a permission is defined in roles', () => {
    Object.entries(permissions).forEach(([perm, list]) => {
      list.forEach(role => expect(roles, `${perm} -> ${role}`).to.have.property(role));
    });
  });

  it('field roles are offline users, admin roles are online', () => {
    OFFLINE_ROLES.forEach(role => expect(roles[role].offline, role).to.equal(true));
    ['program_officer', 'national_admin', 'data_entry', 'analytics', 'gateway', 'crfo'].forEach(role => {
      expect(roles[role].offline, role).to.not.equal(true);
    });
  });

  // [CONFIRM] Only nurses and nurse supervisors may run clinical assessments.
  it('only nurse and nurse_supervisor can conduct assessment forms', () => {
    expect(holders('can_conduct_assessment_forms')).to.deep.equal(['nurse', 'nurse_supervisor']);
  });

  it('only program_officer manages users', () => {
    ['can_create_users', 'can_update_users', 'can_delete_users', 'can_view_users'].forEach(p => {
      expect(holders(p), p).to.deep.equal(['program_officer']);
    });
  });

  it('only program_officer and crfo can configure the app or export everything', () => {
    expect(holders('can_configure')).to.deep.equal(['crfo', 'program_officer']);
    expect(holders('can_export_all')).to.deep.equal(['crfo', 'program_officer']);
  });

  // [CONFIRM] Community health workers (che) can record and view, but not delete,
  // run assessments, create places, export or aggregate.
  it('che cannot delete, export, create places, assess or aggregate', () => {
    ['can_delete_contacts', 'can_delete_reports', 'can_bulk_delete_reports', 'can_delete_messages',
      'can_create_places', 'can_update_places', 'can_export_contacts', 'can_export_messages',
      'can_conduct_assessment_forms', 'can_aggregate_targets', 'can_verify_reports'].forEach(p => {
      expect(holders(p), p).to.not.include('che');
    });
  });

  it('supervisors and program officers can see aggregate targets, nurses cannot', () => {
    expect(holders('can_aggregate_targets')).to.deep.equal(['nurse_supervisor', 'program_officer']);
  });

  it('every offline role can see tasks and contacts', () => {
    ['can_view_tasks', 'can_view_tasks_tab', 'can_view_contacts', 'can_view_contacts_tab', 'can_get_task_notifications'].forEach(p => {
      OFFLINE_ROLES.forEach(role => expect(holders(p), `${p} -> ${role}`).to.include(role));
    });
  });

  it('every permission a form asks for exists', () => {
    appForms().filter(f => f.properties && f.properties.context && f.properties.context.permission).forEach(f => {
      expect(permissions, f.id).to.have.property(f.properties.context.permission);
    });
  });

  it('both triage forms require can_conduct_assessment_forms', () => {
    const triage = appForms().filter(f => /^TRI_/.test(f.id));
    expect(triage).to.have.lengthOf(2);
    triage.forEach(f => expect(f.properties.context.permission, f.id).to.equal('can_conduct_assessment_forms'));
  });
});
