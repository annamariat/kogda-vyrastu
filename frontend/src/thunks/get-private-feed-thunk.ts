import { batch } from 'react-redux';
import { AxiosError } from 'axios';
import {
  privateFeedFailed,
  privateFeedRequested,
  privateFeedSucceeded,
  setViewFeed,
} from '../store';
import { AppThunk } from '../store/store.types';
import { makeErrorObject } from '../services/helpers';
import { TAPIError } from '../services/api.types';
import { ArticlesQueryFilter, getFeed } from '../services/api/articles';

/**
  * Лента подписок. Как и общая лента, грузится порциями:
  * следующая порция начинается после уже загруженных статей
*/
const getPrivateFeedThunk: AppThunk = (
  params: ArticlesQueryFilter,
) => async (dispatch, getState) => {
  try {
    const { view: { feed } } = getState();

    batch(() => {
      dispatch(privateFeedRequested());
    });
    const articles = await getFeed({ offset: (feed ?? []).length, ...params });
    batch(() => {
      dispatch(setViewFeed([...(feed ?? []), ...articles]));
      dispatch(privateFeedSucceeded());
    });
  } catch (error) {
    dispatch(privateFeedFailed(makeErrorObject(error as AxiosError<TAPIError>)));
  }
};

export default getPrivateFeedThunk;
