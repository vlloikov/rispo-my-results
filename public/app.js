import { buildSemestersSummary, isDebt, isValidRecord, normalizeGrade } from '/src/logic.js';

// Этот файл управляет страницей. Импортированные функции из src/logic.js проверяют записи,
// распознают долги и считают статистику. Здесь результат расчёта связывается с HTML через id.
const byId = (id) => document.getElementById(id);
const form = byId('filters');
// Сводка округляется до десятых. Локализатор сохраняет один знак даже у целой оценки.
const displayDigits = 1;
const number = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: displayDigits,
  maximumFractionDigits: displayDigits
});
// Правила русского языка используются для сравнения названий. numeric: true учитывает порядок
// чисел внутри строк.
const alphabet = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });
// Состояние между вызовами renderGrades(): records хранит валидные записи, summary — сводки по номерам
// семестров. feedbackTimer относится только к сообщению о копировании.
let records = [];
let summary = {};
let feedbackTimer;
// Ключ для сравнения поискового запроса, названия и формы контроля. Пробелы по краям, регистр и
// различие е/ё не должны мешать поиску. На экране остаётся исходное написание.
const normalizeText = (text) =>
  String(text ?? '')
    .trim()
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е');
// Форма контроля может отсутствовать даже у валидной записи. Пустая строка позволит показать
// прочерк в таблице и пропустить пустой пункт в выпадающем списке.
const controlName = (record) =>
  typeof record.control_type === 'string' ? record.control_type.trim() : '';

// Строит варианты одного фильтра. У всех input одинаковое name, поэтому браузер разрешает
// выбрать один вариант. value читается из FormData, caption виден пользователю.
function makeSegments(id, name, options) {
  for (const [value, caption] of options) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = name;
    radio.value = value;
    // Пустое значение означает «Все». defaultChecked также задаёт состояние, к которому группу
    // возвращает form.reset().
    radio.defaultChecked = value === '';
    const text = document.createElement('span');
    text.textContent = caption;
    label.append(radio, text);
    byId(id).append(label);
  }
}

