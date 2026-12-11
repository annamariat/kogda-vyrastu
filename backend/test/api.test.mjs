/**
  * Автотесты сервера. Запуск из папки backend: npm test
  *
  * Тесты сами запускают отдельную копию сервера на порту 3099
  * с отдельной базой kogdavirastu_test, а в конце удаляют эту базу.
  * Рабочая база kogdavirastu не затрагивается. Нужна запущенная MongoDB.
*/
import { spawn } from 'node:child_process';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3099;
const BASE = `http://localhost:${PORT}`;
const DB_NAME = 'kogdavirastu_test';
const DB_URL = `mongodb://localhost:27017/${DB_NAME}`;

let server;
const uploadedFiles = [];

// ---------- Помощники ----------

const api = async (method, url, token, body) => {
  const response = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: response.status, data };
};

const login = async (email, password) => {
  const { status, data } = await api('POST', '/auth-tokens', null, { email, password });
  assert.equal(status, 200, 'вход должен пройти');
  return data.access_token;
};

const ids = (list) => (Array.isArray(list) ? list.map((item) => item.id ?? item._id) : []);

// Сервер готов, когда отвечает на запрос
const waitForServer = async () => {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`${BASE}/articles`);
      if (response.ok) return;
    } catch { /* ещё запускается */ }
    await new Promise((resolve) => { setTimeout(resolve, 1000); });
  }
  throw new Error('Тестовый сервер не запустился за 60 секунд');
};

// Пользователи для тестов
const alice = {
  username: 'alice', nickname: 'Алиса', email: 'alice@example.com', password: 'Alice-Test-1',
};
const bob = {
  username: 'bob', nickname: 'Bob', email: 'bob@example.com', password: 'Bob-Test-1',
};
let aliceToken;
let bobToken;
let aliceId;
let bobId;

before(async () => {
  // Начинаем с пустой тестовой базы
  await mongoose.connect(DB_URL);
  await mongoose.connection.db.dropDatabase();

  server = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/ts-node/dist/bin.js'), '--transpile-only', 'src/main.ts'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        SERVER_PORT: String(PORT),
        MONGO_HOST: 'localhost',
        MONGO_PORT: '27017',
        MONGO_USER: '',
        MONGO_PASSWORD: '',
        MONGO_DATABASE: DB_NAME,
      },
      stdio: 'ignore',
    },
  );
  await waitForServer();

  // Первый код приглашения кладём в базу сами — приглашать пока некому
  await mongoose.connection.db.collection('invites').insertOne({
    code: 'START001', createdBy: new mongoose.Types.ObjectId(), usedBy: null,
  });
  const created = await api('POST', '/users', null, { ...alice, inviteCode: 'START001' });
  assert.equal(created.status, 201);
  aliceId = created.data._id;
  // Алиса — администратор (так же делает скрипт set-admin)
  await mongoose.connection.db.collection('users')
    .updateOne({ email: alice.email }, { $set: { roles: ['user', 'admin'] } });
  aliceToken = await login(alice.email, alice.password);

  // Боба приглашает Алиса
  const invite = await api('POST', '/invites', aliceToken);
  const createdBob = await api('POST', '/users', null, { ...bob, inviteCode: invite.data.code });
  assert.equal(createdBob.status, 201);
  bobId = createdBob.data._id;
  bobToken = await login(bob.email, bob.password);
});

after(async () => {
  server?.kill();
  await Promise.all(uploadedFiles.map((file) => unlink(file).catch(() => {})));
  // Удаляем только тестовую базу
  if (mongoose.connection.db?.databaseName === DB_NAME) {
    await mongoose.connection.db.dropDatabase();
  }
  await mongoose.disconnect();
});

// ---------- Тесты ----------

describe('Вход', () => {
  test('неверный пароль — 403', async () => {
    const { status } = await api('POST', '/auth-tokens', null, { email: alice.email, password: 'wrong' });
    assert.equal(status, 403);
  });

  test('несуществующий email — тоже 403, а не 500', async () => {
    const { status } = await api('POST', '/auth-tokens', null, { email: 'nobody@example.com', password: 'x' });
    assert.equal(status, 403);
  });
});

