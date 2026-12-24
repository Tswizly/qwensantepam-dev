// Triage forms: route flags and emergency handling, in the real compiled forms.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const { expectNoConsoleErrors } = createHarness;

const harness = createHarness();

const ROUTES = ['route_digestive', 'route_fever', 'route_hypertension', 'route_pregnancy', 'route_respiratory', 'route_skin',
  'route_stroke', 'route_uti_std', 'route_wound', 'route_vision', 'route_diabetes', 'route_anemia', 'route_other'];
const routesSet = (fields) => Object.keys(fields).filter(k => /^route_/.test(k) && fields[k] === 'true').sort();

// Normal adult vitals: BP, temp, SpO2, resp. rate, heart rate, weight, height.
const NORMAL_ADULT_VITALS = [120, 80, 37, 98, 16, 70, 70, 170];

async function adultTriage(subject, vitals, symptoms, pregnant) {
  harness.subject = subject;
  const page = vitals.slice();
  if (pregnant !== undefined) page.push(pregnant);
  page.push(symptoms);
  return harness.fillForm('TRI_Form001_Triage', ['triage'], ['no'], page, []);
}

describe('TRI_Form001_Triage (adult)', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01');
  });
  afterEach(() => expectNoConsoleErrors(harness));

  it('records age and sets only the chosen symptom route', async () => {
    const result = await adultTriage('adult_patient', NORMAL_ADULT_VITALS, 'adt_skin');
    expect(result.errors).to.be.empty;
    expect(result.report.fields.patient_age_in_years).to.equal('36');
    expect(routesSet(result.report.fields)).to.deep.equal(['route_skin']);
  });

  it('temperature above 38 routes to fever', async () => {
    const vitals = NORMAL_ADULT_VITALS.slice(); vitals[2] = 38.5;
    const result = await adultTriage('adult_patient', vitals, '');
    expect(routesSet(result.report.fields)).to.deep.equal(['route_fever']);
  });

  it('BP of 140/90 or more routes to hypertension', async () => {
    const vitals = NORMAL_ADULT_VITALS.slice(); vitals[0] = 145;
    const result = await adultTriage('adult_patient', vitals, '');
    expect(routesSet(result.report.fields)).to.deep.equal(['route_hypertension']);
  });

  it('low oxygen or fast breathing routes to respiratory', async () => {
    const vitals = NORMAL_ADULT_VITALS.slice(); vitals[3] = 92;
    const result = await adultTriage('adult_patient', vitals, '');
    expect(routesSet(result.report.fields)).to.deep.equal(['route_respiratory']);
  });

  it('asks women 18-59 about pregnancy and routes a yes', async () => {
    const result = await adultTriage('adult_female_patient', NORMAL_ADULT_VITALS, '', 'yes');
    expect(result.errors).to.be.empty;
    expect(routesSet(result.report.fields)).to.deep.equal(['route_pregnancy']);
  });

  it('elderly patients get the elderly symptom list, including chronic pain', async () => {
    const result = await adultTriage('elderly_patient', NORMAL_ADULT_VITALS, 'eld_chronic_pain');
    expect(result.errors).to.be.empty;
    expect(result.report.fields.route_chronic_pain).to.equal('true');
  });

  it('emergency symptoms skip vitals and set no route', async () => {
    harness.subject = 'adult_patient';
    const result = await harness.fillForm('TRI_Form001_Triage', ['triage'], ['yes', 'chest_pain'], []);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.emergency_triage_group.has_emergency_symptoms).to.equal('yes');
    // Only _has_emergency_symptoms is saved at the top level; tasks.js must read that one.
    expect(result.report.fields).to.not.have.property('has_emergency_symptoms');
    expect(result.report.fields._has_emergency_symptoms).to.equal('true');
    expect(routesSet(result.report.fields)).to.deep.equal([]);
  });

  it('manual select sets the chosen route', async () => {
    harness.subject = 'adult_patient';
    const result = await harness.fillForm('TRI_Form001_Triage', ['manual_select'], ['adt_diabetes'], []);
    expect(result.errors).to.be.empty;
    expect(routesSet(result.report.fields)).to.deep.equal(['route_diabetes']);
  });
});

describe('TRI_Form002_Child_Triage', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01');
  });
  afterEach(() => expectNoConsoleErrors(harness));

  // Child vitals: weight, height, temp, SpO2, resp. rate, heart rate.
  it('under 6: asks the child assessment and flags missing vitamin A', async () => {
    harness.subject = 'child_patient';
    const result = await harness.fillForm('TRI_Form002_Child_Triage',
      ['triage'], ['no'], [12, 85, 37, 98, 30, 110, 'chd_digestive'], ['yes', 'yes', 'yes', 'no'], []);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.patient_age_in_years).to.equal('3');
    expect(result.report.fields.route_digestive).to.equal('true');
    expect(result.report.fields._needs_vitamin_a).to.equal('true');
    expect(result.report.fields._needs_albendazole).to.equal('false');
  });

  it('6-17: uses the youth symptom list', async () => {
    harness.subject = 'youth_patient';
    const result = await harness.fillForm('TRI_Form002_Child_Triage',
      ['triage'], ['no'], [40, 150, 37, 98, 18, 80, 'no', 'yaa_uti'], []);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.patient_age_in_years).to.equal('13');
    expect(result.report.fields.route_uti_std).to.equal('true');
  });
});
