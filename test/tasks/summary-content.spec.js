// What the summary tasks copy from the visit's condition forms into the summary
// form (modifyContent). This is where the malaria result bug lived.
require('../helpers/cht-global');
const { expect } = require('chai');
const tasks = require('../../tasks');
const { report, triage, contactWith } = require('../helpers/fixtures');

const task = (name) => tasks.find(t => t.name === name);

function summaryContent(taskName, age, conditionReports) {
  const r = triage(age, []);
  const later = conditionReports.map((cr, i) => Object.assign(cr, { reported_date: r.reported_date + (i + 1) * 60000 }));
  const c = contactWith([r, ...later]);
  const content = {};
  task(taskName).actions[0].modifyContent(content, c, r);
  return content;
}

// What ADT_Form003_Fever actually saves (see test/forms/fever.spec.js).
const feverReport = (result) => report('ADT_Form003_Fever', {
  data: { _result_risk_malaria: 'true', _rapid_test: 'true', _rapid_test_result: result, _result_malaria_positive: result === 'positive' ? 'true' : 'false' },
});

describe('Summary task content (modifyContent)', () => {
  [['triage_final_summary_adult', 30], ['triage_final_summary_elderly', 70]].forEach(([name, age]) => {
    describe(name, () => {
      // Regression test for the HIGH malaria bug: Fever saves _rapid_test_result,
      // the summary reads _malaria_rapid_test_result.
      ['positive', 'negative'].forEach(result => {
        it(`passes a ${result} malaria rapid test from the Fever form to the summary`, () => {
          const content = summaryContent(name, age, [feverReport(result)]);
          expect(content._malaria_rapid_test_result).to.equal(result);
          expect(content._result_risk_malaria).to.equal('true');
        });
      });

      it('leaves the malaria result blank when no Fever form was done', () => {
        const content = summaryContent(name, age, []);
        expect(content._malaria_rapid_test_result).to.equal('');
        expect(content._result_risk_malaria).to.equal('false');
      });

      it('passes the hypertension result through', () => {
        const htn = report('ADT_Form004_Hypertension', { data: { _result_hypertensive_urgency: 'false', _result_hypertension_grade_2: 'true' } });
        const content = summaryContent(name, age, [htn]);
        expect(content._result_hypertension_grade_2).to.equal('true');
        expect(content._result_hypertensive_urgency).to.equal('false');
      });

      it('ignores condition forms from before this triage', () => {
        const r = triage(age, []);
        const old = Object.assign(feverReport('positive'), { reported_date: r.reported_date - 1000 });
        const content = {};
        task(name).actions[0].modifyContent(content, contactWith([old, r]), r);
        expect(content._malaria_rapid_test_result).to.equal('');
      });
    });
  });

  it('children summary copies the preventive-care flags from child triage', () => {
    const r = triage(3, [], { _needs_vitamin_a: 'true', _needs_albendazole: 'false', _vaccinated_as_expected: 'true' });
    const content = {};
    task('triage_final_summary_children').actions[0].modifyContent(content, contactWith([r]), r);
    expect(content._needs_vitamin_a).to.equal('true');
    expect(content._needs_albendazole).to.equal('false');
    expect(content._vaccinated_as_expected).to.equal('true');
  });
});

describe('Chronic condition prompt task (update-patient-chronic-conditions)', () => {
  const prompt = task('update-patient-chronic-conditions');
  const run = (fields, contactOverrides = {}) => {
    const r = report('ADT_Form014_Summary', fields);
    const c = contactWith([r], contactOverrides);
    const applies = prompt.appliesIf(c, r);
    const content = {};
    if (applies) prompt.actions[0].modifyContent(content, c, r);
    return { applies, content };
  };

  it('opens the edit-person prompt form', () => {
    expect(prompt.actions[0].form).to.equal('GEN_Form004_EditPersonPrompt');
  });

  it('prompts when a new chronic condition is found', () => {
    const { applies, content } = run({ _result_hypertension_grade_1: 'true', _result_hyperglycemia_mild: 'true' });
    expect(applies).to.equal(true);
    expect(content.new_conditions_detected).to.equal('Chronic Hypertension, Chronic Diabetes');
  });

  it('does not prompt when the condition is already on the patient profile', () => {
    expect(run({ _result_hypertension_grade_1: 'true' }, { chronic_hypertension: 'true' }).applies).to.equal(false);
    expect(run({ _result_asthma: 'true' }, { chronic_conditions: 'asthma' }).applies).to.equal(false);
  });

  it('does not prompt when nothing chronic was found', () => {
    expect(run({ _result_hypertension_grade_1: 'false' }).applies).to.equal(false);
  });

  it('prompts for urgency and stroke results too', () => {
    expect(run({ _result_hypertensive_urgency: 'true' }).content.new_conditions_detected).to.equal('Chronic Hypertension');
    expect(run({ _result_transient_ischemic_attack: 'true' }).content.new_conditions_detected).to.equal('Chronic Stroke');
  });
});
