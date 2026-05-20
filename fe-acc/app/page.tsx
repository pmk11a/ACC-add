import { redirect } from 'next/navigation';
import { api } from '@/lib/api';

export default function Home() {
  if (api.isAuthenticated()) {
    redirect('/dashboard');
  }
  redirect('/login');
}