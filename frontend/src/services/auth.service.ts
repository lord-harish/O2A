import api from '@/services/api';
import type { LoginRequest, LoginResponse, User } from '@/types';

export interface RegisterRequest {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export const authService = {
  async login(data: LoginRequest): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/login', data);
    return res.data;
  },
  async register(data: RegisterRequest): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/register', data);
    return res.data;
  },
  async loginWithFirebase(idToken: string): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/firebase', { id_token: idToken });
    return res.data;
  },
  async registerWithFirebase(payload: {
    idToken: string;
    name?: string;
    phone?: string;
  }): Promise<LoginResponse> {
    const res = await api.post<LoginResponse>('/auth/firebase/register', {
      id_token: payload.idToken,
      name: payload.name,
      phone: payload.phone,
    });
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
