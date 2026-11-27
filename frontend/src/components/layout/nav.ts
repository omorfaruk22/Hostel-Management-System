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
  labelKey?: string;
  icon: LucideIcon;
  /** allowed admin-side roles; undefined = every authenticated admin role */
  roles?: string[];
}
export interface NavSection {
  title: string;
  titleEn: string;
  items: NavItem[];
}

const ALL = undefined;                    // all staff roles
const MGMT = ['owner', 'admin', 'branch-manager'];
const FINANCE = ['owner', 'admin', 'accountant'];
const FRONT = ['owner', 'admin', 'branch-manager', 'receptionist'];
const WARDEN = ['owner', 'admin', 'branch-manager', 'warden'];

export const ADMIN_NAV: NavSection[] = [
  {
    title: 'ওভারভিউ', titleEn: 'Overview',
    items: [
      { href: '/dashboard', label: 'ড্যাশবোর্ড', labelEn: 'Dashboard', labelKey: 'dashboard', icon: LayoutDashboard, roles: ALL },
    ],
  },
  {
    title: 'শাখা ও অবকাঠামো', titleEn: 'Branch & Infrastructure',
    items: [
      { href: '/branches', label: 'শাখাসমূহ', labelEn: 'Branches', labelKey: 'branches', icon: Building2, roles: MGMT },
      { href: '/buildings', label: 'ভবন', labelEn: 'Buildings', labelKey: 'buildings', icon: Landmark, roles: MGMT },
      { href: '/floors', label: 'তলা', labelEn: 'Floors', labelKey: 'floors', icon: Layers3, roles: MGMT },
      { href: '/rooms', label: 'রুম', labelEn: 'Rooms', labelKey: 'rooms', icon: DoorOpen, roles: MGMT },
      { href: '/beds', label: 'বেড', labelEn: 'Beds', labelKey: 'beds', icon: BedDouble, roles: MGMT },
    ],
  },
  {
    title: 'শিক্ষার্থী', titleEn: 'Students',
    items: [
      { href: '/students', label: 'শিক্ষার্থী', labelEn: 'Students', labelKey: 'students', icon: GraduationCap, roles: [...WARDEN, 'accountant', 'receptionist'] },
      { href: '/admissions', label: 'ভর্তি', labelEn: 'Admissions', labelKey: 'admissions', icon: UserPlus, roles: [...WARDEN, 'receptionist'] },
      { href: '/guardians', label: 'অভিভাবক', labelEn: 'Guardians', labelKey: 'guardians', icon: UsersRound, roles: [...WARDEN, 'receptionist'] },
      { href: '/allocations', label: 'রুম বরাদ্দ', labelEn: 'Allocation', labelKey: 'allocations', icon: Bed, roles: [...WARDEN, 'receptionist'] },
    ],
  },
  {
    title: 'অর্থায়ন', titleEn: 'Finance',
    items: [
      { href: '/fee-structures', label: 'ফি কাঠামো', labelEn: 'Fee Structure', labelKey: 'feeStructures', icon: Tags, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/invoices', label: 'ইনভয়েস', labelEn: 'Invoices', labelKey: 'invoices', icon: FileText, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/payments', label: 'পেমেন্ট', labelEn: 'Payments', labelKey: 'payments', icon: BadgeDollarSign, roles: [...FINANCE, 'branch-manager', 'receptionist'] },
      { href: '/accounting', label: 'হিসাব / লেজার', labelEn: 'Accounting', labelKey: 'accounting', icon: BookOpenCheck, roles: FINANCE },
      { href: '/reports', label: 'রিপোর্টসমূহ', labelEn: 'Reports', labelKey: 'reports', icon: BarChart3, roles: [...FINANCE, 'branch-manager'] },
    ],
  },
  {
    title: 'কার্যক্রম', titleEn: 'Operations',
    items: [
      { href: '/attendance', label: 'উপস্থিতি', labelEn: 'Attendance', labelKey: 'attendance', icon: CalendarCheck2, roles: WARDEN },
      { href: '/leave', label: 'ছুটি', labelEn: 'Leave', labelKey: 'leave', icon: CalendarClock, roles: [...WARDEN, 'staff'] },
      { href: '/outpass', label: 'আউটপাস', labelEn: 'Outpass', labelKey: 'outpass', icon: LogOut, roles: WARDEN },
      { href: '/visitors', label: 'পরিদর্শক', labelEn: 'Visitors', labelKey: 'visitors', icon: UserCheck, roles: [...WARDEN, 'receptionist'] },
      { href: '/meals', label: 'মিল', labelEn: 'Meals', labelKey: 'meals', icon: UtensilsCrossed, roles: WARDEN },
    ],
  },
  {
    title: 'সুবিধা ও সেবা', titleEn: 'Facilities & Services',
    items: [
      { href: '/complaints', label: 'অভিযোগ', labelEn: 'Complaints', labelKey: 'complaints', icon: Megaphone, roles: ALL },
      { href: '/maintenance', label: 'রক্ষণাবেক্ষণ', labelEn: 'Maintenance', labelKey: 'maintenance', icon: Wrench, roles: [...WARDEN, 'receptionist'] },
      { href: '/inventory', label: 'ইনভেন্টরি', labelEn: 'Inventory', labelKey: 'inventory', icon: Package, roles: ['owner', 'admin', 'branch-manager', 'warden'] },
    ],
  },
  {
    title: 'স্টাফ', titleEn: 'Staff',
    items: [
      { href: '/portal/staff', label: 'স্টাফ', labelEn: 'Staff', icon: HardHat, roles: MGMT },
      { href: '/payroll', label: 'বেতন', labelEn: 'Payroll', labelKey: 'payroll', icon: BadgeDollarSign, roles: FINANCE },
    ],
  },
  {
    title: 'সিস্টেম', titleEn: 'System',
    items: [
      { href: '/notices', label: 'নোটিশ', labelEn: 'Notices', labelKey: 'notices', icon: Megaphone, roles: ALL },
      { href: '/notifications', label: 'বিজ্ঞপ্তি', labelEn: 'Notifications', labelKey: 'notifications', icon: BellRing, roles: ALL },
      { href: '/users', label: 'ব্যবহারকারী', labelEn: 'Users', labelKey: 'users', icon: UsersRound, roles: ['owner', 'admin'] },
      { href: '/roles', label: 'ভূমিকা ও অনুমতি', labelEn: 'Roles', labelKey: 'roles', icon: ShieldCheck, roles: ['owner', 'admin'] },
      { href: '/settings', label: 'সেটিংস', labelEn: 'Settings', labelKey: 'settings', icon: Settings, roles: ['owner', 'admin'] },
      { href: '/audit-logs', label: 'নিরীক্ষা লগ', labelEn: 'Audit Logs', labelKey: 'auditLogs', icon: ScrollText, roles: ['owner', 'admin'] },
    ],
  },
];

