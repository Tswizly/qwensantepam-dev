// Plain-JS fixtures for unit tests of tasks.js / targets.js / nools-extras.js.
// Report field values are strings, as they are in real CHT reports.

const DAY = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 5, 1, 9, 0, 0); // 1 June 2026, 09:00 UTC

let counter = 0;
const nextId = (prefix) => `${prefix}-${++counter}`;

function patient(overrides = {}) {
  return Object.assign({
    _id: nextId('patient'),
    type: 'person',
    name: 'Test Patient',
    date_of_birth: '1990-01-01',
    sex: 'female',
    parent: { _id: 'zone', parent: { _id: 'area', parent: { _id: 'facility' } } },
  }, overrides);
}

function report(form, fields = {}, overrides = {}) {
  return Object.assign({
    _id: nextId('report'),
    type: 'data_record',
    form,
    reported_date: BASE_TIME,
    fields: Object.assign({ patient_id: 'p1' }, fields),
  }, overrides);
}

// A triage report for a patient of the given age with the given route flags set to 'true'.
function triage(age, routes = [], extraFields = {}, overrides = {}) {
  const form = age >= 18 ? 'TRI_Form001_Triage' : 'TRI_Form002_Child_Triage';
  const fields = { patient_age_in_years: String(age) };
  routes.forEach(route => { fields[route] = 'true'; });
  return report(form, Object.assign(fields, extraFields), overrides);
}

// The `c` (contact) object that tasks/targets receive: { contact, reports }.
function contactWith(reports = [], contactOverrides = {}) {
  return { contact: patient(contactOverrides), reports };
}

module.exports = { DAY, BASE_TIME, patient, report, triage, contactWith };
