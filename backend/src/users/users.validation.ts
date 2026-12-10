import { celebrate, Joi, Segments } from 'celebrate';

export interface CreateUserBody {
  email: string;
  username: string;
  password: string;
  nickname: string;
  inviteCode: string;
}

export const validateCreateUserRequest = celebrate({
  [Segments.BODY]: {
    email: Joi.string().email().required(),
    username: Joi.string().alphanum().min(3).max(16).required(),
    nickname: Joi.string().alphanum().min(3).max(16).required(),
    password: Joi.string().required(),
    // Регистрация только по приглашению
    inviteCode: Joi.string().trim().required(),
  },
});

export interface UpdateUserBody {
  nickname?: string;
  username?: string;
  email?: string;
  bio?: string;
  image?: string;
  password?: string;
}

export const validateUpdateUserRequest = celebrate({
  [Segments.BODY]: {
    nickname: Joi.string().alphanum().min(3).max(16).optional(),
    username: Joi.string().min(3).max(16).optional(),
    email: Joi.string().email().optional(),
    bio: Joi.string().min(3).max(100).optional(),
    // Аватарка: ссылка http(s) или пустая строка («без аватарки»)
    image: Joi.string().uri({ scheme: ['http', 'https'] }).allow('').optional(),
    password: Joi.string().optional(),
    // Роли здесь не меняются: это может только администратор
  },
});

/**
  * Администратор назначает или снимает роль администратора
*/
export const validateSetAdminRequest = celebrate({
  [Segments.PARAMS]: {
    id: Joi.string().hex().length(24).required(),
  },
  [Segments.BODY]: {
    isAdmin: Joi.boolean().required(),
  },
});

export const validateFindByUsernameRequest = celebrate({
  [Segments.PARAMS]: {
    username: Joi.string().alphanum().min(3).max(16).required(),
  },
});
