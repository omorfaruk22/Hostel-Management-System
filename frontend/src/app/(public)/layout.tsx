import Link from 'next/link';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f4f7f6]">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-lg font-black text-white">হ</span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold text-slate-800">হোস্টেল ম্যানেজমেন্ট</span>
              <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-brand-600">Enterprise Multi-Branch</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-[13px] font-semibold text-slate-600">
            <Link href="/" className="rounded-lg px-3 py-2 hover:bg-slate-100">হোম</Link>
            <Link href="/about" className="rounded-lg px-3 py-2 hover:bg-slate-100">আমাদের সম্পর্কে</Link>
            <Link href="/contact" className="rounded-lg px-3 py-2 hover:bg-slate-100">যোগাযোগ</Link>
            <Link href="/login" className="ml-1 rounded-lg bg-brand-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-brand-700">লগইন</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200/70 bg-sidebar-950 text-slate-400">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
          <div>
            <p className="font-extrabold text-white">হোস্টেল ম্যানেজমেন্ট সিস্টেম</p>
            <p className="mt-2 leading-relaxed">মাল্টি-ব্রাঞ্চ এন্টারপ্রাইজ হোস্টেল পরিচালনা প্ল্যাটফর্ম — ভর্তি থেকে হিসাব পর্যন্ত সব এক জায়গায়।</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">দ্রুত লিংক</p>
            <ul className="mt-2 space-y-1.5">
              <li><Link href="/about" className="hover:text-white">আমাদের সম্পর্কে</Link></li>
              <li><Link href="/contact" className="hover:text-white">যোগাযোগ</Link></li>
              <li><Link href="/login" className="hover:text-white">লগইন</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">পোর্টাল</p>
            <p className="mt-2 leading-relaxed">শিক্ষার্থী, অভিভাবক ও স্টাফ — সবার জন্য আলাদা পোর্টাল।</p>
            <Link href="/login" className="mt-3 inline-block rounded-lg border border-slate-700 px-4 py-2 text-[12px] font-bold text-slate-200 hover:border-brand-400 hover:text-brand-300">পোর্টালে প্রবেশ করুন →</Link>
          </div>
        </div>
        <div className="border-t border-white/5 py-3 text-center text-[11px] text-slate-600">© {new Date().getFullYear()} হোস্টেল ম্যানেজমেন্ট সিস্টেম। সর্বস্বত্ব সংরক্ষিত।</div>
      </footer>
    </div>
  );
}
