// ADT_Form003_Fever, filled in the real compiled form.
const { expect } = require('chai');
const createHarness = require('../helpers/harness');
const { expectNoConsoleErrors } = createHarness;

const harness = createHarness();

describe('ADT_Form003_Fever', () => {
  before(async function () {
    this.timeout(180000); // the first run downloads Chromium
    await harness.start();
  });
  after(async () => harness.stop());
  beforeEach(async () => {
    await harness.clear();
    harness.setNow('2026-06-01');
    harness.subject = 'adult_patient';
  });
  afterEach(() => expectNoConsoleErrors(harness));

  // Pages: 1 fever questions, 2 rapid test, 3 results, 4 actions.
  const feverPage = ['yes', 38, 3, 'yes', 'chills'];

  it('saves a positive rapid test as _rapid_test_result = positive', async () => {
    const result = await harness.fillForm('ADT_Form003_Fever', feverPage, ['yes', 'positive', ''], [], ['yes']);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.data).to.include({
      _result_risk_malaria: 'true',
      _rapid_test: 'true',
      _rapid_test_result: 'positive',
      _result_malaria_positive: 'true',
      _result_malaria_negative: 'false',
      _malaria_rapid_test: '1',
    });
  });

  it('saves a negative rapid test', async () => {
    const result = await harness.fillForm('ADT_Form003_Fever', feverPage, ['yes', 'negative'], [], ['yes']);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.data).to.include({ _rapid_test_result: 'negative', _result_malaria_positive: 'false', _result_malaria_negative: 'true' });
  });

  it('records how many tests were used when it was not 1', async () => {
    const result = await harness.fillForm('ADT_Form003_Fever', feverPage, ['yes', 'positive', ''], [], ['no', 2]);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.data._malaria_rapid_test).to.equal('2');
  });

  it('has no malaria risk without malaria symptoms or recurring fever', async () => {
    const result = await harness.fillForm('ADT_Form003_Fever', ['yes', 38, 1, 'no', ''], []);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.data).to.include({ _result_risk_malaria: 'false', _rapid_test_result: 'false' });
  });

  it('recurring fever alone is a malaria risk', async () => {
    const result = await harness.fillForm('ADT_Form003_Fever', ['yes', 38, 5, 'yes', ''], ['no'], [], []);
    expect(result.errors).to.be.empty;
    expect(result.report.fields.data).to.include({ _result_risk_malaria: 'true', _rapid_test: 'false' });
  });
});
