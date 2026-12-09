import { AxiosRequestConfig } from 'axios/index';

// Наш бэкенд работает на порту 3001: порт 3000 на этом компьютере занят другим проектом
export const BASE_URL = process.env.API_ROOT || 'http://localhost:3001';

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
