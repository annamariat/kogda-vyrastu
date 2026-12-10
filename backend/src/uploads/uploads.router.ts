import { randomBytes } from 'crypto';
import * as express from 'express';
import { NextFunction, Request, Response, Router } from 'express';
import { mkdir, writeFile } from 'fs/promises';
import * as path from 'path';
import { BadRequestError } from '../errors/BadRequest';
import { authMiddleware } from '../middlewares/auth';

// Картинки лежат в папке backend/uploads (она не попадает в git)
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const MAX_SIZE = 2 * 1024 * 1024; // 2 МБ

// Какие форматы принимаем и как узнать их по первым байтам файла
const FORMATS: Record<string, { ext: string; check: (b: Buffer) => boolean }> = {
  'image/png': {
    ext: 'png',
    check: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  },
  'image/jpeg': {
    ext: 'jpg',
    check: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  },
  'image/gif': {
    ext: 'gif',
    check: (b) => b.subarray(0, 3).toString('ascii') === 'GIF',
  },
  'image/webp': {
    ext: 'webp',
    check: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF'
      && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
};

const DATA_URL = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/;

/**
  * Принимает картинку в виде data URL: { "data": "data:image/png;base64,..." }
  * Проверяет формат и размер, сохраняет файл и отвечает ссылкой на него.
*/
const uploadImage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data: unknown = req.body?.data;
    const match = typeof data === 'string' ? DATA_URL.exec(data) : null;
    const format = match ? FORMATS[match[1]] : undefined;
    if (!match || !format) {
      return next(new BadRequestError('Нужна картинка в формате PNG, JPEG, GIF или WebP'));
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_SIZE) {
      return next(new BadRequestError('Картинка больше 2 МБ'));
    }
    // Проверяем содержимое, а не только подпись: внутри должна быть настоящая картинка
    if (!format.check(buffer)) {
      return next(new BadRequestError('Файл не похож на картинку'));
    }

    const fileName = `${randomBytes(16).toString('hex')}.${format.ext}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, fileName), buffer);

    return res.status(201).send({
      url: `${req.protocol}://${req.get('host')}/uploads/${fileName}`,
    });
  } catch (error) {
    return next(error);
  }
};

const uploadsRouter = Router();

// Картинка в base64 весит на треть больше файла, поэтому лимит тела — 3 МБ
uploadsRouter.post(
  '/uploads',
  authMiddleware,
  express.json({ limit: '3mb' }),
  uploadImage,
);

// Отдаём сохранённые картинки. Сайт работает на другом порту,
// поэтому разрешаем показывать их на чужих страницах
uploadsRouter.use(
  '/uploads',
  (req: Request, res: Response, next: NextFunction) => {
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(UPLOADS_DIR, { index: false }),
);

export default uploadsRouter;
