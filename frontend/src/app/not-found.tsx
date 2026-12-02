import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f4f7f6] px-6 text-center dark:bg-[#0c1414]">
      <p className="text-6xl font-black tracking-tight text-brand-600">404</p>
      <h1 className="mt-3 text-xl font-bold text-slate-800 dark:text-slate-100">This page does not exist</h1>
      <p className="mt-1 max-w-md text-sm text-slate-500">The link may be broken or the page was moved. Let us take you back home.</p>
      <Link href="/" className="mt-6 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700">
        Back to home
      </Link>
    </main>
  );
}