describe('Регистрация по приглашениям', () => {
  const newUser = {
    username: 'carol', nickname: 'Carol', email: 'carol@example.com', password: 'Carol-Test-1',
  };

  test('создать приглашение без входа нельзя — 401', async () => {
    assert.equal((await api('POST', '/invites')).status, 401);
  });

  test('без кода и с неверным кодом зарегистрироваться нельзя — 400', async () => {
    assert.equal((await api('POST', '/users', null, newUser)).status, 400);
    const wrong = await api('POST', '/users', null, { ...newUser, inviteCode: 'NOPE1234' });
    assert.equal(wrong.status, 400);
  });

  test('неудачная регистрация не тратит код, а код работает только один раз', async () => {
    const { data } = await api('POST', '/invites', bobToken);
    assert.match(data.code, /^[0-9A-F]{8}$/);

    // email уже занят — регистрация не удалась, код должен остаться свободным
    const busy = await api('POST', '/users', null, { ...newUser, email: alice.email, inviteCode: data.code });
    assert.equal(busy.status, 400);

    const ok = await api('POST', '/users', null, { ...newUser, inviteCode: data.code.toLowerCase() });
    assert.equal(ok.status, 201);
    assert.deepEqual(ok.data.roles, ['user'], 'новый пользователь — не администратор');

    const again = await api('POST', '/users', null, {
      ...newUser, username: 'carol2', email: 'carol2@example.com', inviteCode: data.code,
    });
    assert.equal(again.status, 400);
  });
});

describe('Профиль и права', () => {
  test('чужой профиль менять и удалять нельзя — 403', async () => {
    assert.equal((await api('PATCH', `/users/${aliceId}`, bobToken, { bio: 'взлом' })).status, 403);
    assert.equal((await api('DELETE', `/users/${aliceId}`, bobToken)).status, 403);
  });

  test('роли через профиль не меняются — 400', async () => {
    const { status } = await api('PATCH', `/users/${bobId}`, bobToken, { roles: ['admin'] });
    assert.equal(status, 400);
  });

  test('имя можно написать кириллицей, а опасные символы нельзя', async () => {
    const ok = await api('PATCH', `/users/${bobId}`, bobToken, { nickname: 'Боб Тестов' });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.nickname, 'Боб Тестов');
    assert.equal((await api('PATCH', `/users/${bobId}`, bobToken, { nickname: '<script>' })).status, 400);
    assert.equal((await api('PATCH', `/users/${bobId}`, bobToken, { username: 'bad/name' })).status, 400);
  });

  test('список пользователей видит только администратор', async () => {
    assert.equal((await api('GET', '/users')).status, 401);
    assert.equal((await api('GET', '/users', bobToken)).status, 403);
    const list = await api('GET', '/users', aliceToken);
    assert.equal(list.status, 200);
    assert.ok(list.data.length >= 2);
  });

  test('администратор назначает и снимает админа, но не может поменять себя', async () => {
    assert.equal((await api('PATCH', `/users/${aliceId}/admin`, aliceToken, { isAdmin: false })).status, 400);
    assert.equal((await api('PATCH', `/users/${bobId}/admin`, bobToken, { isAdmin: true })).status, 403);

    const made = await api('PATCH', `/users/${bobId}/admin`, aliceToken, { isAdmin: true });
    assert.ok(made.data.roles.includes('admin'));
    const revoked = await api('PATCH', `/users/${bobId}/admin`, aliceToken, { isAdmin: false });
    assert.deepEqual(revoked.data.roles, ['user']);
  });
});

