'use client';

import Link from 'next/link';
import { Target, Heart, ShieldCheck, Building2 } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">আমাদের সম্পর্কে</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-800">হোস্টেল ম্যানেজমেন্ট সিস্টেম</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">বাংলাদেশের বহু-শাখা হোস্টেল অপারেশনকে কাগজ-কলম থেকে সম্পূর্ণ ডিজিটালে নেওয়ার একটি এন্টারপ্রাইজ প্ল্যাটফর্ম। একজন মালিক, অনেক শাখা — সব কিছুর হিসাব এক জায়গায়।</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          { icon: Target, title: 'আমাদের লক্ষ্য', desc: 'হোস্টেল পরিচালনার প্রতিটি ধাপ — ভর্তি থেকে আয়ের হিসাব — নির্ভুল, দ্রুত ও স্বচ্ছ করা।' },
          { icon: Heart, title: 'বিশ্বাস ও নিরাপত্তা', desc: 'শিক্ষার্থীদের ব্যক্তিগত তথ্য এনক্রিপ্টেড, অ্যাক্সেস নিয়ন্ত্রিত, প্রতিটি কাজ অডিটে থাকে।' },
          { icon: Building2, title: 'মাল্টি-ব্রাঞ্চ প্রথম', desc: 'শাখাভিত্তিক ডেটা আলাদা, কিন্তু রিপোর্ট ও তদারকি সেন্ট্রাল — ঠিক যেমন একটি বড় প্রতিষ্ঠান চায়।' },
          { icon: ShieldCheck, title: 'সততা', desc: 'কোনো ডেমো ডেটা নেই। যা দেখবেন সব আপনার নিজের প্রকৃত ডেটা।' },
        ].map((v) => (
          <div key={v.title} className="rounded-2xl border border-slate-200 bg-white p-6">
            <v.icon size={22} className="text-brand-600" strokeWidth={1.8} />
            <h2 className="mt-3 font-extrabold text-slate-800">{v.title}</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-500">{v.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 rounded-2xl bg-sidebar-950 p-8 text-center text-white">
        <p className="text-xl font-extrabold">আপনার হোস্টেল নিয়ে আলোচনা করতে চান?</p>
        <p className="mt-1.5 text-sm text-slate-400">যোগাযোগ পেজে মেসেজ পাঠান — আমরা সাধারণত ২৪ ঘণ্টার মধ্যে উত্তর দিই।</p>
        <Link href="/contact" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-500 px-6 py-3 font-bold text-white hover:bg-brand-400">যোগাযোগ করুন</Link>
      </div>
    </div>
  );
}
