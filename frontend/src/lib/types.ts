// Shared TypeScript types mirroring the backend API contracts

export interface ApiError {
  message: string;
  code?: string;
  details?: unknown;
  path?: string;
  timestamp?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: ApiError;
}

export interface Paginated<T> {
  items: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export type RoleSlug =
  | 'owner'
  | 'admin'
  | 'branch-manager'
  | 'accountant'
  | 'warden'
  | 'receptionist'
  | 'staff'
  | 'student'
  | 'guardian';

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  roleSlug: RoleSlug | string;
  assignedBranches: string[];
  avatarUrl?: string;
  mustChangePassword?: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export type HostelType = 'boys' | 'girls' | 'mixed';
export type HostelGenderPolicy = 'boys' | 'girls' | 'mixed';
export type BedStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export type StudentStatus = 'active' | 'graduated' | 'left' | 'suspended';
export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'overdue' | 'cancelled';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank' | 'card' | 'sslcommerz' | 'online';
