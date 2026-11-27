import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Types } from 'mongoose';

export interface ScopedUser {
  id: string;
  isSuper?: boolean; // owner/admin with '*'
  branches: string[]; // assigned branch ids
}

/**
 * Central branch authorization. Every branch-scoped module MUST resolve
 * its branch filter through this service instead of trusting client input.
 */
@Injectable()
export class BranchScopeService {
  /** Returns a mongoose-compatible filter fragment for the branch field. */
  filter(user: ScopedUser, requestedBranch?: string, field = 'branch'): Record<string, unknown> {
    if (requestedBranch && !Types.ObjectId.isValid(String(requestedBranch))) {
      throw new BadRequestException('শাখার আইডি সঠিক নয়');
    }
    if (user?.isSuper) {
      return requestedBranch ? { [field]: new Types.ObjectId(requestedBranch) } : {};
    }
    const assigned = (user?.branches || []).map((b) => String(b));
    if (requestedBranch) {
      if (!assigned.includes(String(requestedBranch))) {
        throw new ForbiddenException('এই branch-এ আপনার access নেই');
      }
      return { [field]: new Types.ObjectId(requestedBranch) };
    }
    if (assigned.length === 0) {
      // Non-super user with no branch assignment can see nothing.
      return { [field]: { $in: [] } };
    }
    return { [field]: { $in: assigned.map((b) => new Types.ObjectId(b)) } };
  }

  /** Throws unless the user may access the given branch. */
  assert(user: ScopedUser, branchId?: string | Types.ObjectId | null): void {
    if (!branchId) throw new ForbiddenException('Branch উল্লেখ করা হয়নি');
    if (user?.isSuper) return;
    const assigned = (user?.branches || []).map(String);
    if (!assigned.includes(String(branchId))) {
      throw new ForbiddenException('এই branch-এ আপনার access নেই');
    }
  }

  /** Picks the effective branch for a write operation (requested or single assigned). */
  resolveWriteBranch(user: ScopedUser, requestedBranch?: string): string {
    if (requestedBranch) {
      if (!Types.ObjectId.isValid(String(requestedBranch))) {
        throw new BadRequestException('শাখার আইডি সঠিক নয়');
      }
      this.assert(user, requestedBranch);
      return String(requestedBranch);
    }
    if (user?.isSuper) {
      if (!requestedBranch) throw new ForbiddenException('branch field প্রয়োজন');
      return String(requestedBranch);
    }
    const assigned = user?.branches || [];
    if (assigned.length === 1) return String(assigned[0]);
    throw new ForbiddenException('আপনি কোন branch-এর জন্য কাজ করছেন তা উল্লেখ করুন (branch ফিল্ড)');
  }
}