export interface PortalNavItem {
  href: string;
  label: string;
  labelEn: string;
  icon: string;
}

export const PORTAL_NAV: Record<'student' | 'guardian' | 'staff', PortalNavItem[]> = {
  student: [
    { href: '/portal/student', label: 'ওভারভিউ', labelEn: 'Overview', icon: 'LayoutDashboard' },
    { href: '/portal/student/invoices', label: 'আমার ইনভয়েস', labelEn: 'My Invoices', icon: 'FileText' },
    { href: '/portal/student/payments', label: 'আমার পেমেন্ট', labelEn: 'My Payments', icon: 'BadgeDollarSign' },
    { href: '/portal/student/attendance', label: 'উপস্থিতি', labelEn: 'Attendance', icon: 'CalendarCheck2' },
    { href: '/portal/student/leave', label: 'ছুটির আবেদন', labelEn: 'Leave Application', icon: 'CalendarClock' },
    { href: '/portal/student/complaints', label: 'অভিযোগ', labelEn: 'Complaints', icon: 'Megaphone' },
    { href: '/portal/student/notices', label: 'নোটিশ', labelEn: 'Notices', icon: 'BellRing' },
    { href: '/portal/student/profile', label: 'প্রোফাইল', labelEn: 'Profile', icon: 'UserRound' },
  ],
  guardian: [
    { href: '/portal/guardian', label: 'ওভারভিউ', labelEn: 'Overview', icon: 'LayoutDashboard' },
    { href: '/portal/guardian/children', label: 'আমার সন্তান', labelEn: 'My Children', icon: 'GraduationCap' },
    { href: '/portal/guardian/invoices', label: 'ইনভয়েস', labelEn: 'Invoices', icon: 'FileText' },
    { href: '/portal/guardian/payments', label: 'পেমেন্ট', labelEn: 'Payments', icon: 'BadgeDollarSign' },
    { href: '/portal/guardian/complaints', label: 'অভিযোগ', labelEn: 'Complaints', icon: 'Megaphone' },
    { href: '/portal/guardian/notices', label: 'নোটিশ', labelEn: 'Notices', icon: 'BellRing' },
    { href: '/portal/guardian/profile', label: 'প্রোফাইল', labelEn: 'Profile', icon: 'UserRound' },
  ],
  staff: [
    { href: '/portal/staff', label: 'ওভারভিউ', labelEn: 'Overview', icon: 'LayoutDashboard' },
    { href: '/portal/staff/attendance', label: 'উপস্থিতি', labelEn: 'Attendance', icon: 'CalendarCheck2' },
    { href: '/portal/staff/leave', label: 'ছুটির আবেদন', labelEn: 'Leave Application', icon: 'CalendarClock' },
    { href: '/portal/staff/complaints', label: 'অভিযোগ', labelEn: 'Complaints', icon: 'Megaphone' },
    { href: '/portal/staff/notices', label: 'নোটিশ', labelEn: 'Notices', icon: 'BellRing' },
    { href: '/portal/staff/profile', label: 'প্রোফাইল', labelEn: 'Profile', icon: 'UserRound' },
  ],
};
