/** Сохраняет числовые оценки числами и приводит текстовые статусы к единому виду. */
export function normalizeGrade(grade) {
  // создаём функцию нормализации оценки
  return typeof grade === 'string' ? grade.trim().toLowerCase() : grade;
  // если оценка — строка: убираем пробелы по краям и делаем буквы строчными;
  // если число — возвращаем без изменений
}

/**
 * Проверяет дисциплину, положительный целый семестр и оценку по шкале кейса.
 * @param {unknown} record // на вход может прийти любое значение
 * @returns {boolean} // ответ будет либо true, либо false
 */
export function isValidRecord(record) {
  // создаём функцию проверки записи
  if (!record || typeof record !== 'object' || Array.isArray(record)) return false;
  // record должен быть обычным объектом: не null, не массив, не примитив (число, строка, boolean, функция).
  // Всё остальное — не запись, возвращаем false

  const { semester, discipline } = record; // достаём из записи semester и discipline
  if (!Number.isInteger(semester) || semester <= 0) return false;
  // semester должен быть целым числом больше нуля, иначе false
  if (typeof discipline !== 'string' || discipline.trim() === '') return false;
  // discipline должна быть текстом и не пустой (пробелы не считаются), иначе false

  const grade = normalizeGrade(record.grade); // приводим оценку к единому виду
  return (
    // начало проверки оценки
    (Number.isInteger(grade) && grade >= 2 && grade <= 5) || // целое число от 2 до 5
    grade === 'зачёт' || // или "зачёт"
    grade === 'незачёт' // или "незачёт"
  ); // конец проверки
}

/**
 * Определяет задолженность для валидной записи.
 * @param {object} record // на вход приходит запись
 * @returns {boolean} // ответ будет либо true, либо false
 */
export function isDebt(record) {
  // функция проверки долга
  const grade = normalizeGrade(record?.grade); // берём оценку (безопасно, если записи нет)
  return grade === 2 || grade === 'незачёт'; // долг — это двойка или незачёт
}

// функция считает итоги по одному семестру;
// fractionDigits — до скольких знаков округлять средний балл (число, не формат строки)
function summarize(semester, validRecords, fractionDigits = 2) {
  const passedRecords = validRecords.filter((record) => !isDebt(record));
  // оставляем только сданные дисциплины, долги выбрасываем

  let sum = 0; // накопление суммы числовых оценок
  let count = 0; // количество числовых оценок
  for (const { grade } of passedRecords) {
    // проходим по каждой сданной дисциплине и берём её оценку
    if (typeof grade === 'number') {
      // если оценка — число...
      sum += grade; // ...добавляем её к сумме
      count++; // ...и увеличиваем счётчик
    }
  }
  // «Зачёт» остаётся в passedRecords, но не участвует в расчёте среднего балла:
  // в сумму и count попадают только числовые оценки.
  const scale = 10 ** fractionDigits; // множитель для округления: при fractionDigits=2 это 100
  const averageGrade = count === 0 ? null : Math.round((sum * scale) / count) / scale;
  // если чисел нет — null, иначе округляем среднее до fractionDigits знаков
  // (например, при scale=10: 4.46 -> 4.5). Лишние нули в числе не сохраняются.
  return { semester, passedRecords, averageGrade };
  // возвращаем номер семестра, список сданных и средний балл (число)
}

/**
 * Возвращает сданные дисциплины и средний балл за выбранный семестр.
 * Если числовых оценок нет (только зачёты или пусто), средний равен null.
 * @param {Array} records // список всех записей
 * @param {number} semester // номер нужного семестра
 * @returns {{ semester: number, passedRecords: Array, averageGrade: number | null }}
 */
export function calculateSemesterStats(records, semester) {
  // функция подсчёта за один семестр
  const rows = Array.isArray(records) // если на вход пришёл массив...
    ? records.filter((record) => isValidRecord(record) && record.semester === semester) // ...оставляем валидные записи нужного семестра
    : []; // если не массив — берём пустой список
  return summarize(semester, rows); // считаем итоги (точность по умолчанию — 2 знака)
}

/**
 * Группирует валидные записи по семестрам, включая периоды только с долгами.
 * @param {Array} records // список всех записей
 * @param {number} [fractionDigits=2] // до скольких знаков округлять средний балл (число, не строка)
 * @returns {Record<number, { semester: number, passedRecords: Array, averageGrade: number | null }>}
 */
export function buildSemestersSummary(records, fractionDigits = 2) {
  // функция сводки по всем семестрам
  const groups = new Map(); // корзины: каждая корзина — один семестр
  for (const record of Array.isArray(records) ? records : []) {
    // проходим по всем записям (не массив — пустой список)
    if (!isValidRecord(record)) continue; // неправильную запись пропускаем
    if (!groups.has(record.semester)) groups.set(record.semester, []); // если корзины для семестра нет — создаём
    groups.get(record.semester).push(record); // кладём запись в корзину её семестра
  }

  const summary = {}; // итоговый результат
  for (const [semester, rows] of groups) {
    // проходим по каждому семестру
    summary[semester] = summarize(semester, rows, fractionDigits); // считаем итоги с нужной точностью и кладём в результат
  }
  return summary; // возвращаем готовую сводку
}
