import { FC, useEffect } from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { mobileViewThreshold, tabletBreakpoint } from '../constants';
import { get as getTokens } from '../services/auth';
import { useDispatch } from '../services/hooks';
import { clearViewFeed } from '../store';
import { getPrivateFeedThunk, getUserThunk } from '../thunks';
import { HeaderTwoText } from '../ui-lib';
import { FeedRibbon } from '../widgets';
import SubscriptionTags from '../widgets/subscription-tags';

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

/**
  * Страница «Мои подписки»: статьи авторов и тегов,
  * на которые подписан вошедший пользователь. Свежие — сверху.
*/
const Subscriptions: FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    // Ленту подписок видит только вошедший пользователь
    if (!getTokens().accessToken) {
      navigate('/login');
      return undefined;
    }
    // Лента общая для всех страниц, поэтому сначала очищаем её,
    // а при уходе со страницы — очищаем снова
    dispatch(clearViewFeed());
    dispatch(getPrivateFeedThunk({}));
    // Обновляем данные пользователя: в них список тегов, на которые он подписан
    dispatch(getUserThunk());
    return () => {
      dispatch(clearViewFeed());
    };
  }, [dispatch, navigate]);

  return (
    <Page>
      <Column>
        <HeaderTwoText>
          <FormattedMessage id='mySubscriptions' />
        </HeaderTwoText>
        <SubscriptionTags />
        <FeedRibbon isPrivate />
      </Column>
    </Page>
  );
};

export default Subscriptions;
