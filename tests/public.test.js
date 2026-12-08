import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidRecord,
  isDebt,
  calculateSemesterStats,
  buildSemestersSummary
} from '../src/logic.js';

describe('Открытые тесты: валидация и расчёт оценок', () => {
  it('корректно распознаёт валидные и неполные записи (isValidRecord)', () => {
    assert.equal(isValidRecord({ semester: 1, discipline: 'Программирование', grade: 5 }), true);
    assert.equal(isValidRecord({ semester: 1, discipline: 'Физкультура', grade: 'зачёт' }), true);
    assert.equal(isValidRecord({ semester: 1, discipline: 'Иностранный язык', grade: null }), false);
    assert.equal(isValidRecord({ semester: 1, discipline: '', grade: 4 }), false);
    assert.equal(isValidRecord(null), false);
  });

  it('корректно определяет академическую задолженность (isDebt)', () => {
    assert.equal(isDebt({ semester: 1, discipline: 'Матан', grade: 2 }), true);
    assert.equal(isDebt({ semester: 1, discipline: 'Физра', grade: 'незачёт' }), true);
    assert.equal(isDebt({ semester: 1, discipline: 'DevOps', grade: 3 }), false);
    assert.equal(isDebt({ semester: 1, discipline: 'Frontend', grade: 'зачёт' }), false);
  });

  it('считает средний балл за семестр без учёта долгов и битых строк', () => {
    const sample = [
      { semester: 1, discipline: 'Программирование', grade: 5 },
      { semester: 1, discipline: 'DevOps', grade: 4 },
      { semester: 1, discipline: 'Frontend', grade: 'зачёт' },
      { semester: 1, discipline: 'Матан', grade: 2 },
      { semester: 1, discipline: '', grade: 5 },
      { semester: 2, discipline: 'Базы данных', grade: 3 }
    ];

    const res = calculateSemesterStats(sample, 1);
    assert.equal(res.semester, 1);
    assert.equal(res.passedRecords.length, 3);
    assert.equal(res.averageGrade, 4.5);
  });

  it('возвращает averageGrade: null, если в семестре нет положительных числовых оценок', () => {
    const sample = [
      { semester: 4, discipline: 'ОС', grade: 2 },
      { semester: 4, discipline: 'Сети', grade: 'незачёт' }
    ];

    const res = calculateSemesterStats(sample, 4);
    assert.equal(res.passedRecords.length, 0);
    assert.equal(res.averageGrade, null);
  });

  it('формирует сводку по всем семестрам (buildSemestersSummary)', () => {
    const sample = [
      { semester: 1, discipline: 'Программирование', grade: 5 },
      { semester: 2, discipline: 'Базы данных', grade: 4 }
    ];

    const summary = buildSemestersSummary(sample);
    assert.equal(summary[1].averageGrade, 5);
    assert.equal(summary[2].averageGrade, 4);
  });
});
