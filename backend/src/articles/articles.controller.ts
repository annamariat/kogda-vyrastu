import { NextFunction, Request, Response } from 'express';
import { Error as MongooseError, FilterQuery, QueryOptions, Types } from 'mongoose';
import { CommentModel } from '../comments/comments.model';
import { FiltersQuery, SortOption } from '../common/validation';
import { BadRequestError } from '../errors/BadRequest';
import { HttpError } from '../errors/Base';
import { NotFoundError } from '../errors/NotFound';
import { ForbiddenError } from '../errors/Forbidden';
import { ServerError } from '../errors/ServerError';
import { UnauthorizedError } from '../errors/Unauthorized';
import { PublishState } from '../types/publish-state';
import { Role } from '../types/role';
import type { TagModel } from '../tags/tags.model';
import type { UserModel } from '../users/users.model';
import type { ArticleModel, IArticle } from './articles.model';
import {
  CreateArticleBody,
  GetArticlesQuery,
  SetStateBody,
  UpdateArticleBody,
} from './articles.validation';

// Какие связанные данные подставлять в статью вместо голых id
const POPULATE = ['author', 'tags'];

// Вошедший пользователь (если есть) — администратор?
const isAdmin = (res: Response) => !!res.locals.user?.roles?.includes(Role.Admin);

// Статью не в публикации видят только её автор и администраторы
const canSeeArticle = (res: Response, article: IArticle) => {
  if (article.state === PublishState.Published) return true;
  if (isAdmin(res)) return true;
  const authorId = String((article.author as any)?._id ?? article.author);
  return !!res.locals.user && authorId === String(res.locals.user._id);
};

export class ArticlesController {
  constructor(
    private articleModel: ArticleModel,
    private tagModel: TagModel,
    private userModel: UserModel,
  ) { }

  // Превращаем ошибки базы данных в понятные ответы клиенту
  private handleError = (err: any, next: NextFunction) => {
    // Нарушена уникальность (такой slug уже есть)
    if (err?.code === 11000) {
      return next(new HttpError('Статья с таким slug уже существует', 409));
    }
    // Данные не прошли проверку схемы mongoose
    if (err instanceof MongooseError.ValidationError) {
      return next(new BadRequestError(err.message));
    }
    // Передан id в неправильном формате
    if (err instanceof MongooseError.CastError) {
      return next(new BadRequestError('Некорректный id'));
    }
    if (err instanceof HttpError) {
      return next(err);
    }
    console.log(err);
    return next(new ServerError());
  };

  updateAndCreateTags = async (bodyTags: string[]) => {
    // Убираем пробелы по краям и повторы: ["js", " js "] → ["js"]
    const labels = [...new Set(bodyTags.map((tag) => tag.trim()).filter(Boolean))];

    // Ищем одним запросом все теги, которые уже есть в базе
    const existingTags = await this.tagModel.find({ label: { $in: labels } });
    const existingLabels = existingTags.map((tag) => tag.label);

    // Создаём только те, которых ещё нет
    const newLabels = labels.filter((label) => !existingLabels.includes(label));
    const newTags = newLabels.length
      ? await this.tagModel.insertMany(newLabels.map((label) => ({ label })))
      : [];

    return [...existingTags, ...newTags].map((tag) => tag.id as string);
  };

  create = async (
    req: Request<object, IArticle, CreateArticleBody>,
    res: Response,
    next: NextFunction,
  ) => {
    const { title, slug, description, body, tags = [], image } = req.body;
    try {
      let tagsEntity: string[] = [];
      if (tags.length) {
        tagsEntity = await this.updateAndCreateTags(tags);
      }

      const article = await this.articleModel.create({
        title,
        slug,
        description,
        body,
        image,
        tags: tagsEntity,
        // Автор — тот, кто вошёл в аккаунт (его кладёт authMiddleware)
        author: res.locals.user._id,
      });

      await article.populate(POPULATE);
      return res.status(201).send(article);
    } catch (err) {
      return this.handleError(err, next);
    }
  };

