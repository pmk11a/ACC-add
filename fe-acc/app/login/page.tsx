import { LoginForm } from '@/components/LoginForm';

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Sistem Informasi</h1>
          <p className="text-gray-500">Silakan masuk dengan kredensial Anda</p>
        </div>

        <LoginForm />
      </div>
    </div>
  );
}