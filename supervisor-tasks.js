// Tasks shown only to supervisors: users with the custom permission can_receive_supervisor_alerts
// (set in app_settings/base_settings.json). Nurses sync the same reports, so the permission check
// keeps these tasks off their devices. Filling SUP_Form001_Followup for the report clears the task.

const SUPERVISOR_FOLLOWUP_FORM = 'SUP_Form001_Followup';

const isSupervisorDevice = () =>
  typeof cht !== 'undefined' && !!cht.v1 && cht.v1.hasPermissions('can_receive_supervisor_alerts');

const supervisorFollowedUp = (c, sourceReport) => (c.reports || []).some(report =>
  report.form === SUPERVISOR_FOLLOWUP_FORM &&
  report.fields &&
  report.fields.followup_source_report_id === sourceReport._id
);

const pad = n => (n < 10 ? `0${n}` : `${n}`);
const localDate = timestamp => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const getIncident = r => (r.fields && r.fields.incidence_report) || {};

module.exports = [
  {
    name: 'supervisor_incident_report',
    title: 'task.supervisor.incident.title',
    icon: 'icon-healthcare-warning@2x',
    appliesTo: 'reports',
    appliesToType: ['GEN_Form003_Incidence_Report'],
    appliesIf: () => isSupervisorDevice(),
    priority: (c, r) => ['high', 'critical'].includes(getIncident(r).incident_severity)
      ? { level: 'high', label: 'task.supervisor.priority.severe_incident' }
      : undefined,
    actions: [{
      type: 'report',
      form: SUPERVISOR_FOLLOWUP_FORM,
      label: 'task.supervisor.action',
      modifyContent: function(content, c, r) {
        const incident = getIncident(r);
        content.alert_type = 'incident';
        content.source_report_id = r._id;
        content.source_form = r.form;
        content.source_date = localDate(r.reported_date);
        content.alert_details = [
          incident.incident_category_label || incident.incident_category,
          incident.incident_severity_label || incident.incident_severity
        ].filter(Boolean).join(' / ');
      }
    }],
    // Shown from the day of the report until 7 days later
    events: [{ id: 'incident', start: 0, days: 0, end: 7 }],
    resolvedIf: (c, r) => supervisorFollowedUp(c, r)
  }
];
