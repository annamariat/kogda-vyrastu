import { FC, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import styled from 'styled-components';
import { Article, ArticleState, setArticleState } from '../services/api/articles';
import { useDispatch } from '../services/hooks';
import { setViewArticle } from '../store';
import { RegularText } from '../ui-lib';
import { BasicNormalButton } from '../ui-lib/buttons';

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.dividerColor};
`;

const ErrorText = styled.span`
  color: ${({ theme }) => theme.markedText};
`;

// Ключ текста: pending → Pending
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// Какие действия доступны в каждом состоянии статьи
const ACTIONS: Record<string, { id: string; to: ArticleState; color: string }[]> = {
  pending: [
    { id: 'moderationApprove', to: 'published', color: 'blue' },
    { id: 'moderationDecline', to: 'declined', color: 'red' },
  ],
  // «Снять с публикации» — статья снова ждёт модерации, а не отклоняется
  published: [{ id: 'moderationUnpublish', to: 'pending', color: 'red' }],
  declined: [{ id: 'moderationApprove', to: 'published', color: 'blue' }],
};

/**
  * Панель модерации на странице статьи — только для администраторов
*/
const ModerationBar: FC<{ article: Article }> = ({ article }) => {
  const dispatch = useDispatch();
  const [isBusy, setBusy] = useState(false);
  const [isFailed, setFailed] = useState(false);
  const state = article.state ?? 'published';

  const onClick = async (to: ArticleState) => {
    setBusy(true);
    setFailed(false);
    try {
      const updated = await setArticleState(article.id, to);
      dispatch(setViewArticle(updated));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Bar>
      <RegularText size='medium' weight={500}>
        <FormattedMessage id={`moderationStatus${capitalize(state)}`} />
      </RegularText>
      {(ACTIONS[state] ?? []).map((action) => (
        <BasicNormalButton
          key={action.id}
          type='button'
          colorScheme={action.color}
          disabled={isBusy}
          onClick={() => { onClick(action.to).catch(() => {}); }}>
          <FormattedMessage id={action.id} />
        </BasicNormalButton>
      ))}
      {isFailed && (
        <ErrorText>
          <FormattedMessage id='moderationFailed' />
        </ErrorText>
      )}
    </Bar>
  );
};

export default ModerationBar;
