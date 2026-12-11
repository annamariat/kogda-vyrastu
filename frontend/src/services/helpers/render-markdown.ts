import { Marked } from 'marked';

const escapeHtml = (text: string) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Свой экземпляр marked с нашими настройками
const markdown = new Marked({
  gfm: true,
  breaks: true,
  async: false,
  renderer: {
    // HTML, написанный автором, показываем как текст, а не выполняем
    html: ({ text }) => escapeHtml(text),
  },
});

// Теги, которые разрешаем в тексте статьи. Всё остальное выбрасываем
const ALLOWED_TAGS = new Set([
  'P', 'BR', 'HR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'STRONG', 'B', 'EM', 'I', 'U', 'DEL', 'S', 'CODE', 'PRE', 'BLOCKQUOTE',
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

// В Markdown нет подчёркивания, поэтому договоримся: ++текст++ — подчёркнутый.
// Ищем такие места в обычном тексте (но не внутри кода) и оборачиваем в <u>
const UNDERLINE = /\+\+([^+\n]+?)\+\+/g;

const addUnderline = (root: Element) => {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode as Text);
  }
  textNodes.forEach((node) => {
    const text = node.data;
    if (!text.includes('++') || node.parentElement?.closest('code, pre')) {
      return;
    }
    const parts = text.split(UNDERLINE);
    if (parts.length === 1) return;
    const fragment = root.ownerDocument.createDocumentFragment();
    // После split нечётные элементы — то, что было между ++ и ++
    parts.forEach((part, index) => {
      if (index % 2 === 1) {
        const u = root.ownerDocument.createElement('u');
        u.textContent = part;
        fragment.appendChild(u);
      } else if (part) {
        fragment.appendChild(root.ownerDocument.createTextNode(part));
      }
    });
    node.replaceWith(fragment);
  });
};

/**
  * Превращает текст в Markdown в безопасный HTML.
  * 1) marked делает из разметки HTML (свой HTML автора экранируется);
  *    в новых версиях marked это делает наш renderer.html выше;
  * 2) браузер разбирает результат, и мы оставляем только разрешённое.
*/
const renderMarkdown = (text: string): string => {
  const html = markdown.parse(text || '') as string;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) {
    return '';
  }
  cleanNode(root);
  addUnderline(root);
  return root.innerHTML;
};

export default renderMarkdown;
