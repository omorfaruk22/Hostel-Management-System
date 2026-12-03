import Link from 'next/link';
import { PublicHeader } from '@/components/public-header';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f4f7f6]">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200/70 bg-sidebar-950 text-slate-400">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
          <div>
            <p className="font-extrabold text-white">Hostel Management System</p>
            <p className="mt-2 leading-relaxed">Multi-branch enterprise hostel operations platform — everything from admission to accounting in one place.</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Quick Links</p>
            <ul className="mt-2 space-y-1.5">
              <li><Link href="/about" className="hover:text-white">About us</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
              <li><Link href="/login" className="hover:text-white">Login</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Portals</p>
            <p className="mt-2 leading-relaxed">Separate portals for students, guardians and staff.</p>
            <Link href="/login" className="mt-3 inline-block rounded-lg border border-slate-700 px-4 py-2 text-[12px] font-bold text-slate-200 hover:border-brand-400 hover:text-brand-300">Enter the portal →</Link>
          </div>
        </div>
        <div className="border-t border-white/5 py-3 text-center text-[11px] text-slate-600">© {new Date().getFullYear()} Hostel Management System। All rights reserved।</div>
      </footer>
    </div>
  );
}
