import createInstance from './createInstance';

const uploadsAPI = createInstance('/uploads');

/**
  * Отправляет картинку на сервер (как data URL) и возвращает ссылку на неё
*/
export const uploadImage = (data: string) => uploadsAPI
  .post<{ url: string }>('', { data })
  .then(({ data: result }) => result.url);

export default uploadImage;
