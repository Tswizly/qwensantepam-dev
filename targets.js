// function provides person ID, date as ID type. Targets count the number of unique ID types, so by adding the date, 
//   patients cannot be double counted in the same day, allowing for accidental submissions, or re-evaluation without, 
//   messing up the calculation of how many interactions the nurse has charged for 

function getDailyPersonId(contact, report) {
  // Resolve the patient/subject ID from the report or contact hierarchy
  const personId =
    (report && report.fields && report.fields.patient_id) ||
    (contact && contact.contact && contact.contact._id) ||
    (contact && contact._id) ||
    'unknown_person';

  // Format reported_date (epoch ms or ISO string) as YYYY-MM-DD in the device's local time.
  // (toISOString() would cut the day at midnight UTC, which is 7 or 8 PM in Haiti.)
  const rawDate = report && report.reported_date;
  const pad = n => (n < 10 ? `0${n}` : `${n}`);
  const dateObj = rawDate ? new Date(rawDate) : new Date();
  const dayKey = Number.isNaN(dateObj.getTime())
    ? 'unknown_date'
    : `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;

  return `${personId}~${dayKey}`;
}

module.exports = [
  // 1. Assessment & Utilization Volume
  {
    id: 'total_monthly_assessments',
    translation_key: 'targets.assessments.total',
    type: 'count',
    icon: 'icon-healthcare',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['CHD_Form009_Summary', 'YAA_Form009_Summary', 'ADT_Form014_Summary', 'ELD_Form012_Summary'],
    idType: getDailyPersonId,
    date: 'reported'
  },
  {
    id: 'assessments_chd',
    translation_key: 'targets.assessments.demographic.chd',
    type: 'count',
    icon: 'icon-child',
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
    icon: 'icon-youth',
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
    icon: 'icon-person',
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
    icon: 'icon-elderly',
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
    icon: 'icon-female',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['CHD_Form009_Summary', 'YAA_Form009_Summary', 'ADT_Form014_Summary', 'ELD_Form012_Summary'],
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
    icon: 'icon-male',
    goal: -1,
    appliesTo: 'reports',
    appliesToType: ['CHD_Form009_Summary', 'YAA_Form009_Summary', 'ADT_Form014_Summary', 'ELD_Form012_Summary'],
    date: 'reported',
    idType: getDailyPersonId,
    appliesIf: function(contact, report) {
      return report.fields && report.fields.patient_sex === 'male';
    }
  }
];