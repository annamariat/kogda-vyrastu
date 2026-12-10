import * as bcrypt from 'bcrypt';
import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { BadRequestError } from '../errors/BadRequest';
import { ForbiddenError } from '../errors/Forbidden';
import { HttpError } from '../errors/Base';
import { NotFoundError } from '../errors/NotFound';
import { ServerError } from '../errors/ServerError';
import { InviteModel } from '../invites/invites.model';
import { Role } from '../types/role';
import { SubscriptionType } from '../types/subscription-type';
import { IUser, UserModel } from './users.model';
import type { CreateUserBody, UpdateUserBody } from './users.validation';

export class UsersController {
  constructor(private userModel: UserModel) { }

  create = async (
    req: Request<object, Omit<IUser, 'password' | 'salt'>, CreateUserBody>,
    res: Response,
    next: NextFunction,
  ) => {
    // id будущего пользователя знаем заранее, чтобы сразу «занять» приглашение
    const userId = new Types.ObjectId();
    let inviteId: Types.ObjectId | null = null;
    try {
      const {
        email, username, password, nickname, inviteCode,
      } = req.body;

      // Одним действием находим свободный код и отмечаем его использованным:
      // так по одному коду не смогут зарегистрироваться двое
      const invite = await InviteModel.findOneAndUpdate(
        { code: inviteCode.trim().toUpperCase(), usedBy: null },
        { usedBy: userId },
      );
      if (!invite) {
        return next(new BadRequestError('Код приглашения не найден или уже использован'));
      }
      inviteId = invite._id;

      const salt = await bcrypt.genSalt();
      const hashedPassword = await UserModel.hashPassword(password, salt);

      const user = await this.userModel.create({
        _id: userId,
        email,
        username,
        password: hashedPassword,
        salt,
        nickname,
      });

      // copy to remove password and salt
      const copy = user.toObject();

      delete copy.password;
      delete copy.salt;

      res.status(201).send(copy);
    } catch (err) {
      // Регистрация не удалась — освобождаем приглашение
      if (inviteId) {
        await InviteModel.updateOne({ _id: inviteId }, { usedBy: null });
      }
      if (err.code === 11000) {
        return next(new BadRequestError('User already exists'));
      }

      return next(new ServerError());
    }
  };

  // Список всех пользователей (только для администраторов — см. роутер)
  findAll = async (
    req: Request<object, Omit<IUser, 'password' | 'salt'>[]>,
    res: Response,
  ) => {
    const users = await this.userModel.find().sort({ username: 1 });

    return res.send(users);
  };

  /**
    * Назначить или снять роль администратора.
    * Себе роль менять нельзя — иначе можно случайно остаться без админов.
  */
  setAdmin = async (
    req: Request<{ id: string; }, Omit<IUser, 'password' | 'salt'>, { isAdmin: boolean }>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { id } = req.params;
      if (String(res.locals.user._id) === id) {
        return next(new BadRequestError('Свою роль поменять нельзя'));
      }

      const roles = req.body.isAdmin ? [Role.User, Role.Admin] : [Role.User];
      const user = await this.userModel.findByIdAndUpdate(id, { roles }, { new: true });
      if (!user) {
        return next(new NotFoundError());
      }

      return res.send(user);
    } catch (error) {
      return next(error);
    }
  };

  findCurrentUser = async (
    req: Request<object, Omit<IUser, 'password' | 'salt'>>,
    res: Response,
  ) => {
    return res.status(200).send(res.locals.user);
  };

  findOne = async (
    req: Request<{ id: string; }, Omit<IUser, 'password' | 'salt'>>,
    res: Response,
    next: NextFunction,
  ) => {
    const { id } = req.params;

    const user = await this.userModel.findOne({ _id: new Types.ObjectId(id) });

    if (!user) {
      return next(new NotFoundError());
    }

    return res.send(user);
  };

  findByUsername = async (
    req: Request<{ username: string; }, Omit<IUser, 'password' | 'salt'>>,
    res: Response,
    next: NextFunction,
  ) => {
    const { username } = req.params;

    const user = await this.userModel.findOne({ username });

    if (!user) {
      return next(new NotFoundError());
    }

    return res.send(user);
  };

  /**
    * Обновление своего профиля. Меняются только присланные поля,
    * пароль — только если прислали новый. Чужой профиль менять нельзя.
  */
  update = async (
    req: Request<{ id: string; }, Omit<IUser, 'password' | 'salt'>, UpdateUserBody>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { id } = req.params;
      if (String(res.locals.user._id) !== id) {
        return next(new ForbiddenError());
      }

      const {
        nickname, username, email, bio, image, password,
      } = req.body;
      const user = await this.userModel.findById(id).select('+salt');
      if (!user) {
        return next(new NotFoundError());
      }

      const changes: Partial<IUser> = {
        nickname, username, email, bio, image,
      };
      if (password) {
        changes.password = await UserModel.hashPassword(password, user.salt);
      }
      // Убираем поля, которых не было в запросе
      Object.keys(changes).forEach((key) => {
        if (changes[key as keyof IUser] === undefined) {
          delete changes[key as keyof IUser];
        }
      });

      await user.updateOne(changes, { runValidators: true });

      return this.findOne(req, res, next);
    } catch (error) {
      if (error?.code === 11000) {
        return next(new HttpError('Такое имя пользователя или email уже заняты', 409));
      }
      return next(error);
    }
  };

  delete = async (
    req: Request<{ id: string; }>,
    res: Response,
    next: NextFunction,
  ) => {
    const { id } = req.params;

    // Удалить можно только свой профиль
    if (String(res.locals.user._id) !== id) {
      return next(new ForbiddenError());
    }

    try {
      await this.userModel.deleteOne({ _id: new Types.ObjectId(id) });
    } catch (e) {
      return next(new ServerError());
    }

    res.status(200).send();
  };

  addSubscription =
    (type: SubscriptionType) =>
      async (req: Request<{ id: string; }>, res: Response, next: NextFunction) => {
        try {
          const { id } = req.params;

          await this.userModel.updateOne(
            {
              _id: res.locals.user.id,
            },
            {
              $addToSet: {
                [type === SubscriptionType.Tag
                  ? 'tagsSubscriptions'
                  : 'usersSubscriptions']: new Types.ObjectId(id),
              },
            },
          );

          return res.status(201).send();
        } catch (error) {
          next(error);
        }
      };
  removeSubscription =
    (type: SubscriptionType) =>
      async (req: Request<{ id: string; }>, res: Response, next: NextFunction) => {
        try {
          const { id } = req.params;

          await this.userModel.updateOne(
            {
              _id: res.locals.user.id,
            },
            {
              $pull: {
                [type === SubscriptionType.Tag
                  ? 'tagsSubscriptions'
                  : 'usersSubscriptions']: new Types.ObjectId(id),
              },
            },
          );

          return res.status(201).send();
        } catch (error) {
          next(error);
        }
      };
}
