import testImageUrl from './test-image-url';

describe('testImageUrl', () => {
  test.each([
    'https://example.com/cat.png',
    'http://localhost:3001/uploads/abc.webp',
    'https://images.example.com/photo',
  ])('подходит: %s', (url) => {
    expect(testImageUrl(url)).toBe(true);
  });

  test.each([
    '',
    'не ссылка',
    // Проверяем, что опасная ссылка не пройдёт (это строка, а не код)
    // eslint-disable-next-line no-script-url
    'javascript:alert(1)',
    'ftp://example.com/cat.png',
    'data:image/png;base64,AAAA',
  ])('не подходит: %s', (url) => {
    expect(testImageUrl(url)).toBe(false);
  });
});
