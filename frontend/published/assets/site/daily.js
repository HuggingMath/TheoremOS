import { dailyQuestions } from './daily-questions.js';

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
const practice = section.querySelector('.text-link');

const english = document.documentElement.lang.startsWith('en');
const t = (zh, en) => english ? en : zh;
const questions = dailyQuestions(english);
const dayLength = 86400000;
const beijingOffset = 8 * 3600000;
const firstDay = Date.UTC(2026, 11, 31) / dayLength;
const storageKey = 'theoremos.daily.solved.v1';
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

function showSolution(question) {
  for (const button of options.children) {
    button.disabled = true;
    button.classList.remove('is-wrong');
  }
  options.children[question.answer].classList.add('is-correct');
  hintButton.hidden = true;
  hint.hidden = true;
  const label = document.createElement('strong');
  label.textContent = t('答对了！', 'Correct! ');
  feedback.replaceChildren(label, question.proof);
  practice.hidden = false;
}

function answer(question, index) {
  if (currentDay() !== today) {
    sync();
    return;
  }
  if (index !== question.answer) {
    const button = options.children[index];
    button.classList.add('is-wrong');
    button.disabled = true;
    feedback.textContent = t('再想一想，可以重选。', 'Try another answer.');
    showHint(true);
    return;
  }
  readProgress();
  solved.add(selected);
  saveProgress();
  updateCalendar();
  showSolution(question);
}

function selectDay(day) {
  selected = day;
  const index = (day - firstDay) % questions.length;
  const question = questions[(index + questions.length) % questions.length];
  const stamp = new Date(day * dayLength);
  date.dateTime = stamp.toISOString().slice(0, 10);
  date.textContent = dateFormat.format(stamp);
  title.textContent = question.title;
  prompt.textContent = question.prompt;
  hint.textContent = question.hint;
  hintButton.hidden = false;
  showHint(false);
  feedback.replaceChildren();
  practice.hidden = true;
  options.replaceChildren();
  options.classList.toggle('long-choices', question.choices.some(choice => choice.length > 9));
  question.choices.forEach((choice, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice;
    button.addEventListener('click', () => answer(question, i));
    options.append(button);
  });
  if (solved.has(day)) showSolution(question);
  updateCalendar();
}

function sync() {
  const nextDay = currentDay();
  const changed = today !== nextDay;
  const wasSolved = solved.has(selected);
  if (changed) {
    if (selected === today || selected < nextDay - 6 || selected > nextDay) selected = nextDay;
    today = nextDay;
    solved = new Set([...solved].filter(day => day >= today - 6 && day <= today));
  }
  readProgress();
  if (changed || !days.childElementCount) buildCalendar();
  if (changed || !options.childElementCount || wasSolved !== solved.has(selected)) selectDay(selected);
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
