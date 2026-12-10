/**
  * Можно ли показать картинку по этой ссылке: подходит любая ссылка http(s).
  * Раньше проверка требовала точку в адресе сайта и расширение файла,
  * поэтому не пропускала localhost (загруженные картинки), WebP
  * и ссылки без расширения.
*/
const testImageUrl = (url: string) : boolean => {
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

export default testImageUrl;
