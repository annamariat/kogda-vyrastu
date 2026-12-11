/* eslint-disable @typescript-eslint/ban-ts-comment */
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { patch as refreshTokens, Tokens } from './auth-tokens';
import { get, set } from '../auth';
import { BASE_URL, DEFAULT_CONFIG } from './config';

export const authInterceptor = (
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig => {
  const { accessToken } = get();

  if (!accessToken) {
    return config;
  }

  return {
    ...config,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  } as InternalAxiosRequestConfig;
};

// Общий запрос на продление токенов, пока он выполняется
let refreshPromise: Promise<Tokens> | null = null;

const refreshOnce = async (refreshToken: string) => {
  try {
    const newTokens = await refreshTokens(refreshToken);
    set(newTokens);
    return newTokens;
  } finally {
    refreshPromise = null;
  }
};

export const refreshTokenInterceptor = async (error: AxiosError) => {
  const config = error?.config;

  if (!config) {
    return Promise.reject(error);
  }

  // @ts-ignore
  if (error?.response?.status === 401 && !config.sent) {
    // @ts-ignore
    config.sent = true;

    const { refreshToken } = get();

    if (!refreshToken) {
      return Promise.reject(error);
    }

    // Если несколько запросов одновременно получили 401, продлеваем токены
    // один раз и все ждут этот общий результат. Иначе второй запрос придёт
    // со старым refresh-токеном, который сервер уже заменил, и нас выкинет
    if (!refreshPromise) {
      refreshPromise = refreshOnce(refreshToken);
    }
    const tokens = await refreshPromise;

    return axios({
      ...config,
      headers: {
        ...config.headers,
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });
  }

  return Promise.reject(error);
};

export default (path: string) => {
  const instance = axios.create({
    ...DEFAULT_CONFIG,
    baseURL: `${BASE_URL}${path}`,
  });

  instance.interceptors.request.use(authInterceptor);
  instance.interceptors.response.use((response) => response, refreshTokenInterceptor);

  return instance;
};