describe('Премодерация статей', () => {
  let article;

  test('новая статья ждёт модерации и скрыта от гостей', async () => {
    const created = await api('POST', '/articles', bobToken, {
      title: 'Статья Боба', description: 'Описание', body: 'Текст', tags: ['тест'],
    });
    assert.equal(created.status, 201);
    article = created.data;
    assert.equal(article.state, 'pending');

    assert.ok(!ids((await api('GET', '/articles?limit=50')).data).includes(article.id));
    assert.equal((await api('GET', `/articles/slug/${article.slug}`)).status, 404);
    assert.equal((await api('GET', `/articles/${article.id}`)).status, 404);
  });

  test('автор и администратор её видят', async () => {
    assert.equal((await api('GET', `/articles/slug/${article.slug}`, bobToken)).status, 200);
    assert.equal((await api('GET', `/articles/slug/${article.slug}`, aliceToken)).status, 200);
    const mine = await api('GET', '/articles?author=bob&limit=50', bobToken);
    assert.ok(ids(mine.data).includes(article.id));
  });

  test('вкладку «На модерации» видит только администратор', async () => {
    assert.equal((await api('GET', '/articles?state=pending')).status, 401);
    assert.equal((await api('GET', '/articles?state=pending', bobToken)).status, 403);
    const pending = await api('GET', '/articles?state=pending&limit=50', aliceToken);
    assert.ok(ids(pending.data).includes(article.id));
  });

  test('к статье на модерации нельзя оставить комментарий', async () => {
    const { status } = await api('POST', `/articles/${article.id}/comments`, bobToken, { body: 'рано' });
    assert.equal(status, 403);
  });

  test('одобрять может только администратор', async () => {
    assert.equal((await api('PATCH', `/articles/${article.id}/state`, bobToken, { state: 'published' })).status, 403);
    assert.equal((await api('PATCH', `/articles/${article.id}/state`, aliceToken, { state: 'draft' })).status, 400);

    const approved = await api('PATCH', `/articles/${article.id}/state`, aliceToken, { state: 'published' });
    assert.equal(approved.data.state, 'published');
    assert.ok(ids((await api('GET', '/articles?limit=50')).data).includes(article.id));
  });

  test('снятая с публикации статья снова ждёт модерации', async () => {
    const back = await api('PATCH', `/articles/${article.id}/state`, aliceToken, { state: 'pending' });
    assert.equal(back.data.state, 'pending');
    assert.equal((await api('GET', `/articles/slug/${article.slug}`)).status, 404);
  });

  test('отклонённая статья скрыта, но не удалена', async () => {
    await api('PATCH', `/articles/${article.id}/state`, aliceToken, { state: 'declined' });
    assert.equal((await api('GET', `/articles/slug/${article.slug}`)).status, 404);
    const declined = await api('GET', '/articles?state=declined&limit=50', aliceToken);
    assert.ok(ids(declined.data).includes(article.id));
  });

  test('после правки автором статья снова на модерации', async () => {
    await api('PATCH', `/articles/${article.id}/state`, aliceToken, { state: 'published' });
    const edited = await api('PATCH', `/articles/${article.id}`, bobToken, { body: 'Новый текст' });
    assert.equal(edited.status, 200);
    assert.equal(edited.data.state, 'pending');
  });

  test('чужую статью нельзя изменить или удалить', async () => {
    const other = await api('POST', '/articles', aliceToken, { title: 'Статья Алисы', description: 'd', body: 'b' });
    assert.equal((await api('PATCH', `/articles/${other.data.id}`, bobToken, { body: 'x' })).status, 403);
    assert.equal((await api('DELETE', `/articles/${other.data.id}`, bobToken)).status, 403);
  });
});

describe('Комментарии и модерация комментариев', () => {
  test('администратор удаляет чужой комментарий, а повторное удаление — 404', async () => {
    const created = await api('POST', '/articles', bobToken, { title: 'Для комментариев', description: 'd', body: 'b' });
    const articleId = created.data.id;
    await api('PATCH', `/articles/${articleId}/state`, aliceToken, { state: 'published' });

    const comment = await api('POST', `/articles/${articleId}/comments`, bobToken, { body: 'Привет' });
    assert.equal(comment.status, 201);
    const commentId = comment.data.id ?? comment.data._id;

    assert.equal((await api('DELETE', `/articles/${articleId}/comments/${commentId}`, aliceToken)).status, 204);
    assert.equal((await api('DELETE', `/articles/${articleId}/comments/${commentId}`, aliceToken)).status, 404);
  });
});

describe('Лента подписок', () => {
  test('в ленте статьи автора, на которого подписан, и только опубликованные', async () => {
    const published = await api('POST', '/articles', aliceToken, { title: 'Для ленты', description: 'd', body: 'b' });
    await api('PATCH', `/articles/${published.data.id}/state`, aliceToken, { state: 'published' });
    const hidden = await api('POST', '/articles', aliceToken, { title: 'Ещё не одобрена', description: 'd', body: 'b' });

    const subscribed = await api('POST', `/users/subscriptions/user/${aliceId}`, bobToken);
    assert.ok(subscribed.status < 300, `подписка: ${subscribed.status}`);

    const feed = await api('GET', '/articles/feed?limit=50', bobToken);
    assert.equal(feed.status, 200);
    assert.ok(ids(feed.data).includes(published.data.id));
    assert.ok(!ids(feed.data).includes(hidden.data.id));
    assert.equal((await api('GET', '/articles/feed')).status, 401);
  });
});

describe('Загрузка картинок', () => {
  // Самая маленькая настоящая PNG-картинка 1×1
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  test('без входа — 401', async () => {
    assert.equal((await api('POST', '/uploads', null, { data: `data:image/png;base64,${PNG}` })).status, 401);
  });

  test('настоящая картинка загружается и открывается по ссылке', async () => {
    const { status, data } = await api('POST', '/uploads', bobToken, { data: `data:image/png;base64,${PNG}` });
    assert.equal(status, 201);
    uploadedFiles.push(path.join(ROOT, 'uploads', path.basename(new URL(data.url).pathname)));
    const file = await fetch(data.url);
    assert.equal(file.status, 200);
  });

  test('текст под видом картинки не принимается — 400', async () => {
    const fake = Buffer.from('это не картинка').toString('base64');
    const { status } = await api('POST', '/uploads', bobToken, { data: `data:image/png;base64,${fake}` });
    assert.equal(status, 400);
  });
});
