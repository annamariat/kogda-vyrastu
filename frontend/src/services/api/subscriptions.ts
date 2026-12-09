import createInstance from './createInstance';

const subscriptionsAPI = createInstance('/users/subscriptions');

export const subscribeToUser = (userId: string) => subscriptionsAPI.post(`/user/${userId}`);

export const unsubscribeFromUser = (userId: string) => subscriptionsAPI.delete(`/user/${userId}`);

export const subscribeToTag = (tagId: string) => subscriptionsAPI.post(`/tag/${tagId}`);

export const unsubscribeFromTag = (tagId: string) => subscriptionsAPI.delete(`/tag/${tagId}`);
