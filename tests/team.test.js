import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidRecord, calculateSemesterStats } from '../src/logic.js';

describe('Модульные тесты команды', () => {
  it('пример теста: отклоняет запись без указания семестра', () => {
    assert.equal(isValidRecord({ discipline: 'История', grade: 4 }), false);
  });

  // TODO: добавьте минимум 3 собственных теста для проверки новых граничных случаев
  // (например: пробелы вокруг строки ' зачёт ', оценки вне шкалы 0 и 6, отрицательный семестр)
});
