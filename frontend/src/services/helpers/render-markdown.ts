import markedLib from 'marked';

// Явно указываем, что marked получает строку и возвращает строку
type TMarkedOptions = { gfm?: boolean, breaks?: boolean, sanitize?: boolean };
type TMarked = (src: string, options?: TMarkedOptions) => string;
const marked = markedLib as unknown as TMarked;

// Теги, которые разрешаем в тексте статьи. Всё остальное выбрасываем
const ALLOWED_TAGS = new Set([
  'P', 'BR', 'HR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'STRONG', 'B', 'EM', 'I', 'DEL', 'S', 'CODE', 'PRE', 'BLOCKQUOTE',
  'UL', 'OL', 'LI', 'A', 'IMG', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
]);

// Атрибуты, которые оставляем (остальные, например onclick, удаляем)
const ALLOWED_ATTRS: Record<string, string[]> = {
  A: ['href', 'title'],
  IMG: ['src', 'alt', 'title'],
};

// Ссылки и картинки — только http(s), без javascript: и прочих хитростей
const isSafeUrl = (value: string) => {
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const cleanNode = (node: Element) => {
  Array.from(node.children).forEach((child) => {
    if (!ALLOWED_TAGS.has(child.tagName)) {
      // Незнакомый тег убираем вместе с содержимым
      child.remove();
      return;
    }
    const allowed = ALLOWED_ATTRS[child.tagName] ?? [];
    Array.from(child.attributes).forEach((attr) => {
      const isUrl = attr.name === 'href' || attr.name === 'src';
      if (!allowed.includes(attr.name) || (isUrl && !isSafeUrl(attr.value))) {
        child.removeAttribute(attr.name);
      }
    });
    if (child.tagName === 'A') {
      // Внешние ссылки открываем в новой вкладке и не даём им доступ к нашей
      child.setAttribute('target', '_blank');
      child.setAttribute('rel', 'noopener noreferrer');
    }
    cleanNode(child);
  });
};

/**
  * Превращает текст в Markdown в безопасный HTML.
  * 1) marked делает из разметки HTML (свой HTML автора экранируется);
  * 2) браузер разбирает результат, и мы оставляем только разрешённое.
*/
const renderMarkdown = (text: string): string => {
  const html = marked(text || '', { gfm: true, breaks: true, sanitize: true });
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) {
    return '';
  }
  cleanNode(root);
  return root.innerHTML;
};

export default renderMarkdown;
