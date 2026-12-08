/**
 * Проверяет, является ли запись об оценке корректной и полной.
 * Валидная запись:
 * - объект (не null и не массив);
 * - discipline — непустая строка (после trim());
 * - semester — целое положительное число (> 0);
 * - grade — либо целое число от 2 до 5, либо строка "зачёт" / "незачёт" (без учёта регистра и пробелов).
 *
 * @param {unknown} record
 * @returns {boolean}
 */
export function isValidRecord(record) {
  // TODO: реализовать проверку записи
  return false;
}

/**
 * Возвращает true, если валидная запись является академической задолженностью
 * (числовая оценка ниже 3 или статус "незачёт").
 *
 * @param {object} record
 * @returns {boolean}
 */
export function isDebt(record) {
  // TODO: реализовать проверку задолженности
  return false;
}

/**
 * Обрабатывает массив записей за конкретный семестр (базовый уровень):
 * - отбрасывает неполные/повреждённые записи;
 * - исключает задолженности (оценка < 3 или "незачёт");
 * - считает средний балл по числовым оценкам (3, 4, 5), округлённый до 2 знаков после запятой
 *   (если числовых оценок без долгов нет — averageGrade должен быть null).
 *
 * @param {Array} records
 * @param {number} semester
 * @returns {{ semester: number, passedRecords: Array, averageGrade: number | null }}
 */
export function calculateSemesterStats(records, semester) {
  // TODO: реализовать расчёт статистики за семестр
  return {
    semester,
    passedRecords: [],
    averageGrade: null
  };
}

/**
 * Формирует сводку по всем семестрам, присутствующим в валидных записях (продвинутый уровень).
 * Ключи объекта — номера семестров, значения — результат calculateSemesterStats.
 *
 * @param {Array} records
 * @returns {Record<number, { semester: number, passedRecords: Array, averageGrade: number | null }>}
 */
export function buildSemestersSummary(records) {
  // TODO: реализовать сводку по семестрам
  return {};
}
