import { buildSemestersSummary, isDebt, isValidRecord, normalizeGrade } from '/src/logic.js';

const byId = (id) => document.getElementById(id);
const select = byId('semester');
const status = byId('status');
let records = [];
let summary = {};
const averageFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function row(record) {
  const item = document.createElement('li');
  item.className = 'journal__row';
  const subject = document.createElement('div');
  subject.className = 'journal__subject';
  subject.textContent = record.discipline.trim();
  const control = document.createElement('small');
  control.textContent = record.control_type ?? '';
  subject.append(control);
  const grade = document.createElement('span');
  grade.className = 'journal__grade' + (isDebt(record) ? ' journal__grade--debt' : '');
  grade.textContent = normalizeGrade(record.grade);
  item.append(subject, grade);
  return item;
}

function render() {
  const semester = Number(select.value);
  const rows = records.filter((record) => record.semester === semester);
  const stats = summary[semester];
  if (!stats) {
    status.dataset.mode = 'empty';
    status.textContent = 'За этот семестр пока нет результатов. Выберите другой учебный период.';
    byId('results').hidden = true;
    byId('rows').replaceChildren();
    return;
  }
  status.dataset.mode = 'ready';
  status.textContent = '';
  byId('results').hidden = false;
  const passed = stats.passedRecords.length;
  byId('average').textContent =
    stats.averageGrade === null ? '—' : averageFormat.format(stats.averageGrade);
  byId('basis').textContent =
    stats.averageGrade === null
      ? 'Положительных числовых оценок нет'
      : 'По положительным оценкам от 3 до 5';
  byId('count').textContent = passed + ' из ' + rows.length;
  byId('meter').max = rows.length;
  byId('meter').value = passed;
  byId('debt').textContent = 'Задолженности: ' + (rows.length - passed);
  byId('rows').replaceChildren(...rows.map(row));
}

async function load() {
  select.disabled = true;
  byId('retry').hidden = true;
  byId('results').hidden = true;
  status.dataset.mode = 'loading';
  status.textContent = 'Загружаем результаты…';
  try {
    const response = await fetch('/data/grades.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (
      !Array.isArray(data?.records) ||
      typeof data.student_id !== 'string' ||
      !data.student_id.trim()
    ) {
      throw new Error('Выгрузка должна содержать student_id и массив records');
    }
    records = data.records.filter(isValidRecord);
    summary = buildSemestersSummary(records);
    const periods = new Set([1, 2, 3, 4, 5, ...records.map((record) => record.semester)]);
    select.replaceChildren(
      ...[...periods].sort((a, b) => a - b).map((n) => new Option(n + ' семестр', n))
    );
    byId('student').textContent = data.student_id.trim();
    select.disabled = false;
    render();
  } catch {
    status.dataset.mode = 'error';
    status.textContent =
      'Не удалось загрузить результаты. Проверьте доступность и формат файла оценок.';
    byId('retry').hidden = false;
  }
}
select.addEventListener('change', render);
byId('retry').addEventListener('click', load);
load();
