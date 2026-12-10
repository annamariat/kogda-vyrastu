import { Router } from 'express';
import { authMiddleware, roleGuardMiddleware } from '../middlewares/auth';
import { Role } from '../types/role';
import { SubscriptionType } from '../types/subscription-type';
import { UsersController } from './users.controller';
import { UserModel } from './users.model';
import {
  validateCreateUserRequest,
  validateFindByUsernameRequest,
  validateSetAdminRequest,
  validateUpdateUserRequest,
} from './users.validation';

const USERS_PATH = '/users';

const controller = new UsersController(UserModel);

const usersRouter = Router();

usersRouter.post(USERS_PATH, validateCreateUserRequest, controller.create);
// Список пользователей с email — только для администраторов
usersRouter.get(
  USERS_PATH,
  authMiddleware,
  roleGuardMiddleware(Role.Admin),
  controller.findAll,
);
usersRouter.patch(
  USERS_PATH + '/:id/admin',
  authMiddleware,
  roleGuardMiddleware(Role.Admin),
  validateSetAdminRequest,
  controller.setAdmin,
);

usersRouter.get(USERS_PATH + '/me', authMiddleware, controller.findCurrentUser);
usersRouter.get(USERS_PATH + '/:id', authMiddleware, controller.findOne);
usersRouter.get(
  USERS_PATH + '/username/:username',
  authMiddleware,
  validateFindByUsernameRequest,
  controller.findByUsername,
);
usersRouter.patch(
  USERS_PATH + '/:id',
  authMiddleware,
  validateUpdateUserRequest,
  controller.update,
);
usersRouter.delete(USERS_PATH + '/:id', authMiddleware, controller.delete);
usersRouter.post(
  USERS_PATH + '/subscriptions/user/:id',
  authMiddleware,
  controller.addSubscription(SubscriptionType.User),
);
usersRouter.delete(
  USERS_PATH + '/subscriptions/user/:id',
  authMiddleware,
  controller.removeSubscription(SubscriptionType.User),
);
// Подписка на тег: контроллер это уже умеет, не хватало только маршрутов
usersRouter.post(
  USERS_PATH + '/subscriptions/tag/:id',
  authMiddleware,
  controller.addSubscription(SubscriptionType.Tag),
);
usersRouter.delete(
  USERS_PATH + '/subscriptions/tag/:id',
  authMiddleware,
  controller.removeSubscription(SubscriptionType.Tag),
);

export default usersRouter;
