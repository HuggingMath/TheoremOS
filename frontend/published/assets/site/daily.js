import { dailyQuestions } from './daily-questions.js?v=lean1';

const section = document.getElementById('daily');
const shortcut = document.querySelector('.daily-link');
const languageLink = document.querySelector('.lang-link');
const days = section.querySelector('.daily-days');
const progress = section.querySelector('.daily-progress');
const date = section.querySelector('time');
const title = section.querySelector('#daily-question');
const prompt = section.querySelector('#daily-prompt');
const hintButton = section.querySelector('[aria-controls="daily-hint"]');
const hint = section.querySelector('#daily-hint');
const options = section.querySelector('.daily-options');
const feedback = section.querySelector('.daily-feedback');
const code = section.querySelector('#daily-code');
const copyButton = section.querySelector('.daily-copy');

const english = document.documentElement.lang.startsWith('en');
const t = (zh, en) => english ? en : zh;
const questions = dailyQuestions(english);
const dayLength = 86400000;
const beijingOffset = 8 * 3600000;
const firstDay = Date.UTC(2026, 11, 31) / dayLength;
const storageKey = 'theoremos.daily.lean.v1';
const dateFormat = new Intl.DateTimeFormat(document.documentElement.lang, {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const weekdays = t(['日', '一', '二', '三', '四', '五', '六'], ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);

// Shift once so all visitors use the same day, including across local DST changes.
function currentDay() {
  return Math.floor((Date.now() + beijingOffset) / dayLength);
}

let today = currentDay();
let selected = today;
let persistent = true;
let solved = new Set();
// Partial proofs last only as long as the page. Persist solved dates only.
const started = new Set();
let timer;

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...solved]));
  } catch {
    persistent = false;
  }
}

function readProgress() {
  if (!persistent) return;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(saved)) return;
    solved = new Set(saved.filter(day => Number.isInteger(day) && today - 6 <= day && day <= today));
    if (solved.size !== saved.length) saveProgress();
  } catch (error) {
    if (!(error instanceof SyntaxError)) persistent = false;
  }
}

function updateCalendar() {
  for (const button of days.children) {
    const day = Number(button.value);
    const done = solved.has(day);
    const label = dateFormat.format(day * dayLength);
    button.setAttribute('aria-label', done ? label + t('，已答对', ', solved') : label);
    button.setAttribute('aria-pressed', String(day === selected));
    button.classList.toggle('is-solved', done);
  }
  const count = t(`近七天答对 ${solved.size} 题`, `${solved.size} of 7 solved`);
  const storage = persistent ? t('进度保存在本机', 'Saved on this device') : t('仅本页有效', 'This page only');
  progress.textContent = count + ' · ' + storage;
}

function buildCalendar() {
  days.replaceChildren();
  for (let day = today - 6; day <= today; day++) {
    const stamp = new Date(day * dayLength);
    const button = document.createElement('button');
    button.type = 'button';
    button.value = day;
    if (day === today) button.setAttribute('aria-current', 'date');
    const weekday = document.createElement('span');
    weekday.textContent = day === today ? t('今天', 'Today') : weekdays[stamp.getUTCDay()];
    button.append(weekday, String(stamp.getUTCDate()));
    button.addEventListener('click', () => selectDay(day));
    days.append(button);
  }
}

function showHint(open) {
  hint.hidden = !open;
  hintButton.setAttribute('aria-expanded', String(open));
  hintButton.textContent = open ? t('收起提示', 'Hide hint') : t('查看提示', 'Show hint');
}

function renderProof(question, completed) {
  code.replaceChildren();
  const source = 'import Mathlib\n\n' + question.code;
  const tokens = source.split(/(⟦[12]⟧|\b(?:import|open|example|by|have|obtain|exact|refine|intro|fun|calc|induction|with|rw)\b)/);
  tokens.forEach((token, index) => {
    if (index % 2 === 0) {
      code.append(token);
    } else if (token.startsWith('⟦')) {
      const gap = Number(token[1]) - 1;
      const step = question.steps[gap];
      const mark = document.createElement('mark');
      mark.textContent = gap < completed ? step.choices[step.answer] : token;
      mark.classList.toggle('is-filled', gap < completed);
      if (gap === completed) mark.setAttribute('aria-current', 'step');
      code.append(mark);
    } else {
      const keyword = document.createElement('span');
      keyword.textContent = token;
      code.append(keyword);
    }
  });
}

