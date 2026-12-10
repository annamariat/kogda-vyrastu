import { model, Schema, Types } from 'mongoose';
import slugify from 'slugify';
import { PublishState } from '../../src/types/publish-state';
import type { ITag } from '../tags/tags.model';
import { IUser } from '../users/users.model';

export interface IArticle {
  id: string;
  image: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  link: string;
  createdAt: Date;
  updatedAt: Date;
  author: IUser;
  state: PublishState;
  tags: Types.ObjectId[] | ITag[];
  favoredBy: Types.ObjectId[];
  favoredCount: number;
}

// Проверяем, что строка — настоящая ссылка вида http(s)://...
export const isValidUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const articleSchema = new Schema<IArticle>(
  {
    // Поле id отдельно не описываем: mongoose сам делает виртуальное поле id,
    // которое повторяет _id (в main.ts включена его отдача на клиент).
    title: {
      type: String,
      required: true,
      minlength: 2,
      maxlength: 30,
    },

    image: {
      type: String,
      validate: {
        // Пустую строку тоже пропускаем: значит, картинки нет
        validator: (value: string) => !value || isValidUrl(value),
        message: 'Поле image должно быть ссылкой на картинку',
      },
    },

    slug: {
      type: String,
      required: true,
      unique: true,
    },

    link: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    body: {
      type: String,
      required: true,
    },

    author: {
      type: Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },

    tags: {
      type: [Schema.Types.ObjectId],
      ref: 'tags',
      default: [],
    },

    favoredBy: {
      type: [Schema.Types.ObjectId],
      ref: 'users',
      default: [],
    },

    favoredCount: {
      type: Number,
      default: 0,
    },

    state: {
      type: String,
      enum: Object.values(PublishState),
      required: true,
      // Премодерация: новая статья ждёт одобрения администратора
      default: PublishState.Pending,
    },
  },
  {
    // mongoose сам заполнит createdAt и updatedAt
    timestamps: true,
  },
);

articleSchema.pre('validate', function (next) {
  if (!this.slug && this.title) {
    // «Тестовая запись» → «testovaya-zapis» + случайный хвостик,
    // чтобы у двух статей с одинаковым названием адреса не совпали
    const base = slugify(this.title, { lower: true, strict: true, locale: 'ru' });
    const suffix = Math.random().toString(36).slice(2, 8);
    this.slug = base ? `${base}-${suffix}` : suffix;
  }
  this.link = `/article/${this.slug}`;
  next();
});

export const ArticleModel = model<IArticle>('articles', articleSchema);

export type ArticleModel = typeof ArticleModel;
