const sections = Array.from(document.querySelectorAll('section[data-item]'));
const tabs = Array.from(document.querySelectorAll('nav button'));
const download = document.getElementById('download');
const answers = new Map();
function show(index) {
  sections.forEach((section, i) => {
    section.hidden = i !== index;
    tabs[i].setAttribute('aria-current', String(i === index));
  });
  window.scrollTo(0, 0);
}
function update() {
  document.querySelector('output').textContent = '已完成 ' + answers.size + ' / ' + sections.length;
  download.disabled = !answers.size;
  tabs.forEach((button, index) => button.classList.toggle('done', answers.has(index)));
}
sections.forEach((section, index) => {
  const form = section.querySelector('form');
  const issues = form.querySelector('.issues');
  const add = form.querySelector('[data-add]');
  const status = form.querySelector('.status');
  tabs[index].onclick = () => show(index);
  function changed() {
    if (answers.delete(index)) {
      status.textContent = '已修改，请重新完成本篇。';
      update();
    }
  }
  form.oninput = changed;
  function refreshIssues() {
    const count = issues.querySelectorAll('.issue').length;
    add.disabled = count >= 32;
    for (const button of issues.querySelectorAll('[data-remove]')) button.hidden = count <= 1;
  }
  function addIssue() {
    const row = issues.querySelector('template').content.firstElementChild.cloneNode(true);
    row.querySelector('[data-remove]').onclick = () => {
      row.remove();
      refreshIssues();
      changed();
    };
    issues.insertBefore(row, add);
    refreshIssues();
    changed();
  }
  add.onclick = addIssue;
  form.elements.verdict.onchange = () => {
    issues.hidden = form.elements.verdict.value !== 'gap';
    if (!issues.hidden && !issues.querySelector('.issue')) addIssue();
    for (const field of issues.querySelectorAll('textarea,select')) field.disabled = issues.hidden;
  };
  form.onsubmit = event => {
    event.preventDefault();
    for (const field of form.querySelectorAll('textarea:enabled')) {
      if (!field.value.trim()) {
        status.textContent = '请填写有效内容。';
        field.focus();
        return;
      }
    }
    const data = new FormData(form);
    const gaps = issues.hidden
      ? []
      : Array.from(issues.querySelectorAll('.issue'), row => ({
          paragraph: Number(row.querySelector('select').value),
          reason: row.querySelector('textarea').value.trim(),
        }));
    const ratings = Object.fromEntries(
      Array.from(form.querySelectorAll('input:checked'), input => [input.name, Number(input.value)]),
    );
    answers.set(index, {
      inputDigest: section.dataset.item,
      obstacle: data.get('obstacle').trim(),
      idea: data.get('idea').trim(),
      argument: data.get('argument').trim(),
      gaps,
      ratings,
    });
    update();
    status.textContent = '本篇已完成。';
    const next = sections.findIndex((_, i) => i > index && !answers.has(i));
    if (next >= 0) show(next);
    else if (answers.size < sections.length) show(sections.findIndex((_, i) => !answers.has(i)));
    else {
      status.textContent = '已完成全部评审，请导出答卷。';
      download.focus();
    }
  };
});
download.onclick = () => {
  const packetDigest = document.body.dataset.packet;
  const payload = {
    schema: 'theorem-os.reading-answers.v1',
    origin: 'human',
    packetDigest,
    reviews: Array.from(answers.values()),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'review-' + packetDigest.slice(0, 12) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
show(0);
update();
