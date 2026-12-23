import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentAdmin } from '@/app/lib/admin/auth';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage() {
    if (await currentAdmin()) redirect('/');
    return (
        <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-12">
            <p className="font-playfair text-xl font-extrabold text-brand">Tuah Suci Homestay</p>
            <LoginForm />
        </main>
    );
}
