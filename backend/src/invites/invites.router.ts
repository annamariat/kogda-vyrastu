import { randomBytes } from 'crypto';
import { NextFunction, Request, Response, Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { InviteModel } from './invites.model';

/**
  * Создаёт новый уникальный код приглашения от имени вошедшего пользователя.
  * Код одноразовый: по нему может зарегистрироваться один человек.
*/
const createInvite = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 8 символов из 0-9A-F: легко продиктовать, трудно угадать
    const code = randomBytes(4).toString('hex').toUpperCase();
    const invite = await InviteModel.create({
      code,
      createdBy: res.locals.user._id,
    });
    return res.status(201).send({ code: invite.code });
  } catch (error) {
    return next(error);
  }
};

const invitesRouter = Router();

invitesRouter.post('/invites', authMiddleware, createInvite);

export default invitesRouter;
