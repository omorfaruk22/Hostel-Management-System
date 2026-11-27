import {
  LayoutDashboard, Building2, Landmark, Layers3, DoorOpen, BedDouble, GraduationCap,
  UserPlus, UsersRound, Bed, Tags, FileText, BadgeDollarSign, BookOpenCheck, CalendarCheck2,
  CalendarClock, LogOut, UserCheck, UtensilsCrossed, Megaphone, Wrench, HardHat, Package,
  BellRing, BarChart3, Settings, ScrollText, ShieldCheck, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  labelEn: string;
  icon: LucideIcon;
  /** allowed admin-side roles; undefined = every authenticated admin role */
  roles?: string[];
}
export interface NavSection {
  title: string;
  items: NavItem[];
}

const ALL = undefined;                    // all staff roles
const MGMT = ['owner', 'admin', 'branch-manager'];
const FINANCE = ['owner', 'admin', 'accountant'];
const FRONT = ['owner', 'admin', 'branch-manager', 'receptionist'];
const WARDEN = ['owner', 'admin', 'branch-manager', 'warden'];

export const ADMIN_NAV: NavSection[] = [
  {
    title: 'ওভারভিউ',
    items: [
      { href: '/dashboard', label: 'ড্যাশবোর্ড', labelEn: 'Dashboard', icon: LayoutDashboard, roles: ALL },
    ],
  },
  {
    title: 'শাখা ও অবকাঠামো',
    items: [
      { href: '/branches', label: 'শাখাসমূহ', labelEn: 'Branches', icon: Building2, roles: MGMT },
      { href: '/buildings', label: 'ভবন', labelEn: 'Buildings', icon: Landmark, roles: MGMT },
      { href: '/floors', label: 'তলা', labelEn: 'Floors', icon: Layers3, roles: MGMT },
      { href: '/rooms', label: 'রুম', labelEn: 'Rooms', icon: DoorOpen, roles: MGMT },
      { href: '/beds', label: 'বেড', labelEn: 'Beds', icon: BedDouble, roles: MGMT },
    ],
  },
  {
    title: 'শিক্ষার্থী',
    items: [
      { href: '/students', label: 'শিক্ষার্থী', labelEn: 'Students', icon: GraduationCap, roles: [...WARDEN, 'accountant', 'receptionist'] },
      { href: '/admissions', label: 'ভর্তি', labelEn: 'Admissions', icon: UserPlus, roles: [...WARDEN, 'receptionist'] },
      { href: '/guardians', label: 'অভিভাবক', labelEn: 'Guardians', icon: UsersRound, roles: [...WARDEN, 'receptionist'] },
      { href: '/allocations', label: 'রুম বরাদ্দ', labelEn: 'Allocation', icon: Bed, roles: [...WARDEN, 'receptionist'] },
    ],
  },
  {
    title: 'অর্থায়ন',
    items: [
      { href: '/fee-structures', label: 'ফি কাঠামো', labelEn: 'Fee Structure', icon: Tags, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/invoices', label: 'ইনভয়েস', labelEn: 'Invoices', icon: FileText, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/payments', label: 'পেমেন্ট', labelEn: 'Payments', icon: BadgeDollarSign, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/accounting', label: 'হিসাব / লেজার', labelEn: 'Accounting', icon: BookOpenCheck, roles: FINANCE },
      { href: '/reports', label: 'রিপোর্টসমূহ', labelEn: 'Reports', icon: BarChart3, roles: [...FINANCE, 'branch-manager'] },
    ],
  },
  {
    title: 'কার্যক্রম',
    items: [
      { href: '/attendance', label: 'উপস্থিতি', labelEn: 'Attendance', icon: CalendarCheck2, roles: WARDEN },
      { href: '/leave', label: 'ছুটি', labelEn: 'Leave', icon: CalendarClock, roles: [...WARDEN, 'staff'] },
      { href: '/outpass', label: 'আউটপাস', labelEn: 'Outpass', icon: LogOut, roles: WARDEN },
      { href: '/visitors', label: 'পরিদর্শক', labelEn: 'Visitors', icon: UserCheck, roles: [...WARDEN, 'receptionist'] },
      { href: '/meals', label: 'মিল', labelEn: 'Meals', icon: UtensilsCrossed, roles: WARDEN },
    ],
  },
  {
    title: 'সুবিধা ও সেবা',
    items: [
      { href: '/complaints', label: 'অভিযোগ', labelEn: 'Complaints', icon: Megaphone, roles: ALL },
      { href: '/maintenance', label: 'রক্ষণাবেক্ষণ', labelEn: 'Maintenance', icon: Wrench, roles: [...WARDEN, 'receptionist'] },
      { href: '/inventory', label: 'ইনভেন্টরি', labelEn: 'Inventory', icon: Package, roles: ['owner', 'admin', 'branch-manager', 'warden'] },
    ],
  },
  {
    title: 'স্টাফ',
    items: [
      { href: '/portal/staff', label: 'স্টাফ', labelEn: 'Staff', icon: HardHat, roles: MGMT },
      { href: '/payroll', label: 'বেতন', labelEn: 'Payroll', icon: BadgeDollarSign, roles: FINANCE },
    ],
  },
  {
    title: 'সিস্টেম',
    items: [
      { href: '/notices', label: 'নোটিশ', labelEn: 'Notices', icon: Megaphone, roles: ALL },
      { href: '/notifications', label: 'বিজ্ঞপ্তি', labelEn: 'Notifications', icon: BellRing, roles: ALL },
      { href: '/users', label: 'ব্যবহারকারী', labelEn: 'Users', icon: UsersRound, roles: ['owner', 'admin'] },
      { href: '/roles', label: 'ভূমিকা ও অনুমতি', labelEn: 'Roles', icon: ShieldCheck, roles: ['owner', 'admin'] },
      { href: '/settings', label: 'সেটিংস', labelEn: 'Settings', icon: Settings, roles: ['owner', 'admin'] },
      { href: '/audit-logs', label: 'নিরীক্ষা লগ', labelEn: 'Audit Logs', icon: ScrollText, roles: ['owner', 'admin'] },
    ],
  },
];

export const PORTAL_NAV = {
  student: [
    { href: '/portal/student', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/student/invoices', label: 'আমার ইনভয়েস', icon: 'FileText' },
    { href: '/portal/student/payments', label: 'আমার পেমেন্ট', icon: 'BadgeDollarSign' },
    { href: '/portal/student/attendance', label: 'উপস্থিতি', icon: 'CalendarCheck2' },
    { href: '/portal/student/leave', label: 'ছুটির আবেদন', icon: 'CalendarClock' },
    { href: '/portal/student/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/student/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/student/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
  guardian: [
    { href: '/portal/guardian', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/guardian/children', label: 'আমার সন্তান', icon: 'GraduationCap' },
    { href: '/portal/guardian/invoices', label: 'ইনভয়েস', icon: 'FileText' },
    { href: '/portal/guardian/payments', label: 'পেমেন্ট', icon: 'BadgeDollarSign' },
    { href: '/portal/guardian/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/guardian/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/guardian/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
  staff: [
    { href: '/portal/staff', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/staff/attendance', label: 'উপস্থিতি', icon: 'CalendarCheck2' },
    { href: '/portal/staff/leave', label: 'ছুটির আবেদন', icon: 'CalendarClock' },
    { href: '/portal/staff/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/staff/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/staff/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
} as const;
