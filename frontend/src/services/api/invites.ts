import createInstance from './createInstance';

const invitesAPI = createInstance('/invites');

/**
  * Создаёт новый одноразовый код приглашения и возвращает его
*/
export const createInvite = () => invitesAPI
  .post<{ code: string }>('')
  .then(({ data }) => data.code);

export default createInvite;
