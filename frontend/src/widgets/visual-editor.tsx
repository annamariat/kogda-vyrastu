import {
  FC, useEffect, useRef,
} from 'react';
import { useIntl } from 'react-intl';
import styled from 'styled-components';
import {
  defaultValueCtx, Editor, editorViewCtx, rootCtx,
} from '@milkdown/core';
import {
  commonmark,
  createCodeBlockCommand,
  toggleEmphasisCommand,
  toggleLinkCommand,
  toggleStrongCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/preset-commonmark';
import { history } from '@milkdown/plugin-history';
import { listener, listenerCtx } from '@milkdown/plugin-listener';
import { callCommand } from '@milkdown/utils';
import { Bar, ToolButton } from './markdown-toolbar';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

// Поле редактора оформляем так же, как статью, чтобы «что видишь, то и получишь»
const Field = styled.div`
  min-height: 300px;
  padding: 12px 16px;
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.secondaryText};
  color: ${({ theme }) => theme.primaryText};
  font-family: ${({ theme: { text18: { family } } }) => family};
  font-size: ${({ theme: { text18: { size } } }) => size}px;
  line-height: ${({ theme: { text18: { height } } }) => height}px;
  cursor: text;

  & .ProseMirror {
    min-height: 276px;
    outline: none;
    white-space: pre-wrap;
    word-wrap: break-word;
  }
  & .ProseMirror p { margin: 0 0 12px; }
  & .ProseMirror h1, & .ProseMirror h2, & .ProseMirror h3 { margin: 16px 0 8px; }
  & .ProseMirror ul, & .ProseMirror ol { margin: 0 0 12px; padding-left: 24px; }
  & .ProseMirror blockquote {
    margin: 0 0 12px;
    padding: 8px 16px;
    border-left: 4px solid ${({ theme }) => theme.secondaryText};
    border-radius: 0 8px 8px 0;
    background: ${({ theme }) => theme.dividerColor};
  }
  & .ProseMirror pre {
    padding: 12px;
    border-radius: 8px;
    background: ${({ theme }) => theme.dividerColor};
    white-space: pre-wrap;
  }
  & .ProseMirror a { color: ${({ theme }) => theme.button.blue.default}; }
`;

type TVisualEditorProps = {
  // Текст на момент открытия редактора
  value: string;
  onChange: (value: string) => void;
};

/**
  * Визуальный редактор (WYSIWYG) на Milkdown: текст сразу выглядит
  * оформленным, а в статью сохраняется обычный Markdown. Показывает
  * статью по-прежнему наш renderMarkdown, поэтому защита от вредного
  * кода не меняется. Файл загружается отдельно (React.lazy),
  * только когда редактор включён.
*/
const VisualEditor: FC<TVisualEditorProps> = ({ value, onChange }) => {
  const intl = useIntl();
  const rootRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  // Свежий обработчик без пересоздания редактора
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // Начальный текст нужен только при создании редактора
  const initialValue = useRef(value);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let isCancelled = false;

    const create = async () => {
      const editor = await Editor.make()
        .config((ctx) => {
          ctx.set(rootCtx, root);
          ctx.set(defaultValueCtx, initialValue.current);
          ctx.get(listenerCtx).markdownUpdated((_, markdown, prevMarkdown) => {
            if (markdown !== prevMarkdown) onChangeRef.current(markdown);
          });
        })
        .use(commonmark)
        .use(history)
        .use(listener)
        .create();
      // Пользователь успел закрыть редактор, пока он создавался
      if (isCancelled) {
        await editor.destroy();
        return;
      }
      editorRef.current = editor;
    };
    create().catch(() => {});

    return () => {
      isCancelled = true;
      editorRef.current?.destroy().catch(() => {});
      editorRef.current = null;
    };
  }, []);

  const run = (action: (editor: Editor) => void) => {
    const editor = editorRef.current;
    if (!editor) return;
    action(editor);
    editor.action((ctx) => ctx.get(editorViewCtx).focus());
  };

  const addLink = () => {
    // Простое окно для адреса ссылки — без отдельной формы
    // eslint-disable-next-line no-alert
    const href = window.prompt(intl.formatMessage({ id: 'linkPrompt' }), 'https://');
    if (!href || href === 'https://') return;
    run((editor) => editor.action(callCommand(toggleLinkCommand.key, { href })));
  };

  const tools = [
    { hint: 'mdHeading', label: 'H', onClick: () => run((e) => e.action(callCommand(wrapInHeadingCommand.key, 2))) },
    { hint: 'mdBold', label: <b>Ж</b>, onClick: () => run((e) => e.action(callCommand(toggleStrongCommand.key))) },
    { hint: 'mdItalic', label: <i>К</i>, onClick: () => run((e) => e.action(callCommand(toggleEmphasisCommand.key))) },
    { hint: 'mdLink', label: '🔗', onClick: addLink },
    { hint: 'mdBulletList', label: '•', onClick: () => run((e) => e.action(callCommand(wrapInBulletListCommand.key))) },
    { hint: 'mdNumberList', label: '1.', onClick: () => run((e) => e.action(callCommand(wrapInOrderedListCommand.key))) },
    { hint: 'mdQuote', label: '❝', onClick: () => run((e) => e.action(callCommand(wrapInBlockquoteCommand.key))) },
    { hint: 'mdCode', label: '</>', onClick: () => run((e) => e.action(callCommand(createCodeBlockCommand.key))) },
  ];

  return (
    <Wrapper>
      <Bar>
        {tools.map((tool) => {
          const hint = intl.formatMessage({ id: tool.hint });
          return (
            <ToolButton
              key={tool.hint}
              type='button'
              title={hint}
              aria-label={hint}
              // Не забираем фокус у текста, чтобы выделение не пропало
              onMouseDown={(evt) => evt.preventDefault()}
              onClick={tool.onClick}>
              {tool.label}
            </ToolButton>
          );
        })}
      </Bar>
      <Field ref={rootRef} />
    </Wrapper>
  );
};

export default VisualEditor;
