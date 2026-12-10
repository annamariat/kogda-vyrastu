import { NextFunction, Request, Response, Router } from 'express';
import { ForbiddenError } from '../errors/Forbidden';
import { NotFoundError } from '../errors/NotFound';
import {
  authMiddleware,
  optionalAuthMiddleware,
  roleGuardMiddleware,
} from '../middlewares/auth';
import { Role } from '../types/role';
import { TagModel } from '../tags/tags.model';
import { UserModel } from '../users/users.model';
import { ArticlesController } from './articles.controller';
import { ArticleModel } from './articles.model';
import {
  validateCreateArticleRequest,
  validateGetArticlesRequest,
  validateGetFeedRequest,
  validateSetStateRequest,
  validateIdParams,
  validateSlugParams,
  validateUpdateArticleRequest,
} from './articles.validation';

const ARTICLES_PATH = '/articles';

const controller = new ArticlesController(ArticleModel, TagModel, UserModel);
const articlesRouter = Router();

/**
  * Пропускает дальше, только если статью открыл её автор.
  * Готовый currentUserAccessMiddleware пропускает всех админов, а в стартовом
  * коде админом становится каждый новый пользователь. Поэтому для статей
  * проверяем строго: чужую статью менять и удалять нельзя (403).
*/
const articleAuthorOnly = async (
  req: Request<{ id: string; }>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const article = await ArticleModel.findById(req.params.id);

    if (!article) {
      return next(new NotFoundError());
    }

    // author здесь — id автора (без populate), сравниваем как строки
    if (String(article.author) !== String(res.locals.user._id)) {
      return next(new ForbiddenError());
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
  * Поиск всех статей с фильтрацией через query параметры
*/
articlesRouter.get(
  ARTICLES_PATH,
  optionalAuthMiddleware,
  validateGetArticlesRequest,
  controller.findAll,
);

/**
  * Лента подписок (только для вошедших пользователей).
  * Стоит выше маршрута /:id, чтобы слово «feed» не приняли за id
*/
articlesRouter.get(
  ARTICLES_PATH + '/feed',
  authMiddleware,
  validateGetFeedRequest,
  controller.getFeed,
);

/**
  * Поиск статьи по ее slug.
  * Стоит выше маршрута /:id, чтобы слово «slug» не приняли за id
*/
articlesRouter.get(
  ARTICLES_PATH + '/slug/:slug',
  optionalAuthMiddleware,
  validateSlugParams,
  controller.findOneBySlug,
);

/**
  * Поиск статьи по ее id
*/
articlesRouter.get(
  ARTICLES_PATH + '/:id',
  optionalAuthMiddleware,
  validateIdParams,
  controller.findOne,
);

/**
  * Создание статьи (только для вошедших пользователей)
*/
articlesRouter.post(
  ARTICLES_PATH,
  authMiddleware,
  validateCreateArticleRequest,
  controller.create,
);

/**
  * Обновление статьи: только автор может менять свою статью
*/
articlesRouter.patch(
  ARTICLES_PATH + '/:id',
  authMiddleware,
  validateIdParams,
  validateUpdateArticleRequest,
  articleAuthorOnly,
  controller.update,
);

/**
  * Модерация статьи (только администраторы)
*/
articlesRouter.patch(
  ARTICLES_PATH + '/:id/state',
  authMiddleware,
  roleGuardMiddleware(Role.Admin),
  validateIdParams,
  validateSetStateRequest,
  controller.setState,
);

/**
  * Удаление статьи: только автор может удалить свою статью
*/
articlesRouter.delete(
  ARTICLES_PATH + '/:id',
  authMiddleware,
  validateIdParams,
  articleAuthorOnly,
  controller.delete,
);

/**
  * Установка лайка
*/
articlesRouter.post(
  ARTICLES_PATH + '/:id/favourites',
  authMiddleware,
  validateIdParams,
  controller.likeArticle,
);

/**
  * Удаление лайка
*/
articlesRouter.delete(
  ARTICLES_PATH + '/:id/favourites',
  authMiddleware,
  validateIdParams,
  controller.removeLike,
);

export default articlesRouter;
