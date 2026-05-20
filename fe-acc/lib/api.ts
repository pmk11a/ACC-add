import { LoginRequest, AuthResponse, User, MenuItem } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface TransListResponse {
  success: boolean;
  columns: Array<{
    field: string;
    label: string;
    type: string;
    visible: boolean;
    width?: string;
  }>;
  rows: Array<Record<string, unknown>>;
  meta: {
    kodeMenu: string;
    period: string;
    ol: number;
    total: number;
  };
}

interface TransDetailResponse {
  success: boolean;
  message?: string;
  columns: Array<Record<string, unknown>>;
  row: Record<string, unknown>;
  details: Array<Record<string, unknown>>;
  aktiva: Array<Record<string, unknown>>;
  hutPiut: Array<Record<string, unknown>>;
  meta: Record<string, unknown>;
}

interface ApproveResult {
  success: boolean;
  message: string;
  code: string;
  details?: Record<string, unknown>;
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', token);
      }
    } else {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
      }
    }
  }

  getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('token');
    }
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      let msg = `HTTP ${response.status}`;
      try {
        if (response.status === 401) {
          // May be HTML login redirect or JSON auth error
          const txt = await response.text();
          if (txt.startsWith('{')) {
            const err = JSON.parse(txt);
            msg = (err && typeof err === 'object' && 'message' in err) ? String(err.message) : msg;
          } else {
            msg = 'Session expired. Please login again.';
          }
        } else {
          const err = await response.json();
          msg = (err && typeof err === 'object' && 'message' in err) ? String(err.message) : msg;
        }
      } catch {
        msg = `HTTP ${response.status}`;
      }
      throw new Error(msg);
    }

    return response.json();
  }

  async login(credentials: LoginRequest): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/api/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    if (data.success && data.token) {
      this.setToken(data.token);
    }

    return data;
  }

  async logout(): Promise<AuthResponse> {
    try {
      const data = await this.request<AuthResponse>('/api/logout', {
        method: 'POST',
      });
      this.setToken(null);
      return data;
    } catch {
      this.setToken(null);
      return { success: true, message: 'Logged out' };
    }
  }

  async me(): Promise<{ success: boolean; user?: User }> {
    return this.request('/api/me', { method: 'GET' });
  }

  async refresh(): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/api/refresh', {
      method: 'POST',
    });
    if (data.success && data.token) {
      this.setToken(data.token);
    }
    return data;
  }

  async getMenu(): Promise<{ success: boolean; menus: MenuItem[] }> {
    return this.request('/api/menu');
  }

  // ─────────────────────────────────────────────
  // Transaction methods (Dynamic KODEMENU)
  // ─────────────────────────────────────────────

  async getTrans(kodeMenu: string, period?: string): Promise<TransListResponse> {
    const params = period ? `?period=${period}` : '';
    return this.request(`/api/trans/${kodeMenu}${params}`);
  }

  async getTransDetail(kodeMenu: string, myId: string): Promise<TransDetailResponse> {
    // myId may contain special chars → encode
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}`);
  }

  async approveTrans(kodeMenu: string, myId: string): Promise<ApproveResult> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}/approve`, {
      method: 'POST',
    });
  }

  async batchApprove(myIds: string[]): Promise<{
    success: boolean;
    message: string;
    results: Array<{ myId: string; status: string; message: string }>;
    summary: { total: number; success: number; skipped: number; failed: number };
  }> {
    return this.request('/api/trans/batch-approve', {
      method: 'POST',
      body: JSON.stringify({ myIds }),
    });
  }

  async batchCancel(myIds: string[]): Promise<{
    success: boolean;
    message: string;
    results: Array<{ myId: string; status: string; message: string }>;
    summary: { total: number; success: number; skipped: number; failed: number };
  }> {
    return this.request('/api/trans/batch-cancel', {
      method: 'POST',
      body: JSON.stringify({ myIds }),
    });
  }

  async cancelTrans(kodeMenu: string, myId: string): Promise<ApproveResult> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}/cancel`, {
      method: 'POST',
    });
  }

  async updateTrans(kodeMenu: string, myId: string, fields: Record<string, unknown>): Promise<ApproveResult> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}`, {
      method: 'PUT',
      body: JSON.stringify(fields),
    });
  }

  async updateTransLine(
    kodeMenu: string,
    myId: string,
    urut: number,
    choice: string,
    fields: Record<string, unknown>
  ): Promise<ApproveResult> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}/lines`, {
      method: 'POST',
      body: JSON.stringify({ urut, choice, fields }),
    });
  }

  async deleteTransLine(kodeMenu: string, myId: string, urut: number): Promise<ApproveResult> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}/lines?urut=${urut}`, {
      method: 'DELETE',
    });
  }

  async getJournalLines(kodeMenu: string, myId: string): Promise<{
    success: boolean;
    lines: Array<Record<string, unknown>>;
  }> {
    const encodedId = encodeURIComponent(myId);
    return this.request(`/api/trans/${kodeMenu}/${encodedId}/journal-lines`);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }
}

export const api = new ApiClient();