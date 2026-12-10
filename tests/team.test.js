import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeGrade,
  isValidRecord,
  isDebt,
  calculateSemesterStats,
  buildSemestersSummary
} from '../src/logic.js';

function record(grade, overrides = {}) {
  return { semester: 1, discipline: 'Тестовая дисциплина', grade, ...overrides };
}

describe(
  'Модульные тесты команды: нормalizeGrade,\n' +
    '  isValidRecord,\n' +
    '  isDebt,\n' +
    '  calculateSemesterStats,\n' +
    '  bализация оценок',
  () => {
    it('удаляет пробелы и нормализует регистр текстовых статусов', () => {
      assert.equal(normalizeGrade('  ЗаЧёТ  '), 'зачёт');
      assert.equal(normalizeGrade('\tНЕЗАЧЁТ\n'), 'незачёт');
    });

    it('сохраняет числовые оценки и не преобразует строки в числа', () => {
      for (const grade of [2, 3, 4, 5]) {
        assert.equal(normalizeGrade(grade), grade);
      }
      assert.equal(normalizeGrade(' 5 '), '5');
    });
  }
);

describe('Модульные тесты команды: валидация записей', () => {
  it('принимает все целые оценки по шкале 2–5', () => {
    for (const grade of [2, 3, 4, 5]) {
      assert.equal(isValidRecord(record(grade)), true, `Оценка: ${grade}`);
    }
  });

  it('принимает текстовые статусы с пробелами и смешанным регистром', () => {
    for (const grade of [' ЗаЧёТ ', '\tНЕЗАЧЁТ\n']) {
      assert.equal(isValidRecord(record(grade)), true, `Статус: ${grade}`);
    }
  });

  it('отклоняет оценки вне шкалы, дробные и неконечные числа', () => {
    for (const grade of [-1, 0, 1, 6, 2.5, 4.5, NaN, Infinity, -Infinity]) {
      assert.equal(isValidRecord(record(grade)), false, `Оценка: ${grade}`);
    }
  });

  it('отклоняет оценки недопустимых типов и неизвестные текстовые статусы', () => {
    for (const grade of ['5', ' 2 ', 'отлично', true, false, undefined, {}, []]) {
      assert.equal(isValidRecord(record(grade)), false);
    }
    assert.equal(isValidRecord({ semester: 1, discipline: 'История' }), false);
  });

  it('отклоняет запись без указания семестра', () => {
    assert.equal(isValidRecord({ discipline: 'История', grade: 4 }), false);
  });

  it('отклоняет некорректные номера семестров', () => {
    for (const semester of [0, -1, 1.5, '3', null, NaN, Infinity, true]) {
      assert.equal(isValidRecord(record(4, { semester })), false, `Семестр: ${semester}`);
    }
  });

  it('отклоняет пробельные и нестроковые названия дисциплин', () => {
    for (const discipline of ['   ', '\t\n', 42, null, undefined, {}]) {
      assert.equal(isValidRecord(record(4, { discipline })), false);
    }
    assert.equal(isValidRecord({ semester: 1, grade: 4 }), false);
    assert.equal(isValidRecord(record(4, { discipline: '  История  ' })), true);
  });

  it('отклоняет массивы, примитивы и пустые объекты', () => {
    for (const value of [[], [record(5)], 'История', 5, true, undefined, {}]) {
      assert.equal(isValidRecord(value), false);
    }
  });
});

describe('Модульные тесты команды: академические задолженности', () => {
  it('распознаёт задолженность независимо от регистра и пробелов', () => {
    assert.equal(isDebt(record(' НЕЗАЧЁТ ')), true);
    assert.equal(isDebt(record('НеЗаЧёТ')), true);
    assert.equal(isDebt(record(' ЗАЧЁТ ')), false);
  });
});

describe('Модульные тесты команды: статистика семестра', () => {
  it('округляет средний балл до двух знаков в обе стороны', () => {
    assert.equal(calculateSemesterStats([record(5), record(5), record(4)], 1).averageGrade, 4.67);
    assert.equal(calculateSemesterStats([record(5), record(4), record(4)], 1).averageGrade, 4.33);
  });

  it('сохраняет зачёты среди сданных дисциплин даже без числовых оценок', () => {
    const passedRecords = [
      record(' зачёт ', { discipline: 'Физкультура' }),
      record('ЗАЧЁТ', { discipline: 'Иностранный язык' })
    ];

    assert.deepEqual(calculateSemesterStats(passedRecords, 1), {
      semester: 1,
      passedRecords,
      averageGrade: null
    });
  });

  it('исключает долги с нормализуемыми статусами и не учитывает зачёт в среднем', () => {
    const passedRecords = [record(3), record(5), record(' ЗАЧЁТ ')];
    const rows = [
      ...passedRecords,
      record(' НЕЗАЧЁТ '),
      record(6),
      record(5, { semester: 2 }),
      record(4, { discipline: '  ' }),
      null,
      [],
      {}
    ];

    assert.deepEqual(calculateSemesterStats(rows, 1), {
      semester: 1,
      passedRecords,
      averageGrade: 4
    });
  });

  it('возвращает пустую статистику для отсутствующего семестра', () => {
    assert.deepEqual(calculateSemesterStats([record(5)], 5), {
      semester: 5,
      passedRecords: [],
      averageGrade: null
    });
  });

  it('безопасно обрабатывает пустой массив и некорректную выгрузку', () => {
    for (const rows of [[], null, undefined, {}, 'не массив']) {
      assert.deepEqual(calculateSemesterStats(rows, 1), {
        semester: 1,
        passedRecords: [],
        averageGrade: null
      });
    }
  });

  it('не изменяет исходный массив и записи при расчёте статистики', () => {
    const rows = Object.freeze([
      Object.freeze(record(5)),
      Object.freeze(record(' ЗАЧЁТ ')),
      Object.freeze(record(2))
    ]);

    assert.deepEqual(calculateSemesterStats(rows, 1), {
      semester: 1,
      passedRecords: [rows[0], rows[1]],
      averageGrade: 5
    });
  });
});

describe('Модульные тесты команды: сводка по семестрам', () => {
  it('группирует несортированные записи с пропусками в номерах семестров', () => {
    const first = record(5, { semester: 1 });
    const thirdA = record(4, { semester: 3, discipline: 'Математика' });
    const thirdB = record(5, { semester: 3, discipline: 'Программирование' });
    const tenth = record(3, { semester: 10 });

    assert.deepEqual(buildSemestersSummary([tenth, thirdA, first, thirdB]), {
      1: { semester: 1, passedRecords: [first], averageGrade: 5 },
      3: { semester: 3, passedRecords: [thirdA, thirdB], averageGrade: 4.5 },
      10: { semester: 10, passedRecords: [tenth], averageGrade: 3 }
    });
  });

  it('сохраняет семестр только с долгами, но исключает семестр без валидных записей', () => {
    const rows = [
      record(2, { semester: 4 }),
      record(' НЕЗАЧЁТ ', { semester: 4 }),
      record(6, { semester: 5 }),
      record(5, { semester: 5, discipline: '  ' })
    ];

    assert.deepEqual(buildSemestersSummary(rows), {
      4: { semester: 4, passedRecords: [], averageGrade: null }
    });
  });

  it('возвращает пустую сводку для пустой или некорректной выгрузки', () => {
    for (const rows of [[], null, undefined, {}, [null, {}, record(6)]]) {
      assert.deepEqual(buildSemestersSummary(rows), {});
    }
  });
});
