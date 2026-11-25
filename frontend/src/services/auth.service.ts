import api from '@/services/api';
import type { LoginRequest, LoginResponse, User } from '@/types';

export const authService = {
  async login(data: LoginRequest): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/login', data);
    return res.data;
  },
  async loginWithFirebase(idToken: string): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/firebase', { id_token: idToken });
    return res.data;
  },
  async getMe(): Promise<User> {
    const res = await api.get<User>('/auth/me');
    return res.data;
  },
  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },
};
