import DOMPurify from 'isomorphic-dompurify';
import { formatMath } from '@/lib/math-format';

export function proxyUrl(text: string) {
  return text.replace(/https:\/\/ege\.fipi\.ru(?=\/)/gi, '/fipi-proxy');
}

export function taskHtml(text: string) {
  return DOMPurify.sanitize(proxyUrl(formatMath(text)), {
    ALLOWED_TAGS: ['span', 'img', 'svg', 'line', 'polyline', 'sup', 'sub'],
    ALLOWED_ATTR: [
      'class',
      'src',
      'alt',
      'width',
      'height',
      'viewBox',
      'fill',
      'stroke',
      'stroke-width',
      'points',
      'x1',
      'y1',
      'x2',
      'y2',
    ],
  });
}

export function tableHtml(value: string) {
  if (typeof value !== 'string') return '';
  const html = proxyUrl(value)
    .replace(/<table\b/gi, '<table class="w-full border-collapse text-sm"')
    .replace(/<td\b/gi, '<td class="border border-gray-300 px-3 py-2 text-center"')
    .replace(
      /<th\b/gi,
      '<th class="border border-gray-300 px-3 py-2 text-center bg-indigo-50 font-semibold text-indigo-900"',
    );
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'table',
      'caption',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'img',
      'span',
      'b',
      'i',
      'p',
      'strong',
      'em',
      'sup',
      'sub',
      'br',
    ],
    ALLOWED_ATTR: ['src', 'alt', 'class', 'colspan', 'rowspan', 'width', 'height'],
  });
}
