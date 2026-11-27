/**
 * Database seed — SYSTEM RECORDS ONLY.
 * Creates: roles, the single Owner account, and the organization settings document.
 * It deliberately inserts NO branches, students, rooms or financial records.
 * Safe to re-run: existing documents are never overwritten.
 */
import 'reflect-metadata';
import mongoose from 'mongoose';
import * as bcrypt from 'bcryptjs';

// Import schema files directly (they are plain NestJS class + schema factories).
import { RoleSchema } from './modules/roles/roles.module';
import { UserSchema } from './modules/users/users.module';
import { SettingsSchema } from './modules/settings/settings.schema';
import { DEFAULT_ROLE_PERMISSIONS } from './common/permissions';

const ROLE_NAMES: Record<string, string> = {
  owner: 'Owner / Super Admin',
  admin: 'Admin',
  'branch-manager': 'Branch Manager',
  accountant: 'Accountant',
  warden: 'Warden',
  receptionist: 'Receptionist',
  staff: 'Staff',
  student: 'Student',
  guardian: 'Guardian',
};

const ROLE_DESCRIPTIONS: Record<string, string> = {
  owner: 'সম্পূর্ণ সিস্টেম মালিক — সব branch, সব permission',
  admin: 'কেন্দ্রীয় অ্যাডমিন — প্রায় সব কিছু manage করতে পারে',
  'branch-manager': 'নির্দিষ্ট branch-এর ম্যানেজার — নিজের branch-এর অপারেশন',
  accountant: 'হিসাব বিভাগ — fee, invoice, payment, accounting, report',
  warden: 'ওয়ার্ডেন — attendance, leave/outpass অনুমোদন, rooms, maintenance',
  receptionist: 'রিসেপশন — admission, visitor, check-in/check-out, document',
  staff: 'সাধারণ স্টাফ — notices ও নিজের attendance/leave দেখতে পারে',
  student: 'ছাত্র/ছাত্রী — নিজের profile, invoice, attendance, complaint, leave',
  guardian: 'অভিভাবক — লিঙ্কড student(s)-এর তথ্য দেখতে পারে',
};

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and add your MongoDB Atlas URI.');

  console.log('Connecting to MongoDB…');
  await mongoose.connect(uri, { retryWrites: true, serverSelectionTimeoutMS: 15_000 });
  console.log('Connected.');

  const Role = mongoose.model('Role', RoleSchema);
  const User = mongoose.model('User', UserSchema);
  const Settings = mongoose.model('Settings', SettingsSchema);

  // 1) Roles
  for (const [slug, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    await Role.updateOne(
      { slug },
      {
        $set: { permissions, isSystem: true, branchScoped: slug !== 'owner' && slug !== 'admin', name: ROLE_NAMES[slug] || slug, description: ROLE_DESCRIPTIONS[slug] || '' },
        $setOnInsert: { slug },
      },
      { upsert: true },
    );
    console.log(`✓ role: ${slug} (${permissions.includes('*') ? 'ALL' : permissions.length + ' permissions'})`);
  }

  // 2) Owner account (created once; re-running NEVER resets the password)
  const ownerEmail = (process.env.OWNER_EMAIL || 'owner@hostel.com').toLowerCase().trim();
  const existingOwner = await User.findOne({ email: ownerEmail });
  if (existingOwner) {
    console.log(`ℹ owner already exists (${ownerEmail}) — leaving it untouched.`);
  } else {
    const ownerPassword = process.env.OWNER_PASSWORD || 'ChangeMe@123';
    if (ownerPassword.length < 8) throw new Error('OWNER_PASSWORD must be at least 8 characters');
    const passwordHash = await bcrypt.hash(ownerPassword, 12);
    await User.create({
      name: process.env.OWNER_NAME || 'Hostel Owner',
      email: ownerEmail,
      passwordHash,
      roleSlug: 'owner',
      assignedBranches: [],
      status: 'active',
      mustChangePassword: true,
    });
    console.log(`✓ owner created: ${ownerEmail}  (please change the password after first login)`);
  }

  // 3) Organization settings singleton (created once)
  const existingSettings = await Settings.findOne({ key: 'org' });
  if (existingSettings) {
    console.log('ℹ settings already exist (key=org) — leaving them untouched.');
  } else {
    await Settings.create({
      key: 'org',
      orgName: process.env.ORG_NAME || 'আমার হোস্টেল',
      currency: 'BDT',
      timezone: 'Asia/Dhaka',
      language: 'bn',
      invoicePrefix: 'INV',
      invoiceDueDays: 7,
      lateFeeFlat: 50,
      lateFeePercent: 0,
      graceDays: 5,
      notifyEmail: true,
      notifySms: true,
      passwordMinLength: 8,
      sessionTimeoutMinutes: 60,
    });
    console.log('✓ organization settings created (BDT, Asia/Dhaka, বাংলা)');
  }

  await mongoose.disconnect();
  console.log('\nSeed complete. Log in at /login with the owner account.');
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
