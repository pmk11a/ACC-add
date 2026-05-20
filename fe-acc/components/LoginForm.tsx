'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { useMenuStore } from '@/store/menuStore';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

interface LoginFormProps {
  className?: string;
}

export function LoginForm({ className }: LoginFormProps) {
  const [userid, setUserid] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const { login, error, clearError } = useAuthStore();
  const { setMenus } = useMenuStore();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!userid.trim() || !password.trim()) return;

    setIsSubmitting(true);
    clearError();

    const result = await login(userid, password);

    if (!result.success) {
      setIsSubmitting(false);
      return;
    }

    // Fetch menu after successful login
    try {
      const menuRes = await api.getMenu();
      if (menuRes.success && menuRes.menus) {
        setMenus(menuRes.menus);
      }
    } catch {
      // Menu fetch failed, use empty menu
    }

    setIsSubmitting(false);
    router.push('/dashboard');
  };

  return (
    <form onSubmit={handleSubmit} className={cn('space-y-4', className)}>
      <div>
        <label htmlFor="userid" className="block text-sm font-medium text-gray-700 mb-1">
          User ID
        </label>
        <input
          id="userid"
          type="text"
          value={userid}
          onChange={(e) => setUserid(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
          placeholder="Masukkan User ID"
          required
          disabled={isSubmitting}
          autoComplete="username"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
          placeholder="Masukkan Password"
          required
          disabled={isSubmitting}
          autoComplete="current-password"
        />
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting || !userid.trim() || !password.trim()}
        className="w-full py-2.5 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isSubmitting ? 'Memproses...' : 'Masuk'}
      </button>
    </form>
  );
}