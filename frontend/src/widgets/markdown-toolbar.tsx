import { FC, RefObject } from 'react';
import { useIntl } from 'react-intl';
import styled from 'styled-components';

export const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: -12px;
`;

export const ToolButton = styled.button`
  min-width: 36px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid ${({ theme }) => theme.dividerColor};
  border-radius: 6px;
  background: ${({ theme }) => theme.bgPrimary};
  color: ${({ theme }) => theme.primaryText};
  cursor: pointer;
  font-size: 15px;

  &:hover { border-color: ${({ theme }) => theme.secondaryText}; }
  &:disabled { opacity: 0.5; cursor: default; }
`;

type TTool = {
  // Ключ подсказки в словаре
  hint: string;
  // Что написано на кнопке
  label: JSX.Element | string;
  // Как оформить выделенный текст
  apply: (selected: string) => { text: string; select: [number, number] };
  // Список, цитата и код должны начинаться с новой строки
  isBlock?: boolean;
};

// Обернуть выделение: **текст**. Если ничего не выделено — подставляем образец
const wrap = (before: string, after: string, sample: string) => (selected: string) => {
  const inner = selected || sample;
  return {
    text: `${before}${inner}${after}`,
    select: [before.length, before.length + inner.length] as [number, number],
  };
};

// Поставить знак в начало каждой строки: «- пункт», «> цитата», «1. пункт»
const prefixLines = (makePrefix: (index: number) => string, sample: string) => (
  selected: string,
) => {
  const lines = (selected || sample).split('\n');
  const text = lines.map((line, index) => `${makePrefix(index)}${line}`).join('\n');
  return { text, select: [0, text.length] as [number, number] };
};

const TOOLS: TTool[] = [
  { hint: 'mdBold', label: <b>Ж</b>, apply: wrap('**', '**', 'жирный текст') },
  { hint: 'mdItalic', label: <i>К</i>, apply: wrap('*', '*', 'курсив') },
  { hint: 'mdUnderline', label: <u>Ч</u>, apply: wrap('++', '++', 'подчёркнутый текст') },
  {
    hint: 'mdLink',
    label: '🔗',
    apply: (selected) => {
      const inner = selected || 'текст ссылки';
      const text = `[${inner}](https://)`;
      // Курсор ставим на адрес, чтобы сразу вписать его
      const start = inner.length + 3;
      return { text, select: [start, start + 'https://'.length] };
    },
  },
  {
    hint: 'mdBulletList', label: '•', apply: prefixLines(() => '- ', 'пункт списка'), isBlock: true,
  },
  {
    hint: 'mdNumberList',
    label: '1.',
    apply: prefixLines((i) => `${i + 1}. `, 'пункт списка'),
    isBlock: true,
  },
  {
    hint: 'mdQuote', label: '❝', apply: prefixLines(() => '> ', 'цитата'), isBlock: true,
  },
  {
    hint: 'mdCode',
    label: '</>',
    apply: (selected) => {
      const inner = selected || 'код';
      // Код — отдельным блоком на своих строках
      return { text: `\`\`\`\n${inner}\n\`\`\`\n`, select: [4, 4 + inner.length] };
    },
    isBlock: true,
  },
];

interface MarkdownToolbarProps {
  // Обёртка, внутри которой лежит поле с текстом статьи
  fieldRef: RefObject<HTMLElement>;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

/**
  * Кнопки разметки над полем текста статьи: выделите текст и нажмите кнопку,
  * вокруг него появятся нужные знаки Markdown.
*/
const MarkdownToolbar: FC<MarkdownToolbarProps> = ({
  fieldRef, value, onChange, disabled,
}) => {
  const intl = useIntl();

  const onTool = (tool: TTool) => {
    const textarea = fieldRef.current?.querySelector('textarea');
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    const result = tool.apply(value.slice(start, end));
    // Перед списком, цитатой и кодом нужна пустая строка,
    // иначе Markdown приклеит их к предыдущему абзацу или блоку
    const before = value.slice(0, start);
    let newLine = '';
    if (tool.isBlock && before.length > 0 && !before.endsWith('\n\n')) {
      newLine = before.endsWith('\n') ? '\n' : '\n\n';
    }
    const from = start + newLine.length;
    onChange(value.slice(0, start) + newLine + result.text + value.slice(end));
    // Когда новый текст окажется в поле, выделяем вставленное
    requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(from + result.select[0], from + result.select[1]);
    });
  };

  return (
    <Bar>
      {TOOLS.map((tool) => {
        const hint = intl.formatMessage({ id: tool.hint });
        return (
          <ToolButton
            key={tool.hint}
            type='button'
            title={hint}
            aria-label={hint}
            disabled={disabled}
            onClick={() => onTool(tool)}>
            {tool.label}
          </ToolButton>
        );
      })}
    </Bar>
  );
};

export default MarkdownToolbar;
