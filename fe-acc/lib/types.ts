export interface LoginRequest {
  userid: string;
  password: string;
}

export interface User {
  userid: string;
  kodeBag?: string;
  nama?: string;
  status?: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  token_type?: string;
  expires_in?: number;
  user?: User;
  message?: string;
}

export interface MenuItem {
  id: string;
  label: string;
  icon: string;
  path: string;
}