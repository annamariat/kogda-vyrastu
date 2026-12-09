import React, { FC, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import styled from 'styled-components';
import { subscribeToTag, unsubscribeFromTag } from '../services/api/subscriptions';
import { Tag as ITag } from '../services/api/tags';
import { useDispatch, useSelector } from '../services/hooks';
import { clearViewFeed, setUser } from '../store';
import { getPrivateFeedThunk } from '../thunks';
import { HeaderThreeText, RegularText } from '../ui-lib';
import Tag from './tag';

const Wrapper = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TagList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
`;

/**
  * Блок «Теги» на странице подписок.
  * Синий тег — вы на него подписаны. Клик подписывает или отписывает,
  * после чего лента подписок загружается заново.
*/
const SubscriptionTags: FC = () => {
  const dispatch = useDispatch();
  const { tags } = useSelector((state) => state.all);
  const profile = useSelector((state) => state.profile);
  const subscribed = profile.tagsSubscriptions ?? [];
  // Пока запрос идёт, повторные клики не принимаем
  const [isBusy, setBusy] = useState(false);

  const toggleTag = async (e: React.MouseEvent, tag: ITag) => {
    e.preventDefault();
    if (isBusy) return;

    const tagId = String(tag.id);
    const isSubscribed = subscribed.includes(tagId);
    setBusy(true);
    try {
      if (isSubscribed) {
        await unsubscribeFromTag(tagId);
      } else {
        await subscribeToTag(tagId);
      }
      dispatch(setUser({
        ...profile,
        tagsSubscriptions: isSubscribed
          ? subscribed.filter((id) => id !== tagId)
          : [...subscribed, tagId],
      }));
      // Набор статей в ленте изменился — загружаем её с начала
      dispatch(clearViewFeed());
      dispatch(getPrivateFeedThunk({}));
    } finally {
      setBusy(false);
    }
  };

  if (!tags?.length) {
    return null;
  }

  return (
    <Wrapper>
      <HeaderThreeText>
        <FormattedMessage id='subscriptionTags' />
      </HeaderThreeText>
      <RegularText size='medium' weight={400}>
        <FormattedMessage id='subscriptionTagsHint' />
      </RegularText>
      <TagList>
        {tags.map((tag) => (
          <Tag
            key={tag.id}
            tag={tag}
            pointer
            isActive={subscribed.includes(String(tag.id))}
            handleClick={(e, clicked) => { toggleTag(e, clicked).catch(() => {}); }} />
        ))}
      </TagList>
    </Wrapper>
  );
};

export default SubscriptionTags;
