import { celebrate, Joi, Segments } from 'celebrate';

// Отображаемое имя: буквы любого языка (например, «Анна»), цифры,
// пробел, точка, дефис и подчёркивание. Начинается с буквы или цифры
const nicknameField = Joi.string()
  .trim()
  .min(2)
  .max(30)
  .pattern(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u)
  .messages({
    'string.pattern.base': 'Имя может содержать буквы, цифры, пробел, точку, дефис и подчёркивание',
  });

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
    nickname: nicknameField.required(),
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
    nickname: nicknameField.optional(),
    // Имя пользователя попадает в адрес профиля, поэтому только латиница и цифры
    username: Joi.string().alphanum().min(3).max(16).optional(),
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
