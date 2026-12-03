import { callAuthApi } from '../../../shared/api/client';

export const registerAccount = body => callAuthApi('/api/auth/register', body);
export const loginAccount = body => callAuthApi('/api/auth/login', body);
export const fetchCurrentUser = token => callAuthApi('/api/auth/me', null, token);
export const logoutAccount = token => callAuthApi('/api/auth/logout', {}, token);