function answer(question, stepIndex, index) {
  if (currentDay() !== today) {
    sync();
    return;
  }
  if (index !== question.steps[stepIndex].answer) {
    const button = options.children[index];
    button.classList.add('is-wrong');
    button.disabled = true;
    showHint(true);
    feedback.textContent = t('这段代码不适用，再试一次。', 'This code does not fit. Try again.');
    return;
  }
  if (stepIndex === 0) {
    started.add(selected);
  } else {
    started.delete(selected);
    readProgress();
    solved.add(selected);
    saveProgress();
    updateCalendar();
  }
  renderStep(question);
  (options.firstElementChild || copyButton).focus({ preventScroll: true });
}

function renderStep(question) {
  const complete = solved.has(selected);
  const stepIndex = started.has(selected) ? 1 : 0;
  renderProof(question, complete ? question.steps.length : stepIndex);
  options.replaceChildren();
  options.hidden = complete;
  hintButton.hidden = complete;
  showHint(false);
  copyButton.hidden = !complete;
  copyButton.textContent = t('复制完整证明', 'Copy full proof');
  feedback.replaceChildren();
  if (complete) {
    prompt.textContent = t('证明完成 · 已用 Lean 4.37.1 验证', 'Proof complete · Verified with Lean 4.37.1');
    feedback.textContent = question.proof;
    return;
  }

  const step = question.steps[stepIndex];
  prompt.textContent = t(`填入第 ${stepIndex + 1} 空（共 2 空）`, `Fill gap ${stepIndex + 1} of 2`);
  hint.textContent = step.hint;
  step.choices.forEach((choice, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice;
    button.addEventListener('click', () => answer(question, stepIndex, index));
    options.append(button);
  });
}

function selectDay(day) {
  selected = day;
  const index = (day - firstDay) % questions.length;
  const question = questions[(index + questions.length) % questions.length];
  const stamp = new Date(day * dayLength);
  date.dateTime = stamp.toISOString().slice(0, 10);
  date.textContent = dateFormat.format(stamp);
  title.textContent = question.title;
  renderStep(question);
  updateCalendar();
}

copyButton.addEventListener('click', async () => {
  const day = selected;
  try {
    await navigator.clipboard.writeText(code.textContent);
    if (day === selected) copyButton.textContent = t('已复制', 'Copied');
  } catch {
    if (day !== selected) return;
    window.getSelection().selectAllChildren(code);
    copyButton.textContent = t('代码已选中，请手动复制', 'Code selected. Copy manually.');
  }
});

function sync() {
  const nextDay = currentDay();
  const changed = today !== nextDay;
  const wasSolved = solved.has(selected);
  if (changed) {
    if (selected === today || selected < nextDay - 6 || selected > nextDay) selected = nextDay;
    today = nextDay;
    for (const day of started) {
      if (day < today - 6 || day > today) started.delete(day);
    }
    solved = new Set([...solved].filter(day => day >= today - 6 && day <= today));
  }
  readProgress();
  if (changed || !days.childElementCount) buildCalendar();
  if (changed || !code.childElementCount || wasSolved !== solved.has(selected)) selectDay(selected);
  else updateCalendar();
  clearTimeout(timer);
  timer = setTimeout(sync, (today + 1) * dayLength - beijingOffset - Date.now() + 20);
}

hintButton.addEventListener('click', () => showHint(hint.hidden));
function updateLanguageLink() {
  languageLink.hash = location.hash === '#daily' ? '#daily' : '';
}
window.addEventListener('hashchange', updateLanguageLink);
updateLanguageLink();
shortcut.addEventListener('click', () => {
  if (selected !== today) selectDay(today);
});
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) sync();
});
window.addEventListener('pageshow', sync);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync();
});
sync();
section.hidden = false;
shortcut.hidden = false;
