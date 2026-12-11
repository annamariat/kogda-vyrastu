import config from './config';

/**
  * Адрес базы данных: готовая строка MONGO_URL (облачная MongoDB Atlas)
  * или адрес, собранный из отдельных настроек (своя MongoDB на компьютере).
*/
const getDatabaseUrl = (): string => {
  const {
    url, user, password, host, port, database,
  } = config.get('database');
  if (url) {
    return url;
  }
  return user
    ? `mongodb://${user}:${password}@${host}:${port}/${database}?authSource=admin`
    : `mongodb://${host}:${port}/${database}`;
};

export default getDatabaseUrl;
