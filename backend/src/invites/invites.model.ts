import { model, Schema, Types } from 'mongoose';

export interface IInvite {
  id: string;
  // Сам код приглашения, например «7F3A9C21»
  code: string;
  // Кто создал приглашение
  createdBy: Types.ObjectId;
  // Кто по нему зарегистрировался (пока никто — null)
  usedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const inviteSchema = new Schema<IInvite>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'users',
      required: true,
    },
    usedBy: {
      type: Schema.Types.ObjectId,
      ref: 'users',
      default: null,
    },
  },
  { timestamps: true },
);

export const InviteModel = model<IInvite>('invites', inviteSchema);

export type InviteModel = typeof InviteModel;
