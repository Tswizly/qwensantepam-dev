// Fills questions by name (not by page) in the loaded form, then reports what the form shows.
module.exports = async function drive(harness, formName, { subject, content = {}, answers = {}, language } = {}) {
  harness.subject = subject;
  const state = await harness.loadForm(formName, { subject, content: Object.assign({ source: 'task', contact: await contactDoc(harness, subject) }, content) });
  expectNoLoadErrors(state);
  return harness.page.evaluate(async (list, lang) => {
    const $ = window.$ || window.jQuery;
    const wait = () => Promise.resolve();
    const byName = name => [...document.querySelectorAll('[name], [data-name]')]
      .filter(e => (e.getAttribute('data-name') || e.getAttribute('name')).split('/').pop() === name);
    const hidden = el => !!el.closest('.disabled');
    if (lang) {
      const sel = document.querySelector('#form-languages');
      if (sel) { sel.value = lang; sel.dispatchEvent(new Event('change', { bubbles: true })); await wait(); }
    }
    for (const [name, value] of list) {
      const els = byName(name).filter(e => /INPUT|SELECT|TEXTAREA/.test(e.tagName));
      if (!els.length) throw new Error(`no question ${name}`);
      if (els.every(hidden)) throw new Error(`question ${name} is not shown`);
      if (['radio', 'checkbox'].includes(els[0].type)) {
        for (const v of String(value).split(' ').filter(Boolean)) {
          const el = els.find(e => e.value === v);
          if (!el) throw new Error(`no choice ${v} for ${name}`);
          el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else { els[0].value = value; els[0].dispatchEvent(new Event('change', { bubbles: true })); }
      await wait();
    }
    await wait();
    const values = {}; const shown = {}; const text = {}; const invalid = [];
    document.querySelectorAll('[name], [data-name]').forEach(e => {
      const n = (e.getAttribute('data-name') || e.getAttribute('name')).split('/').pop();
      if (/INPUT|SELECT|TEXTAREA/.test(e.tagName)) {
        if (['radio', 'checkbox'].includes(e.type)) { if (e.checked) values[n] = [values[n], e.value].filter(Boolean).join(' '); }
        else values[n] = e.value;
        const q = e.closest('.question');
        if (q) {
          shown[n] = !hidden(e);
          text[n] = [...q.querySelectorAll('.question-label')].filter(l => l.classList.contains('active')).map(l => l.textContent.trim()).join(' ');
          if (q.classList.contains('invalid-constraint')) invalid.push(n);
        }
      } else shown[n] = !hidden(e);
    });
    return { values, shown, text, invalid };
  }, Object.entries(answers), language);
};

async function contactDoc(harness, id) {
  const docs = harness.state.contacts || [];
  return docs.find(d => d._id === id);
}
function expectNoLoadErrors(state) {
  if (state && state.errors && state.errors.length) throw new Error(JSON.stringify(state.errors));
}
