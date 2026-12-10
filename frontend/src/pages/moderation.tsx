import { FC, useEffect } from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { mobileViewThreshold, tabletBreakpoint } from '../constants';
import { ArticlesQueryFilter } from '../services/api/articles';
import { Role } from '../services/api/users';
import { get as getTokens } from '../services/auth';
import { useDispatch, useSelector } from '../services/hooks';
import { clearViewFeed } from '../store';
import { getPublicFeedThunk } from '../thunks';
import { HeaderTwoText, RegularText } from '../ui-lib';
import { FeedRibbon } from '../widgets';

const Page = styled.main`
  display: flex;
  justify-content: center;
  margin: 56px 0 40px;
  position: relative;
  z-index: 10;
`;

const Column = styled.div`
  display: flex;
  flex-direction: column;
  /* Отступы входят в ширину, иначе на планшете страница шире экрана */
  box-sizing: border-box;
  min-width: 0;
  gap: 32px;
  width: 100%;
  max-width: 720px;

  @media screen and (max-width: ${tabletBreakpoint}px) {
    padding: 0 24px;
  }
  @media screen and (max-width: ${mobileViewThreshold}px) {
    padding: 0 20px;
  }
`;

// Статьи, которые ждут проверки
const PENDING: ArticlesQueryFilter = { state: 'pending' };

/**
  * Вкладка «На модерации» — только для администраторов.
  * Отсюда админ открывает статью и одобряет или отклоняет её.
*/
const Moderation: FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { roles, username } = useSelector((state) => state.profile);
  const posts = useSelector((state) => state.view.feed) || [];
  const isLoading = useSelector((state) => state.api.isPublicFeedFetching);
  const isAdmin = roles.includes(Role.Admin);

  useEffect(() => {
    if (!getTokens().accessToken) {
      navigate('/login');
      return undefined;
    }
    // Ждём данные пользователя, чтобы понять, админ ли он
    if (!username) return undefined;
    if (!isAdmin) {
      navigate('/');
      return undefined;
    }
    dispatch(clearViewFeed());
    dispatch(getPublicFeedThunk(PENDING));
    return () => {
      dispatch(clearViewFeed());
    };
  }, [dispatch, navigate, isAdmin, username]);

  if (!isAdmin) {
    return null;
  }

  return (
    <Page>
      <Column>
        <HeaderTwoText>
          <FormattedMessage id='moderation' />
        </HeaderTwoText>
        {!posts.length && !isLoading && (
          <RegularText size='large' weight={500}>
            <FormattedMessage id='moderationEmpty' />
          </RegularText>
        )}
        {posts.length > 0 && <FeedRibbon filters={PENDING} />}
      </Column>
    </Page>
  );
};

export default Moderation;
