// supervisor-extras.js
// Shared helpers for the supervisor targets (targets.js).

const SUMMARY_FORMS = ['CHD_Form009_Summary', 'YAA_Form009_Summary', 'ADT_Form014_Summary', 'ELD_Form012_Summary'];
const TRIAGE_FORMS = ['TRI_Form001_Triage', 'TRI_Form002_Child_Triage'];

// True when the summary report has any of these fields saved as 'true'.
function anyTrue(report, fieldNames) {
  const fields = (report && report.fields) || {};
  return fieldNames.some(name => fields[name] === 'true' || fields[name] === true);
}

// Conditions counted on the Targets tab (and on the supervisor's aggregate page).
// Each one lists the summary-form fields that mean "this patient has it".
// Different age bands name some results differently, so each list covers all four summaries.
const CONDITIONS = {
  malaria: {
    translation_key: 'targets.condition.malaria',
    icon: 'icon-condition-fever@2x',
    test: r => !!(r.fields && r.fields._malaria_rapid_test_result === 'positive'),
  },
  hypertension: {
    translation_key: 'targets.condition.hypertension',
    icon: 'icon-disease-cardiovascular@2x',
    fields: ['_result_hypertensive_urgency', '_result_hypertension_grade_1', '_result_hypertension_grade_2', '_result_hypertension_grade_3'],
  },
  diabetes: {
    translation_key: 'targets.condition.diabetes',
    icon: 'icon-disease-diabetes@2x',
    fields: ['_result_hyperglycemia_mild', '_result_hyperglycemia_moderate', '_result_hyperglycemia_severe'],
  },
  stroke: {
    translation_key: 'targets.condition.stroke',
    icon: 'icon-child-cognition',
    fields: ['_result_stroke', '_result_transient_ischemic_attack'],
  },
  pneumonia: {
    translation_key: 'targets.condition.pneumonia',
    icon: 'icon-condition-cough@2x',
    fields: ['_result_pneumonia', '_result_severe_pneumonia', '_result_psbi', '_result_pneumonia_pink', '_result_pneumonia_yellow'],
  },
  tuberculosis: {
    translation_key: 'targets.condition.tuberculosis',
    icon: 'icon-condition-cough@2x',
    fields: ['_result_tuberculosis'],
  },
  diarrhea: {
    translation_key: 'targets.condition.diarrhea',
    icon: 'icon-condition-diarrhea@2x',
    fields: [
      '_result_acute_diarrhea', '_result_bloody_diarrhea', '_result_amoeba_giardia',
      '_result_severe_dehydration', '_result_some_dehydration', '_result_persistent_diarrhea',
      '_result_dehydration', '_result_dysentery',
    ],
  },
  cholera: {
    translation_key: 'targets.condition.cholera',
    icon: 'icon-condition-diarrhea@2x',
    fields: ['_result_risk_of_cholera', '_result_cholera'],
  },
  malnutrition_anemia: {
    translation_key: 'targets.condition.malnutrition_anemia',
    icon: 'icon-child-nutrition',
    fields: ['_result_severe_malnutrition_anemia', '_result_severe_anemia', '_result_moderate_anemia', '_result_anemia'],
  },
  sti_uti: {
    translation_key: 'targets.condition.sti_uti',
    icon: 'icon-healthcare-shield',
    fields: ['_result_uti', '_result_std_discharge', '_result_std_ulcer', '_result_syphilis', '_result_other_std', '_result_genitourinary_infections'],
  },
  pregnancy_danger: {
    translation_key: 'targets.condition.pregnancy_danger',
    icon: 'icon-people-woman-pregnant@2x',
    fields: ['_result_pre_eclampsia', '_result_gestational_hypertension_serious', '_result_threatened_miscarriage_less20', '_result_threatened_miscarriage_greater20'],
  },
};

function hasCondition(conditionKey, report) {
  const condition = CONDITIONS[conditionKey];
  if (!condition || !report) return false;
  return condition.test ? condition.test(report) : anyTrue(report, condition.fields);
}

function isUrgentReferral(report) {
  return anyTrue(report, ['_result_urgent_referral', '_has_emergency_symptoms']);
}

// A triage visit is "open" when no summary was filed for that patient after it.
function summaryFiledAfter(c, triageReport) {
  return (c.reports || []).some(report =>
    SUMMARY_FORMS.includes(report.form) && report.reported_date >= triageReport.reported_date
  );
}

function isLatestTriage(c, triageReport) {
  return !(c.reports || []).some(report =>
    TRIAGE_FORMS.includes(report.form) &&
    report._id !== triageReport._id &&
    report.reported_date > triageReport.reported_date
  );
}

// One billable visit per patient per day, using the device's local date (Haiti time on a Haitian phone).
// The earlier version used toISOString(), which cuts the day at midnight UTC (7 or 8 PM in Haiti).
function getDailyPersonId(contact, report) {
  const personId =
    (report && report.fields && report.fields.patient_id) ||
    (contact && contact.contact && contact.contact._id) ||
    (contact && contact._id) ||
    'unknown_person';

  const rawDate = report && report.reported_date;
  const dateObj = rawDate ? new Date(rawDate) : new Date();
  if (Number.isNaN(dateObj.getTime())) {
    return `${personId}~unknown_date`;
  }
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const dayKey = `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  return `${personId}~${dayKey}`;
}

module.exports = {
  SUMMARY_FORMS,
  TRIAGE_FORMS,
  CONDITIONS,
  anyTrue,
  hasCondition,
  isUrgentReferral,
  summaryFiledAfter,
  isLatestTriage,
  getDailyPersonId,
};
