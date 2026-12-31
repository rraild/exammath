function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!isRecord(error) || !isRecord(error.response) || !isRecord(error.response.data))
    return fallback;
  const { detail } = error.response.data;
  if (typeof detail === 'string') return detail || fallback;
  if (!Array.isArray(detail)) return fallback;
  const first: unknown = detail[0];
  return isRecord(first) && typeof first.msg === 'string'
    ? first.msg
    : 'Ошибка валидации данных';
}
