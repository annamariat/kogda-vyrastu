import { FC } from 'react';
import { FormattedMessage } from 'react-intl';
import styled from 'styled-components';
import { ArticleState } from '../services/api/articles';

// Цвета меток: жёлтая — ждёт проверки, красная — отклонена
const COLORS: Record<string, { bg: string; text: string }> = {
  pending: { bg: '#FFF4D6', text: '#7A5B00' },
  declined: { bg: '#FDE2E1', text: '#9B1C1C' },
};

const Badge = styled.span<{ bg: string; text: string }>`
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 20px;
  background: ${({ bg }) => bg};
  color: ${({ text }) => text};
`;

// Ключ текста: pending → Pending
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/**
  * Метка «На модерации» или «Отклонена».
  * У опубликованной статьи метки нет.
*/
const ArticleStateBadge: FC<{ state: ArticleState | undefined }> = ({ state }) => {
  if (!state || !COLORS[state]) {
    return null;
  }
  return (
    <Badge bg={COLORS[state].bg} text={COLORS[state].text}>
      <FormattedMessage id={`articleState${capitalize(state)}`} />
    </Badge>
  );
};

export default ArticleStateBadge;
