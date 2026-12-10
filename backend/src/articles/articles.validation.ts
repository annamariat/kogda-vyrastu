import { celebrate, Joi, Segments } from 'celebrate';
import { PublishState } from '../types/publish-state';
import {
  FiltersQuery,
  filtersQueryValidationSchema,
} from '../common/validation';

export interface CreateArticleBody {
  title: string;
  slug: string;
  description: string;
  body: string;
  image?: string,
  tags: string[];
}

export type UpdateArticleBody = Partial<CreateArticleBody>;

export interface GetArticlesQuery extends FiltersQuery {
  author?: string;
  tags?: string[];
  // По Swagger сюда передают id пользователя: «статьи, которые он лайкнул»
  isFavourite?: string;
  // Только для администраторов: статьи в нужном состоянии (например, pending)
  state?: PublishState;
}

export interface SetStateBody {
  state: PublishState.Published | PublishState.Declined | PublishState.Pending;
}

// Поля статьи и их правила — повторяют схему mongoose
const articleFields = {
  title: Joi.string().min(2).max(30),
  slug: Joi.string().min(1),
  description: Joi.string().min(1),
  body: Joi.string().min(1),
  // Пустая строка — «картинки нет», иначе это должна быть ссылка
  image: Joi.string().uri({ scheme: ['http', 'https'] }).allow(''),
  // Пустые теги разрешаем и потом отбрасываем: форма без тегов присылает [""]
  tags: Joi.array().items(Joi.string().trim().allow('')),
};

/**
  * Проверка тела запроса при создании статьи
*/
export const validateCreateArticleRequest = celebrate({
  [Segments.BODY]: {
    ...articleFields,
    title: articleFields.title.required(),
    description: articleFields.description.required(),
    body: articleFields.body.required(),
  },
});

/**
  * Проверка тела запроса при обновлении статьи: все поля необязательные
*/
export const validateUpdateArticleRequest = celebrate({
  [Segments.BODY]: articleFields,
});

/**
  * Проверка QUERY-параметров при поиске статей
*/
export const validateGetArticlesRequest = celebrate({
  [Segments.QUERY]: {
    ...filtersQueryValidationSchema,
    // По заданию лента грузится порциями по 5 статей
    limit: Joi.number().min(0).max(50).optional().default(5),
    author: Joi.string().optional(),
    // Один тег придёт строкой, несколько — массивом. Приводим всё к массиву
    tags: Joi.array().items(Joi.string()).single().optional(),
    isFavourite: Joi.string().optional(),
    state: Joi.string().valid(...Object.values(PublishState)).optional(),
  },
});

/**
  * Модерация: одобрить (published), отклонить (declined)
  * или снять с публикации — вернуть на модерацию (pending)
*/
export const validateSetStateRequest = celebrate({
  [Segments.BODY]: {
    state: Joi.string()
      .valid(PublishState.Published, PublishState.Declined, PublishState.Pending)
      .required(),
  },
});

/**
  * Проверка QUERY-параметров ленты подписок: только порция и сортировка
*/
export const validateGetFeedRequest = celebrate({
  [Segments.QUERY]: {
    ...filtersQueryValidationSchema,
    limit: Joi.number().min(0).max(50).optional().default(5),
  },
});

/**
  * Проверка slug в PARAMS при получении статьи
*/
export const validateSlugParams = celebrate({
  [Segments.PARAMS]: {
    slug: Joi.string().required(),
  },
});

/**
  * Проверка id статьи в PARAMS: это должен быть ObjectId из 24 символов
*/
export const validateIdParams = celebrate({
  [Segments.PARAMS]: {
    id: Joi.string().hex().length(24).required(),
  },
});
