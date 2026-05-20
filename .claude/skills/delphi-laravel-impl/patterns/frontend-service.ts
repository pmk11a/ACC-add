/**
 * Acc — Frontend Service Pattern
 *
 * KEY DIFFERENCE from KSP:
 * - KSP: Each module has its own service class (e.g., jurnalService, barangService)
 * - Acc: Use the existing ApiClient singleton from fe-acc/lib/api.ts
 *        No per-module service classes needed for GenericTableRenderer
 *
 * If you need a custom service class, extend the pattern below.
 * Most modules should just use api.get() / api.post() directly.
 */

import { api } from '@/lib/api';

// ============================================================================
// GENERIC TRANSACTION METHODS (add to ApiClient or use directly)
// ============================================================================

/**
 * These methods are typically added to fe-acc/lib/api.ts
 * as additional methods on the ApiClient class.
 *
 * Example of adding to ApiClient:
 * async getTrans(kodeMenu: string): Promise<any> {
 *   return this.request(`/api/trans/${kodeMenu}`);
 * }
 *
 * Usage in component:
 * const { data } = useQuery({
 *   queryKey: ['trans', kodeMenu],
 *   queryFn: () => api.getTrans(kodeMenu),
 * });
 */

// ============================================================================
// PER-MODULE SERVICE (only when needed)
// ============================================================================

/**
 * Create a per-module service ONLY if:
 * - Module has complex custom logic
 * - Module has special response transformations
 * - Module has module-specific API endpoints (not just /trans/{kodeMenu})
 *
 * Example: Module with custom filters that aren't covered by generic endpoint
 */

interface TransListResponse {
  success: boolean;
  columns: Array<{
    field: string;
    label: string;
    type: string;
    visible: boolean;
    width?: string;
  }>;
  rows: Array<Record<string, any>>;
}

interface TransDetailResponse {
  success: boolean;
  columns: Array<any>;
  row: Record<string, any>;
}

/**
 * {Module}Service — only for special module needs
 *
 * Most modules should NOT need this.
 * Use api.get() / api.post() from fe-acc/lib/api.ts instead.
 */
class {Module}Service {
  /**
   * Get list data for module
   * Uses generic trans endpoint — only special if module needs custom params
   */
  async getList(kodeMenu: string, extraParams?: Record<string, string>): Promise<TransListResponse> {
    const params = extraParams ? '?' + new URLSearchParams(extraParams).toString() : '';
    const res = await api.get(`/api/trans/${kodeMenu}${params}`);
    return res as TransListResponse;
  }

  /**
   * Get detail data for module
   */
  async getDetail(kodeMenu: string, myId: string): Promise<TransDetailResponse> {
    const res = await api.get(`/api/trans/${kodeMenu}/${myId}`);
    return res as TransDetailResponse;
  }

  /**
   * Approve transaction
   */
  async approve(kodeMenu: string, myId: string): Promise<{ success: boolean; message?: string }> {
    return api.request(`/api/trans/${kodeMenu}/${myId}/approve`, {
      method: 'POST',
    }) as Promise<{ success: boolean; message?: string }>;
  }

  /**
   * Batch approve
   */
  async batchApprove(myIds: string[]): Promise<{
    success: boolean;
    message?: string;
    results?: Array<{ MyID: string; status: string; reason?: string }>;
  }> {
    return api.request('/api/trans/batch-approve', {
      method: 'POST',
      body: JSON.stringify({ myIds }),
    }) as Promise<any>;
  }

  /**
   * Cancel transaction
   */
  async cancel(
    kodeMenu: string,
    myId: string,
    reason?: string
  ): Promise<{ success: boolean; message?: string }> {
    return api.request(`/api/trans/${kodeMenu}/${myId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }) as Promise<{ success: boolean; message?: string }>;
  }
}

// Export only if using per-module service
// For most modules, just use api from '@/lib/api' directly
// export const {module}Service = new {Module}Service();

// ============================================================================
// IMPORTANT: res.data pattern for Acc
// ============================================================================

/**
 * Acc uses fetch via ApiClient — NO .data.data needed
 *
 * ❌ KSP pattern (axios):
 *    service.getList().then(res => res.data.data)
 *
 * ✅ Acc pattern (fetch):
 *    const res = await api.get('/api/trans/JV001');
 *    res.columns  // already parsed
 *    res.rows     // already parsed
 *
 * See: fe-acc/lib/api.ts
 *    private async request<T>(endpoint, options): Promise<T> {
 *      const response = await fetch(...);
 *      return response.json();  // ← Already parsed!
 *    }
 */