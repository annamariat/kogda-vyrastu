import { AxiosError, AxiosResponse } from 'axios';
import { TAPIError } from '../api.types';

const makeErrorObject = (error: AxiosError<TAPIError>) : TAPIError => {
  // Если ответа нет (сеть), data тоже нет — не падаем
  type TResponse = AxiosResponse<TAPIError & { message?: string }> | undefined;
  const data = (error.response as TResponse)?.data;
  const errors = data?.errors;
  let res: TAPIError = { errors: {}, statusCode: error.response?.status || 0 };
  if (errors) {
    res = { ...res, errors };
  } else if (typeof data?.message === 'string') {
    // Наш сервер присылает понятный текст ошибки в поле message
    res = { ...res, errors: { General: data.message } };
  } else if (!errors && !error.response && !!error.request && error.isAxiosError) {
    res = { ...res, errors: { Network: 'experiencing connection or CORS problem(s)' } };
  } else {
    res = { ...res, errors: { General: 'error of unknown nature :(' } };
  }
  return res;
};

export default makeErrorObject;
