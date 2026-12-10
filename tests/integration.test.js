import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSemestersSummary, calculateSemesterStats, isValidRecord } from '../src/logic.js';

const data = JSON.parse(readFileSync(new URL('../data/grades.json', import.meta.url), 'utf8'));

// Ожидаемые значения рассчитаны по предоставленной организаторами выгрузке,
// а не с помощью тестируемых функций.
const expected = [
  { semester: 1, valid: 5, passed: 3, debts: 2, average: 4.5 },
  { semester: 2, valid: 4, passed: 3, debts: 1, average: 3.5 },
  { semester: 3, valid: 5, passed: 4, debts: 1, average: 4.33 },
  { semester: 4, valid: 2, passed: 0, debts: 2, average: null }
];

describe('Интеграционные тесты: исходная выгрузка результатов', () => {
  it('фильтрует некорректные записи и формирует ожидаемую сводку', () => {
    assert.equal(data.records.length, 28);
    const validRecords = data.records.filter(isValidRecord);
    assert.equal(validRecords.length, 16);

    const summary = buildSemestersSummary(data.records);
    assert.deepEqual(Object.keys(summary).map(Number), [1, 2, 3, 4]);

    const actual = Object.values(summary).map(({ semester, passedRecords, averageGrade }) => {
      const valid = validRecords.filter((row) => row.semester === semester).length;
      return {
        semester,
        valid,
        passed: passedRecords.length,
        debts: valid - passedRecords.length,
        average: averageGrade
      };
    });

    assert.deepEqual(actual, expected);
  });

  it('согласует статистику отдельных семестров со сводкой и обрабатывает пустой период', () => {
    const summary = buildSemestersSummary(data.records);

    for (const { semester } of expected) {
      assert.deepEqual(calculateSemesterStats(data.records, semester), summary[semester]);
    }

    assert.deepEqual(calculateSemesterStats(data.records, 5), {
      semester: 5,
      passedRecords: [],
      averageGrade: null
    });
  });
});
