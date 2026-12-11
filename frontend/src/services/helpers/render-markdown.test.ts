import renderMarkdown from './render-markdown';

// Превращаем HTML в документ, чтобы проверять теги, а не строки
const render = (text: string) => {
  const root = document.createElement('div');
  root.innerHTML = renderMarkdown(text);
  return root;
};

describe('renderMarkdown: разметка', () => {
  test('жирный, курсив и подчёркнутый', () => {
    const root = render('**жирный** *курсив* ++подчёркнутый++');
    expect(root.querySelector('strong')?.textContent).toBe('жирный');
    expect(root.querySelector('em')?.textContent).toBe('курсив');
    expect(root.querySelector('u')?.textContent).toBe('подчёркнутый');
  });

  test('списки, цитата и код', () => {
    const root = render('1. раз\n2. два\n\n- пункт\n\n> цитата\n\n```\nconst x = 1;\n```');
    expect(root.querySelectorAll('ol li')).toHaveLength(2);
    expect(root.querySelectorAll('ul li')).toHaveLength(1);
    expect(root.querySelector('blockquote')?.textContent).toContain('цитата');
    expect(root.querySelector('pre code')?.textContent).toContain('const x = 1;');
  });

  test('два списка подряд не склеиваются в один', () => {
    // Старая версия marked 0.3 превращала их в один нумерованный список
    const root = render('1. раз\n2. два\n\n- пункт');
    expect(root.querySelectorAll('ol')).toHaveLength(1);
    expect(root.querySelectorAll('ul')).toHaveLength(1);
  });

  test('перенос строки внутри абзаца сохраняется', () => {
    const root = render('первая строка\nвторая строка');
    expect(root.querySelector('br')).not.toBeNull();
  });

  test('внутри кода ++ не превращается в подчёркивание', () => {
    const root = render('```\ni++ + ++j\n```\n\n`a++b++`');
    expect(root.querySelector('u')).toBeNull();
  });

  test('ссылка открывается в новой вкладке', () => {
    const link = render('[Практикум](https://practicum.yandex.ru)').querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://practicum.yandex.ru');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  test('пустой текст — пустой результат', () => {
    expect(renderMarkdown('')).toBe('');
  });
});

describe('renderMarkdown: защита от вредного кода', () => {
  test('HTML автора показывается как текст, а не выполняется', () => {
    const root = render('<img src=x onerror=alert(1)> <script>alert(1)</script>');
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(root.textContent).toContain('<img');
  });

  test('ссылка с javascript: не становится ссылкой', () => {
    const root = render('[плохая](javascript:alert(1))');
    root.querySelectorAll('a').forEach((link) => {
      expect(link.getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
    });
  });

  test('опасный код внутри ++ остаётся текстом', () => {
    const root = render('++<img src=x onerror=alert(1)>++');
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('u')?.textContent).toContain('<img');
  });

  test('у картинки не остаётся обработчиков событий', () => {
    const img = render('![кот](https://example.com/cat.png)').querySelector('img');
    expect(img?.getAttribute('src')).toBe('https://example.com/cat.png');
    expect(Array.from(img?.attributes ?? []).map((attr) => attr.name).sort())
      .toEqual(['alt', 'src']);
  });
});
