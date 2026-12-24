// targets.js
// Targets tab for nurses, and the supervisor's aggregate page (Analytics > Target aggregates).
// Every target with `aggregate: true` appears on the supervisor's page with one row per nurse.
//
// Billing: total_monthly_assessments counts one visit per patient per day (see getDailyPersonId),
// so a duplicate or corrected summary on the same day is not charged twice.

const {
  SUMMARY_FORMS,
  TRIAGE_FORMS,
  CONDITIONS,
  hasCondition,
  isUrgentReferral,
  summaryFiledAfter,
  isLatestTriage,
  getDailyPersonId,
} = require('./supervisor-extras');

// One count-target per condition: unique patients this month who had it on a summary.
const conditionTargets = Object.keys(CONDITIONS).map(key => ({
  id: `condition_${key}`,
  translation_key: CONDITIONS[key].translation_key,
  type: 'count',
  icon: CONDITIONS[key].icon,
  goal: -1,
  appliesTo: 'reports',
  appliesToType: SUMMARY_FORMS,
  appliesIf: (contact, report) => hasCondition(key, report),
  idType: 'contact',
  date: 'reported',
  aggregate: true,
}));

module.exports = [
  // ----------------------------------------------------
  // 1. Visits (billing). Supervisor sees one row per nurse.
  // ----------------------------------------------------
  {
    id: 'total_monthly_assessments',
    translation_key: 'targets.assessments.total',
    type: 'count',
    icon: 'icon-healthcare-diagnosis',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: SUMMARY_FORMS,
    idType: getDailyPersonId,
    date: 'reported',
    aggregate: true,
  },
  {
    // Triage done but no summary yet: unfinished care, and a visit that is not counted for billing.
    id: 'open_visits',
    translation_key: 'targets.visits.open',
    type: 'count',
    icon: 'icon-healthcare-warning@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: TRIAGE_FORMS,
    appliesIf: (contact, report) => isLatestTriage(contact, report) && !summaryFiledAfter(contact, report),
    idType: 'report',
    date: 'reported',
    aggregate: true,
  },
  {
    id: 'assessments_chd',
    translation_key: 'targets.assessments.demographic.chd',
    type: 'count',
    icon: 'icon-people-child@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['CHD_Form009_Summary'],
    idType: getDailyPersonId,
    date: 'reported'
  },
  {
    id: 'assessments_yaa',
    translation_key: 'targets.assessments.demographic.yaa',
    type: 'count',
    icon: 'icon-people-children@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['YAA_Form009_Summary'],
    idType: getDailyPersonId,
    date: 'reported'
  },
  {
    id: 'assessments_adt',
    translation_key: 'targets.assessments.demographic.adt',
    type: 'count',
    icon: 'icon-people-person-general@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['ADT_Form014_Summary'],
    idType: getDailyPersonId,
    date: 'reported'
  },
  {
    id: 'assessments_eld',
    translation_key: 'targets.assessments.demographic.eld',
    type: 'count',
    icon: 'icon-people-person-general@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['ELD_Form012_Summary'],
    idType: getDailyPersonId,
    date: 'reported'
  },
  {
    id: 'assessments_female',
    translation_key: 'targets.assessments.gender.female',
    type: 'count',
    icon: 'icon-people-woman',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: SUMMARY_FORMS,
    date: 'reported',
    idType: getDailyPersonId,
    appliesIf: function(contact, report) {
      return report.fields && report.fields.patient_sex === 'female';
    }
  },
  {
    id: 'assessments_male',
    translation_key: 'targets.assessments.gender.male',
    type: 'count',
    icon: 'icon-people-man',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: SUMMARY_FORMS,
    date: 'reported',
    idType: getDailyPersonId,
    appliesIf: function(contact, report) {
      return report.fields && report.fields.patient_sex === 'male';
    }
  },

  // ----------------------------------------------------
  // 2. Quality signals (percent of this month's summaries)
  // ----------------------------------------------------
  {
    id: 'positive_condition_rate',
    translation_key: 'targets.condition.positive_rate',
    type: 'percent',
    icon: 'icon-healthcare-assessment',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: SUMMARY_FORMS,
    idType: 'report',
    date: 'reported',
    passesIf: (contact, report) => !!(report.fields && report.fields.has_positive_condition === 'true'),
    aggregate: true,
  },
  {
    id: 'urgent_referral_rate',
    translation_key: 'targets.referrals.urgent_rate',
    type: 'percent',
    icon: 'icon-ANC-danger-sign@2x',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: SUMMARY_FORMS,
    idType: 'report',
    date: 'reported',
    passesIf: (contact, report) => isUrgentReferral(report),
    aggregate: true,
  },

  // ----------------------------------------------------
  // 3. Disease counts (unique patients this month)
  // ----------------------------------------------------
  ...conditionTargets,
];
