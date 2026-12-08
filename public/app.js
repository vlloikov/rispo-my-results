const DATA_URL = '/data/grades.json';

async function init() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    // TODO:
    // 1. Отобразите только student_id (без персональных данных).
    // 2. Реализуйте переключатель семестров и фильтрацию оценок.
    // 3. Реализуйте три состояния интерфейса: Загрузка, Ошибка, Нет данных.
    console.log('Данные загружены:', data);
  } catch (error) {
    // TODO: отобразите состояние «Ошибка» в интерфейсе
    console.error('Ошибка загрузки:', error);
  }
}

init();
