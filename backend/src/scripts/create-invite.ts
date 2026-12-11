/**
  * Создать код приглашения из командной строки — нужно для самого первого
  * пользователя, когда на сайте ещё некому пригласить.
  *
  * Запуск из папки backend (для облачной базы перед этим задайте MONGO_URL):
  *   npx.cmd ts-node --transpile-only src/scripts/create-invite.ts
*/
import { randomBytes } from 'crypto';
import mongoose from 'mongoose';
import getDatabaseUrl from '../database-url';
import { InviteModel } from '../invites/invites.model';

const run = async () => {
  await mongoose.connect(getDatabaseUrl());
  const code = randomBytes(4).toString('hex').toUpperCase();
  // Приглашение «ни от кого»: первого пользователя пригласить некому
  await InviteModel.create({ code, createdBy: new mongoose.Types.ObjectId() });
  console.log(`Код приглашения: ${code}`);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
