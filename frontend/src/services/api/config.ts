import { AxiosRequestConfig } from 'axios/index';

// Наш бэкенд работает на порту 3001: порт 3000 на этом компьютере занят другим проектом
// На хостинге адрес сервера задаётся при сборке в REACT_APP_API_ROOT
// (Create React App видит только переменные с приставкой REACT_APP_)
export const BASE_URL = process.env.REACT_APP_API_ROOT || 'http://localhost:3001';

export const DEFAULT_CONFIG: AxiosRequestConfig = {
  baseURL: BASE_URL,
  headers: {
    mode: 'cors',
    cache: 'no-cache',
    credentials: 'same-origin',
    redirect: 'follow',
    referrerPolicy: 'no-referrer',
  },
};
