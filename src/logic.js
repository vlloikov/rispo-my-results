/** Сохраняет числовые оценки числами и приводит текстовые статусы к единому виду. */
export function normalizeGrade(grade) {
  return typeof grade === 'string' ? grade.trim().toLowerCase() : grade;
}

/**
 * Проверяет дисциплину, положительный целый семестр и оценку по шкале кейса.
 * @param {unknown} record
 * @returns {boolean}
 */
export function isValidRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return false;

  const { semester, discipline } = record;
  if (!Number.isInteger(semester) || semester <= 0) return false;
  if (typeof discipline !== 'string' || discipline.trim() === '') return false;

  const grade = normalizeGrade(record.grade);
  return (
    (Number.isInteger(grade) && grade >= 2 && grade <= 5) ||
    grade === 'зачёт' ||
    grade === 'незачёт'
  );
}

/**
 * Определяет задолженность для валидной записи.
 * @param {object} record
 * @returns {boolean}
 */
export function isDebt(record) {
  const grade = normalizeGrade(record?.grade);
  return grade === 2 || grade === 'незачёт';
}

function summarize(semester, validRecords) {
  const passedRecords = validRecords.filter((record) => !isDebt(record));
  let sum = 0;
  let count = 0;
  for (const { grade } of passedRecords) {
    if (typeof grade === 'number') {
      sum += grade;
      count++;
    }
  }
  // Зачёт остаётся среди сданных дисциплин, но не входит в знаменатель.
  const averageGrade = count === 0 ? null : Number((sum / count).toFixed(2));
  return { semester, passedRecords, averageGrade };
}

/**
 * Возвращает сданные дисциплины и средний балл за выбранный семестр.
 * Если числовых оценок от 3 до 5 нет, средний равен null.
 * @param {Array} records
 * @param {number} semester
 * @returns {{ semester: number, passedRecords: Array, averageGrade: number | null }}
 */
export function calculateSemesterStats(records, semester) {
  const rows = Array.isArray(records)
    ? records.filter((record) => isValidRecord(record) && record.semester === semester)
    : [];
  return summarize(semester, rows);
}

/**
 * Группирует валидные записи по семестрам, включая периоды только с долгами.
 * @param {Array} records
 * @returns {Record<number, { semester: number, passedRecords: Array, averageGrade: number | null }>}
 */
export function buildSemestersSummary(records) {
  const groups = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (!isValidRecord(record)) continue;
    if (!groups.has(record.semester)) groups.set(record.semester, []);
    groups.get(record.semester).push(record);
  }

  const summary = {};
  for (const [semester, rows] of groups) {
    summary[semester] = summarize(semester, rows);
  }
  return summary;
}