  findAll = async (
    req: Request<object, IArticle[], object, GetArticlesQuery>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const {
        limit = 5,
        offset = 0,
        sort,
        author,
        tags,
        isFavourite,
        state,
      } = req.query;

      const filter: FilterQuery<IArticle> = {};

      if (state) {
        // Статьи на модерации и отклонённые выбирает только администратор.
        // Без входа (или с просроченным токеном) — 401: сайт продлит токен
        // и повторит запрос
        if (!res.locals.user) {
          return next(new UnauthorizedError());
        }
        if (!isAdmin(res)) {
          return next(new ForbiddenError());
        }
        filter.state = state;
      } else {
        // Всем остальным — только опубликованные
        filter.state = PublishState.Published;
      }

      if (author) {
        // По Swagger сюда приходит id, а страница профиля передаёт имя
        // пользователя. Поддерживаем оба варианта.
        if (Types.ObjectId.isValid(author)) {
          filter.author = new Types.ObjectId(author);
        } else {
          const user = await this.userModel.findOne({ username: author });
          if (!user) {
            return res.send([]);
          }
          filter.author = user._id;
        }
        // Автор в своём профиле видит и свои статьи на модерации,
        // и отклонённые — чтобы знать, что с ними
        if (!state && res.locals.user && String(filter.author) === String(res.locals.user._id)) {
          delete filter.state;
        }
      }

      if (isFavourite) {
        // Статьи, которые лайкнул пользователь с этим id
        if (!Types.ObjectId.isValid(isFavourite)) {
          return next(new BadRequestError('Некорректный id в isFavourite'));
        }
        filter.favoredBy = new Types.ObjectId(isFavourite);
      }

      if (tags?.length) {
        // Клиент присылает названия тегов, а в статье хранятся их id
        const foundTags = await this.tagModel.find({ label: { $in: tags } });
        filter.tags = { $in: foundTags.map((tag) => tag._id) };
      }

      const articles = await this.articleModel
        .find(filter, {}, this.pageOptions(limit, offset, sort))
        .populate(POPULATE);

      return res.send(articles);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  /**
    * Лента подписок: статьи авторов и тегов, на которые подписан
    * вошедший пользователь
  */
  getFeed = async (
    req: Request<object, IArticle[], object, FiltersQuery>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { limit = 5, offset = 0, sort } = req.query;
      // Списки подписок лежат у пользователя, которого нашёл authMiddleware
      const { usersSubscriptions = [], tagsSubscriptions = [] } = res.locals.user;

      const articles = await this.articleModel
        .find(
          {
            // Подходит статья, у которой нужный автор ИЛИ хотя бы один нужный тег
            state: PublishState.Published,
            $or: [
              { author: { $in: usersSubscriptions } },
              { tags: { $in: tagsSubscriptions } },
            ],
          },
          {},
          this.pageOptions(limit, offset, sort),
        )
        .populate(POPULATE);

      return res.send(articles);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  // Порция статей и порядок сортировки — общие для списка и ленты
  private pageOptions = (limit: number, offset: number, sort?: SortOption) => {
    const options: QueryOptions<IArticle> = { limit, skip: offset };

    if (sort === SortOption.Popular) {
      // Больше лайков — выше. При равенстве — сначала новые
      options.sort = { favoredCount: -1, createdAt: -1 };
    } else {
      options.sort = { createdAt: -1 };
    }

    return options;
  };

  findOne = async (
    req: Request<{ id: string; }, IArticle>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const article = await this.articleModel
        .findById(req.params.id)
        .populate(POPULATE);

      // Неопубликованную статью для посторонних будто бы нет
      if (!article || !canSeeArticle(res, article)) {
        return next(new NotFoundError());
      }

      return res.send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  findOneBySlug = async (
    req: Request<{ slug: string; }, IArticle>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const article = await this.articleModel
        .findOne({ slug: req.params.slug })
        .populate(POPULATE);

      // Неопубликованную статью для посторонних будто бы нет
      if (!article || !canSeeArticle(res, article)) {
        return next(new NotFoundError());
      }

      return res.send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  update = async (
    req: Request<{ id: string; }, IArticle, UpdateArticleBody>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const body = req.body;
      if (body.tags?.length) {
        body.tags = await this.updateAndCreateTags(body.tags);
      }

      const article = await this.articleModel.findById(req.params.id);

      if (!article) {
        return next(new NotFoundError());
      }

      // Меняем только присланные поля и сохраняем через save():
      // так сработают проверки схемы и пересчитается поле link
      article.set(body);
      // Изменённую статью администратор должен проверить заново
      article.state = PublishState.Pending;
      await article.save();

      await article.populate(POPULATE);
      return res.send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  /**
    * Модерация (только администраторы): одобрить, отклонить
    * или снять с публикации — тогда статья снова ждёт модерации
  */
  setState = async (
    req: Request<{ id: string; }, IArticle, SetStateBody>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const article = await this.articleModel.findByIdAndUpdate(
        req.params.id,
        { state: req.body.state },
        { new: true },
      ).populate(POPULATE);

      if (!article) {
        return next(new NotFoundError());
      }

      return res.send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  delete = async (
    req: Request<{ id: string; }>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const article = await this.articleModel.findByIdAndDelete(req.params.id);

      if (!article) {
        return next(new NotFoundError());
      }

      // Комментарии удалённой статьи больше никому не нужны
      await CommentModel.deleteMany({ article: article._id });

      // Сайт после удаления ждёт ответ 204 («готово, без содержимого»)
      return res.status(204).send();
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  likeArticle = async (
    req: Request<{ id: string; }>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const userId = res.locals.user._id;

      // Условие favoredBy: { $ne: userId } защищает от двойного лайка:
      // если пользователь уже лайкал, счётчик не увеличится
      let article = await this.articleModel
        .findOneAndUpdate(
          { _id: req.params.id, favoredBy: { $ne: userId } },
          { $addToSet: { favoredBy: userId }, $inc: { favoredCount: 1 } },
          { new: true },
        )
        .populate(POPULATE);

      if (!article) {
        // Либо статьи нет, либо лайк уже стоит — проверяем
        article = await this.articleModel.findById(req.params.id).populate(POPULATE);
        if (!article) {
          return next(new NotFoundError());
        }
      }

      return res.status(201).send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };

  removeLike = async (
    req: Request<{ id: string; }>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const userId = res.locals.user._id;

      // Снимаем лайк, только если он действительно стоял —
      // так счётчик не уйдёт в минус
      let article = await this.articleModel
        .findOneAndUpdate(
          { _id: req.params.id, favoredBy: userId },
          { $pull: { favoredBy: userId }, $inc: { favoredCount: -1 } },
          { new: true },
        )
        .populate(POPULATE);

      if (!article) {
        article = await this.articleModel.findById(req.params.id).populate(POPULATE);
        if (!article) {
          return next(new NotFoundError());
        }
      }

      return res.status(200).send(article);
    } catch (error) {
      return this.handleError(error, next);
    }
  };
}
