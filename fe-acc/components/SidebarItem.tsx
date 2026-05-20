'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  path: string;
  isCollapsed: boolean;
  onClick?: () => void;
}

export function SidebarItem({ icon, label, path, isCollapsed, onClick }: SidebarItemProps) {
  const pathname = usePathname();
  const isActive = pathname === path || pathname.startsWith(path + '/');

  return (
    <Link
      href={path}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200',
        'hover:bg-gray-800',
        isActive
          ? 'bg-blue-600 text-white'
          : 'text-gray-300 hover:text-white'
      )}
      title={isCollapsed ? label : undefined}
    >
      <span className="flex-shrink-0 w-5 h-5">{icon}</span>
      <span
        className={cn(
          'font-medium text-sm whitespace-nowrap transition-all duration-200',
          isCollapsed ? 'opacity-0 w-0 overflow-hidden' : 'opacity-100'
        )}
      >
        {label}
      </span>
    </Link>
  );
}