import { describe, it, expect } from 'vitest';
import { taskHtml, tableHtml, proxyUrl } from '@/entities/task/model/task-html';
import { apiErrorMessage } from '@/shared/api/error';

describe('Imported tasks', () => {
  it('proxies only the FIPI host', () => {
    expect(proxyUrl('https://ege.fipi.ru/image.png')).toBe('/fipi-proxy/image.png');
    expect(proxyUrl('https://ege.fipi.ru.example/image.png')).toBe(
      'https://ege.fipi.ru.example/image.png',
    );
    expect(taskHtml('[IMG:https://ege.fipi.ru/f.png]')).toContain(
      'src="/fipi-proxy/f.png"',
    );
  });
  it('retains vector geometry and fractions', () => {
    const result = taskHtml('vec(AB) (1/2)');
    expect(result).toContain('polyline');
    expect(result).toContain('border-b');
  });
  it('preserves table headers without accepting scripts or inline handlers', () => {
    const result = tableHtml(
      '<table><thead><tr><th onclick="run()">A</th></tr></thead></table><script>run()</script>',
    );
    expect(result).toContain('<thead>');
    expect(result).toContain('A</th>');
    expect(result).not.toMatch(/script|onclick/);
  });
});

it.each([
  [null, 'fallback'],
  [{}, 'fallback'],
  ['Problem', 'Problem'],
  [[], 'Ошибка валидации данных'],
  [[{ msg: 'Invalid' }], 'Invalid'],
])('formats API detail %j', (detail, expected) => {
  expect(apiErrorMessage({ response: { data: { detail } } }, 'fallback')).toBe(
    expected,
  );
});
