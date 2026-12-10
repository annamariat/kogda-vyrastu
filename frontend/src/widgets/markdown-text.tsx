import { FC, useMemo } from 'react';
import styled from 'styled-components';
import renderMarkdown from '../services/helpers/render-markdown';

const Content = styled.div`
  font-family: ${({ theme: { text18: { family } } }) => family};
  font-size: ${({ theme: { text18: { size } } }) => size}px;
  line-height: ${({ theme: { text18: { height } } }) => height}px;
  font-weight: ${({ theme: { text18: { weight } } }) => weight};
  overflow-wrap: anywhere;

  & > :first-child { margin-top: 0; }
  & > :last-child { margin-bottom: 0; }
  p, ul, ol, blockquote, pre, table { margin: 0 0 16px; }
  h1, h2, h3, h4, h5, h6 { margin: 24px 0 12px; line-height: 1.25; }
  ul, ol { padding-left: 24px; }
  a { color: ${({ theme }) => theme.button.blue.default}; }
  img { max-width: 100%; height: auto; }
  /* Цитата: отступ и выделение фоном */
  blockquote {
    margin-left: 0;
    margin-right: 0;
    padding: 12px 16px;
    border-left: 4px solid ${({ theme }) => theme.button.blue.default};
    border-radius: 0 8px 8px 0;
    background: rgba(0, 0, 0, 0.04);
  }
  blockquote > :last-child { margin-bottom: 0; }
  code {
    font-family: monospace;
    font-size: 0.9em;
    padding: 2px 4px;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.06);
  }
  pre { overflow-x: auto; padding: 12px; border-radius: 8px; background: rgba(0, 0, 0, 0.06); }
  pre code { padding: 0; background: none; }
  table { border-collapse: collapse; }
  th, td { padding: 4px 8px; border: 1px solid rgba(0, 0, 0, 0.15); }

  @media screen and (max-width:768px) {
    font-family: ${({ theme: { text16: { family } } }) => family};
    font-size: ${({ theme: { text16: { size } } }) => size}px;
    line-height: ${({ theme: { text16: { height } } }) => height}px;
    font-weight: ${({ theme: { text16: { weight } } }) => weight};
  }
`;

interface MarkdownTextProps {
  text: string;
}

/**
  * Текст статьи с разметкой Markdown: **жирный**, списки, ссылки, код и т. д.
  * HTML очищается в renderMarkdown, поэтому вставлять его безопасно.
*/
const MarkdownText: FC<MarkdownTextProps> = ({ text }) => {
  const html = useMemo(() => renderMarkdown(text), [text]);
  // eslint-disable-next-line react/no-danger
  return <Content dangerouslySetInnerHTML={{ __html: html }} />;
};

export default MarkdownText;
