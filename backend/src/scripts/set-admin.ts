/**
  * Назначить или снять администратора из командной строки — нужно,
  * чтобы выдать роль самому первому админу, когда в панель ещё некому зайти.
  *
  * Запуск из папки backend:
  *   npx.cmd ts-node --transpile-only src/scripts/set-admin.ts email@example.com
  *   npx.cmd ts-node --transpile-only src/scripts/set-admin.ts email@example.com --remove
*/
import mongoose from 'mongoose';
import getDatabaseUrl from '../database-url';
import { Role } from '../types/role';
import { UserModel } from '../users/users.model';

const run = async () => {
  const [email, flag] = process.argv.slice(2);
  if (!email) {
    console.log('Укажите email пользователя');
    process.exit(1);
  }
  await mongoose.connect(getDatabaseUrl());
  const roles = flag === '--remove' ? [Role.User] : [Role.User, Role.Admin];
  const found = await UserModel.findOneAndUpdate({ email }, { roles }, { new: true });
  console.log(found ? `${found.username}: ${found.roles.join(', ')}` : 'Пользователь не найден');
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
