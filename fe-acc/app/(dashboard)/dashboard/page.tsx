'use client';

import { useAuthStore } from '@/store/authStore';

export default function DashboardPage() {
  const { user, logout } = useAuthStore();

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        </div>

        <div className="bg-gray-50 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Profil User</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-gray-500">User ID</span>
              <p className="font-medium text-gray-900">{user?.userid || '-'}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Nama</span>
              <p className="font-medium text-gray-900">{user?.nama || '-'}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Kode Bagian</span>
              <p className="font-medium text-gray-900">{user?.kodeBag || '-'}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Status</span>
              <p className="font-medium text-gray-900">{user?.status || '-'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}