// Создаёт DOM-элемент и заполняет его через textContent. Название дисциплины из выгрузки
// остаётся текстом, даже если содержит угловые скобки.
function item(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

// Подбирает декоративный символ по названию дисциплины. Универсальный символ в последней строке
// покрывает новые и незнакомые названия. Выбор значка не участвует в расчёте оценки.
function subjectIcon(record) {
  const name = normalizeText(record.discipline);
  if (/спорт|физическая/.test(name)) return '↗';
  if (/матем|числен|алгебр/.test(name)) return 'π';
  if (/devops|сети/.test(name)) return '☁';
  if (/программ|frontend|веб/.test(name)) return '‹/›';
  return '≡';
}

// Преобразует одну валидную запись в строку таблицы. Функция возвращает готовый tr, а renderGrades()
// единовременно вставляет набор строк в tbody.
function row(record) {
  const tr = document.createElement('tr');
  tr.className = 'journal__row';
  const cell = document.createElement('td');
  const subject = document.createElement('div');
  subject.className = 'subject';
  const icon = item('span', 'subject__icon', subjectIcon(record));
  icon.setAttribute('aria-hidden', 'true');
  const name = item('span', 'subject__name', record.discipline.trim());
  const control = controlName(record) || '—';
  // Форму контроля помещаем и под названием, и в отдельной ячейке. CSS выбирает подходящее место
  // по ширине экрана.
  name.append(item('small', 'subject__control', control));
  subject.append(icon, name);
  cell.append(subject);
  const result = document.createElement('td');
  const value = normalizeGrade(record.grade);
  // Строковые статусы приводятся к виду «Зачёт» или «Незачёт» для показа. Модификатор
  // grade--debt берётся из той же проверки isDebt(), которую использует фильтр статуса.
  const caption = typeof value === 'string' ? value[0].toUpperCase() + value.slice(1) : value;
  result.append(item('span', isDebt(record) ? 'grade grade--debt' : 'grade', caption));
  tr.append(cell, item('td', 'journal__control', control), result);
  return tr;
}

// Один переключатель управляет двумя областями страницы. select и фильтры находятся
// внутри workspace: они доступны и при успехе, и при пустой выборке.
function showState(state) {
  if (state !== 'success') clearExport();
  const hasDataFile = state === 'empty' || state === 'success';
  byId('workspace').hidden = !hasDataFile;
  byId('identity').hidden = !hasDataFile;
  byId('notice').hidden = hasDataFile;
  byId('notice').classList.toggle('notice--loading', state === 'loading');
  byId('retry').hidden = state !== 'error';
}

/** 1. Загрузка. Вызывается перед первой попыткой чтения JSON и перед повтором. */
function renderLoading() {
  byId('message').textContent = 'Загружаем результаты…';
  showState('loading');
}

/** 2. Ошибка. Показываем причину и даём возможность запросить данные повторно. */
function renderError(message) {
  byId('message').textContent = 'Не удалось загрузить результаты. ' + message;
  showState('error');
}

/** 3. Нет данных. Различаем пустой семестр и отсутствие совпадений при фильтрации. */
function renderEmpty(semester, total) {
  const message =
    total === 0
      ? 'За ' + semester + ' семестр пока нет результатов. Выберите другой семестр.'
      : 'По этим условиям дисциплин нет. Измените поиск или сбросьте фильтры.';
  // Сводка остаётся полезной, когда в семестре есть записи, но фильтр скрыл все строки.
  byId('summary').hidden = total === 0;
  byId('rows').replaceChildren();
  byId('table').hidden = true;
  byId('empty').textContent = message;
  byId('empty').hidden = false;
  byId('result-info').textContent = message;
  showState('empty');
}

// Обновляем карточки по всему выбранному семестру до применения фильтров ведомости.
function updateSummary(stats, total) {
  // Ключ в summary появляется только для семестра с валидными строками, поэтому total
  // здесь больше нуля. Доля учитывает и числовые оценки, и сданные зачёты.
  const passed = stats.passedRecords.length;
  const percent = Math.round((passed / total) * 100);
  // null означает отсутствие числовых оценок от 3 до 5. Даже если все дисциплины имеют долги,
  // записи семестра остаются в таблице.
  byId('average').textContent =
    stats.averageGrade === null ? '—' : number.format(stats.averageGrade);
  byId('scale').hidden = stats.averageGrade === null;
  byId('basis').hidden = stats.averageGrade !== null;
  byId('count').textContent = passed + ' из ' + total;
  byId('debt').textContent = 'Задолженности: ' + (total - passed);
  byId('meter').setAttribute('aria-valuenow', percent);
  byId('fill').style.width = percent + '%';
  byId('percentage').textContent = percent + '%';
}

// Возвращаем строки для экрана. Исходная выгрузка остаётся в памяти в прежнем порядке.
function selectVisibleRows(rows) {
  // Форма даёт текущие значения радиокнопок и списков. Поиск находится вне формы, поэтому его
  // читаем отдельно.
  const filters = new FormData(form);
  const query = normalizeText(byId('query').value);
  // Все четыре условия соединены через &&. Пустой фильтр пропускает любое значение. Числовую
  // оценку для сравнения переводим в строку, потому что FormData возвращает текст.
  const visible = rows.filter((record) => {
    const status = isDebt(record) ? 'debt' : 'passed';
    return (
      normalizeText(record.discipline).includes(query) &&
      (!filters.get('control') || normalizeText(controlName(record)) === filters.get('control')) &&
      (!filters.get('grade') || String(record.grade) === filters.get('grade')) &&
      (!filters.get('status') || status === filters.get('status'))
    );
  });
  // filter() создал отдельный массив visible. Его можно сортировать на месте, сохраняя исходный
  // порядок records для варианта «Как в ведомости».
  const sort = byId('sort').value;
  if (sort) {
    const direction = sort === 'asc' ? 1 : -1;
    visible.sort((a, b) => direction * alphabet.compare(a.discipline.trim(), b.discipline.trim()));
  }
  return visible;
}

// Ссылка указывает на локальный файл текущей выборки. Освобождаем предыдущий Blob
// при смене фильтров или переходе в пустое состояние.
const exportLink = byId('export-csv');
function clearExport() {
  if (exportLink.hasAttribute('href')) URL.revokeObjectURL(exportLink.href);
  exportLink.removeAttribute('href');
  exportLink.hidden = true;
}

function csvCell(value) {
  // Кавычки защищают разделители и переносы строк; начальный апостроф подавляет
  // интерпретацию текста как формулы в табличных редакторах.
  const text = String(value);
  const safeText = /^[\s]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}

function prepareExport(semester, visible) {
  clearExport();
  const lines = [['Семестр', 'Дисциплина', 'Форма контроля', 'Оценка']];
  for (const record of visible) {
    lines.push([
      semester,
      record.discipline.trim(),
      controlName(record),
      normalizeGrade(record.grade)
    ]);
  }
  // UTF-8 с BOM, точка с запятой и CRLF подходят для русскоязычного Excel.
  const csv = lines.map((cells) => cells.map(csvCell).join(';')).join('\r\n') + '\r\n';
  const file = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  exportLink.download = 'DeepTalk-semester-' + semester + '.csv';
  exportLink.href = URL.createObjectURL(file);
  exportLink.hidden = false;
}

/** 4. Успех. Собираем ведомость выбранного семестра из всех подходящих записей. */
function renderGrades() {
  // select возвращает строку, тогда как номера в проверенной выгрузке — числа.
  const semester = Number(byId('semester').value);
  const rows = records.filter((record) => record.semester === semester);
  if (rows.length === 0) {
    renderEmpty(semester, 0);
    return;
  }
  updateSummary(summary[semester], rows.length);
  const visible = selectVisibleRows(rows);
  if (visible.length === 0) {
    renderEmpty(semester, rows.length);
    return;
  }

  // Как в примере со списком заказов, проходим по каждой записи. row() создаёт
  // ячейки через createElement и textContent, включая зачёты и задолженности.
  // Сначала собираем все строки вне таблицы, затем за один раз заменяем старое содержимое.
  const fragment = document.createDocumentFragment();
  for (const record of visible) {
    fragment.append(row(record));
  }
  byId('rows').replaceChildren(fragment);
  byId('summary').hidden = false;
  byId('table').hidden = false;
  byId('empty').hidden = true;
  byId('result-info').textContent = 'Показано дисциплин: ' + visible.length + ' из ' + rows.length;
  prepareExport(semester, visible);
  showState('success');
}

// Общая точка входа для старта и кнопки повтора: чтение, проверка и подготовка данных.
async function load() {
  renderLoading();
  try {
    // В автономном HTML сборщик помещает JSON в элемент embedded-grades. У серверной страницы
    // такого элемента нет: fetchGrades() получает файл по HTTP. Далее обе версии используют
    // общий код.
    const embedded = byId('embedded-grades');
    const data = embedded ? JSON.parse(embedded.textContent) : await fetchGrades();
    if (
      // Проверяем структуру всей выгрузки до обращения к записям. Некорректный ID или отсутствие
      // массива переводят страницу в состояние ошибки.
      typeof data?.student_id !== 'string' ||
      !data.student_id.trim() ||
      !Array.isArray(data.records)
    ) {
      throw new Error('Выгрузка не соответствует формату');
    }
    // Повреждённые строки пропускаем по отдельности. Сводку строим один раз на успешную загрузку
    // и переиспользуем при переключении периода или фильтра.
    records = data.records.filter(isValidRecord);
    summary = buildSemestersSummary(records, displayDigits);
    // Периоды 1–5 доступны даже при пустом семестре. Дополнительные семестры из выгрузки
    // добавляются через Set без повторов и сортируются по числовому значению.
    const periods = new Set([1, 2, 3, 4, 5, ...records.map((record) => record.semester)]);
    byId('semester').replaceChildren(
      ...[...periods].sort((a, b) => a - b).map((n) => new Option(n + ' семестр', n))
    );
    // Map хранит для каждой формы контроля ключ для сравнения и подпись для показа. Так, разные
    // регистры одного названия не создают дублирующих пунктов.
    const controls = new Map();
    for (const record of records) {
      const caption = controlName(record);
      if (caption) controls.set(normalizeText(caption), caption);
    }
    byId('control').replaceChildren(
      new Option('Все', ''),
      ...[...controls].map(([value, caption]) => new Option(caption, value))
    );
    // После подготовки списков выводим только идентификатор обучающегося, строим первый экран и
    // показываем рабочую область.
    byId('student').textContent = data.student_id.trim();
    renderGrades();
  } catch (error) {
    // Ошибки сети, ответа HTTP и структуры JSON сходятся в одно состояние.
    // Браузер может вернуть техническое сообщение со фрагментом JSON;
    // при синтаксической ошибке выводим только понятное описание причины.
    let message = 'Проверьте доступность файла оценок.';
    if (error instanceof SyntaxError) message = 'Файл содержит некорректный JSON.';
    else if (error instanceof Error && !(error instanceof TypeError)) message = error.message;
    renderError(message);
  }
}

// fetch() может завершиться успешно и при HTTP 404. Проверяем response.ok до разбора JSON;
// cache: no-store позволяет при повторе получить исправленный файл.
async function fetchGrades() {
  const response = await fetch('/data/grades.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

// Сначала используем API буфера обмена. Если браузер ограничивает его, например при локальном
// открытии файла, пытаемся скопировать выделенный текст резервным способом.
async function copyId() {
  const value = byId('student').textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(byId('student'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      copied = document.execCommand('copy');
    } catch {
      /* ID остаётся выделенным для ручного копирования. */
    }
    if (copied) selection.removeAllRanges();
  }
  byId('feedback').textContent = copied ? 'Скопировано' : 'ID выделен. Скопируйте его вручную.';
  byId('copy').textContent = copied ? '✓' : '⧉';
  // При повторном щелчке отменяем прежний таймер, иначе сообщение о новом копировании могло бы
  // исчезнуть раньше времени.
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    byId('feedback').textContent = '';
    byId('copy').textContent = '⧉';
  }, 2400);
}

// Ключи совпадают с фрагментами ссылок в подвале. Каждое значение содержит заголовок и текст
// документа учебного прототипа.
const documents = {
  privacy: [
    'Политика конфиденциальности',
    'В учебном прототипе используются синтетический ID студента и демонстрационные результаты. Фильтрация и поиск выполняются в браузере. Страница не запрашивает имя, почту или номер зачётной книжки.'
  ],
  terms: [
    'Пользовательское соглашение',
    'Это демонстрационный кабинет DeepTalk для хакатона. Данные и расчёты предназначены для знакомства с прототипом. Результаты не являются официальной ведомостью.'
  ],
  cookies: [
    'Политика использования cookies',
    'Код прототипа не устанавливает cookies и не подключает аналитические сервисы. Выбранные фильтры хранятся в памяти открытой страницы и сбрасываются после её перезагрузки.'
  ]
};
document.querySelectorAll('.footer a').forEach((link) =>
  link.addEventListener('click', (event) => {
    // Перехватываем переход по фрагменту и открываем один общий dialog с содержимым выбранного
    // документа.
    event.preventDefault();
    const [title, body] = documents[link.hash.slice(1)];
    byId('document-title').textContent = title;
    byId('document-text').textContent = body;
    byId('document').showModal();
  })
);

// Синхронизируем видимость панели и aria-expanded. При открытии передаём фокус списку, чтобы
// вариант можно было выбрать клавиатурой.
function toggleSort(open) {
  byId('sort-panel').hidden = !open;
  byId('sort-toggle').setAttribute('aria-expanded', String(open));
  if (open) byId('sort').focus();
}
byId('sort-toggle').addEventListener('click', () => toggleSort(byId('sort-panel').hidden));
document.addEventListener('click', (event) => {
  if (!event.target.closest('.sort')) toggleSort(false);
});
// Escape закрывает открытую панель и возвращает фокус кнопке, с которой начался выбор. Щелчок
// вне блока сортировки также закрывает панель.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !byId('sort-panel').hidden) {
    toggleSort(false);
    byId('sort-toggle').focus();
  }
});
// Создаём группы до первой загрузки. У оценки и статуса разные name, поэтому их можно сочетать.
makeSegments('grades', 'grade', [['', 'Все'], ...[2, 3, 4, 5].map((n) => [String(n), String(n)])]);
makeSegments('statuses', 'status', [
  ['', 'Все'],
  ['passed', 'Сдано'],
  ['debt', 'Долг']
]);
byId('retry').addEventListener('click', load);
byId('copy').addEventListener('click', copyId);
// change всплывает от дочерних полей формы. Одной подписки достаточно для семестра, формы
// контроля и обеих групп. Отдельная подписка input запускает поиск сразу при вводе.
form.addEventListener('change', renderGrades);
byId('query').addEventListener('input', renderGrades);
byId('sort').addEventListener('change', () => {
  renderGrades();
  toggleSort(false);
  byId('sort-toggle').focus();
});
// Сбрасываем условия для текущего семестра. Запоминаем период до form.reset(), затем отдельно
// очищаем поиск и сортировку, размещённые за пределами формы.
byId('reset').addEventListener('click', () => {
  const semester = byId('semester').value;
  form.reset();
  byId('semester').value = semester;
  byId('query').value = '';
  byId('sort').value = '';
  renderGrades();
});
// После создания контролов и подключения обработчиков запускаем первоначальную загрузку.
load();
