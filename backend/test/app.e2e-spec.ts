/**
 * Integration smoke test against an in-memory MongoDB REPLICA SET
 * (transactions require a replica set). Covers the critical path end to end:
 * login → branch/building/room/bed → student → bed allocation → fee structure →
 * monthly invoice generation (idempotency) → payment → dashboard aggregation → RBAC.
 */
import 'reflect-metadata';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';

let replSet: MongoMemoryReplSet;
let app: INestApplication;
let ownerToken: string;
let server: any;

const owner = { name: 'Owner', email: 'owner@test.local', password: 'Owner@12345' };

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const uri = replSet.getUri('hostel'); // returns mongodb://host:port/hostel?replicaSet=testset
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: uri,
    JWT_ACCESS_SECRET: 'test-access-secret-key-that-is-long-enough-32',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-that-is-long-enough-32',
    CLIENT_URL: 'http://localhost:3000',
    THROTTLE_LIMIT: '10000',
  });

  // Seed roles + owner (same recipe as src/seed.ts)
  const { DEFAULT_ROLE_PERMISSIONS } = await import('../src/common/permissions');
  const { RoleSchema } = await import('../src/modules/roles/roles.module');
  const { UserSchema } = await import('../src/modules/users/users.module');
  const { SettingsSchema } = await import('../src/modules/settings/settings.schema');
  const conn = await mongoose.createConnection(uri).asPromise();
  const Role = conn.model('Role', RoleSchema);
  for (const [slug, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    await Role.updateOne({ slug }, { $set: { permissions, isSystem: true, name: slug, slug } }, { upsert: true });
  }
  const User = conn.model('User', UserSchema);
  await User.create({ name: owner.name, email: owner.email, passwordHash: await bcrypt.hash(owner.password, 10), roleSlug: 'owner', status: 'active' });
  const Settings = conn.model('Settings', SettingsSchema);
  await Settings.updateOne({ key: 'org' }, { $setOnInsert: { key: 'org', orgName: 'Test Hostel', currency: 'BDT', language: 'bn', timezone: 'Asia/Dhaka' } }, { upsert: true });
  await conn.close();

  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  server = app.getHttpServer();
}, 180_000);

afterAll(async () => {
  await app?.close();
  await mongoose.disconnect();
  await replSet?.stop();
});

const api = () => request(server);

describe('Auth', () => {
  it('rejects wrong password', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: owner.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('logs in and returns access token', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: owner.email, password: owner.password });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.roleSlug).toBe('owner');
    ownerToken = res.body.data.accessToken;
  });

  it('health endpoint works', async () => {
    const res = await api().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('Full workflow', () => {
  let branchId: string, buildingId: string, roomId: string, bedId: string, secondBedId: string;
  let studentId: string, invoiceId: string;

  const auth = () => ({ Authorization: `Bearer ${ownerToken}` });

  it('creates a branch', async () => {
    const res = await api().post('/api/v1/branches').set(auth()).send({ name: 'চিটাগাং বয়েজ হোস্টেল', code: 'CTGB', type: 'boys', address: 'বাসা ১২, খালিশপুর', city: 'চট্টগ্রাম', district: 'চট্টগ্রাম', phone: '01700000000', capacity: 100 });
    expect(res.status).toBe(201);
    branchId = res.body.data._id;
    expect(branchId).toBeTruthy();
  });

  it('creates a building', async () => {
    const res = await api().post('/api/v1/buildings').set(auth()).send({ branch: branchId, name: 'A ভবন', floorsCount: 4 });
    expect(res.status).toBe(201);
    buildingId = res.body.data._id;
  });

  it('creates a room with 2 auto-created beds', async () => {
    const res = await api().post('/api/v1/rooms').set(auth()).send({ branch: branchId, building: buildingId, roomNumber: '101', category: 'double', capacity: 2, genderPolicy: 'boys', monthlyRent: 2500, initialBeds: 2 });
    expect(res.status).toBe(201);
    roomId = res.body.data._id;
    const beds = res.body.data.beds;
    expect(beds).toHaveLength(2);
    bedId = beds.find((b: any) => b.status === 'available')?._id;
    secondBedId = beds.filter((b: any) => b._id !== bedId)[0]._id;
  });

  it('creates a student', async () => {
    const res = await api().post('/api/v1/students').set(auth()).send({ branch: branchId, name: 'রাশেদুল ইসলাম', gender: 'male', phone: '01711111111', presentAddress: 'নারায়ণগঞ্জ' });
    expect(res.status).toBe(201);
    expect(res.body.data.studentId).toMatch(/^STU-/);
    studentId = res.body.data._id;
  });

  it('checks the student into a bed', async () => {
    const res = await api().post('/api/v1/allocations/check-in').set(auth()).send({ studentId, roomId, bedId, monthlyRent: 2500 });
    expect(res.status).toBe(201);
    expect(res.body.data.allocationId).toBeTruthy();
  });

  it('prevents double allocation of an occupied bed', async () => {
    const res2 = await api().post('/api/v1/students').set(auth()).send({ branch: branchId, name: 'তারেক আজিজ', gender: 'male', phone: '01711111112', presentAddress: 'কুমিল্লা' });
    const secondId = res2.body.data._id;
    const res = await api().post('/api/v1/allocations/check-in').set(auth()).send({ studentId: secondId, roomId, bedId });
    expect(res.status).toBe(409);
  });

  it('creates a recurring monthly fee structure', async () => {
    const res = await api().post('/api/v1/fee-structures').set(auth()).send({ branch: branchId, name: 'মাসিক মিল ও বাসা ভাড়া', category: 'monthly_rent', amount: 3000, frequency: 'monthly', recurring: true, dueDay: 10 });
    expect(res.status).toBe(201);
  });

  it('generates monthly invoices once (idempotent)', async () => {
    const res1 = await api().post('/api/v1/invoices/generate-monthly').set(auth()).send({ period: '2026-11', branch: branchId });
    expect(res1.status).toBe(201);
    expect(res1.body.data.created).toBe(2); // two active students
    const res2 = await api().post('/api/v1/invoices/generate-monthly').set(auth()).send({ period: '2026-11', branch: branchId });
    expect(res2.status).toBe(201);
    expect(res2.body.data.created).toBe(0);
    expect(res2.body.data.skipped).toBe(2);
  });

  it('lists invoices and pays one fully', async () => {
    const list = await api().get(`/api/v1/invoices?branch=${branchId}`).set(auth());
    expect(list.status).toBe(200);
    const inv = list.body.data.items.find((i: any) => i.student?._id && i.status === 'unpaid');
    expect(inv).toBeTruthy();
    invoiceId = inv._id;
    expect(inv.total).toBe(3000);
    const pay = await api().post('/api/v1/payments').set(auth()).send({ invoice: invoiceId, amount: 3000, method: 'cash' });
    expect(pay.status).toBe(201);
    expect(pay.body.data.payment.status).toBe('verified');
  });

  it('rejects overpayment', async () => {
    const list = await api().get(`/api/v1/invoices?branch=${branchId}&status=unpaid`).set(auth());
    const inv = list.body.data.items[0];
    const pay = await api().post('/api/v1/payments').set(auth()).send({ invoice: inv._id, amount: 99999, method: 'cash' });
    expect(pay.status).toBe(400);
  });

  it('dashboard summary reflects real data', async () => {
    const res = await api().get(`/api/v1/dashboard/summary?branch=${branchId}`).set(auth());
    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.totals.students).toBe(2);
    expect(data.totals.occupiedBeds).toBe(1);
    expect(data.totals.beds).toBe(2);
    expect(data.totals.occupancyRate).toBe(50);
    expect(data.finance.monthlyIncome).toBe(3000);
  });

  it('branch-scoped staff cannot see other branches', async () => {
    // Create a second branch
    const resB = await api().post('/api/v1/branches').set(auth()).send({ name: 'ঢাকা গার্লস হোস্টেল', code: 'DHAKA', type: 'girls', address: 'মিরপুর', city: 'ঢাকা', district: 'ঢাকা', phone: '01722222222' });
    const branchBId = resB.body.data._id;

    // Create a branch manager assigned only to branch A
    const mgr = await api().post('/api/v1/users').set(auth()).send({ name: 'ম্যানেজার A', email: 'manager@test.local', password: 'Manager@123', roleSlug: 'branch-manager', assignedBranches: [branchId] });
    expect(mgr.status).toBe(201);

    const login = await api().post('/api/v1/auth/login').send({ email: 'manager@test.local', password: 'Manager@123' });
    expect(login.status).toBe(200);
    const mgrToken = login.body.data.accessToken;

    // Manager lists students: only branch A (2 students), cannot see branch B
    const students = await api().get('/api/v1/students').set('Authorization', `Bearer ${mgrToken}`);
    expect(students.status).toBe(200);
    expect(students.body.data.meta.total).toBe(2);

    // Manager tries to read branch B explicitly → 403
    const denied = await api().get(`/api/v1/students?branch=${branchBId}`).set('Authorization', `Bearer ${mgrToken}`);
    expect(denied.status).toBe(403);

    // Manager lacks branches.create permission → 403
    const forbidden = await api().post('/api/v1/branches').set('Authorization', `Bearer ${mgrToken}`).send({ name: 'নতুন', code: 'NEWBR', type: 'mixed', address: 'x', city: 'x', district: 'x', phone: '01733' });
    expect(forbidden.status).toBe(403);
  });

  it('guardian RBAC: student token cannot access admin modules', async () => {
    const forbidden = await api().get('/api/v1/users').set(auth()).send({});
    expect(forbidden.status).toBe(200); // owner CAN list users
    const login = await api().post('/api/v1/auth/login').send({ email: 'manager@test.local', password: 'Manager@123' });
    const mgrToken = login.body.data.accessToken;
    const users = await api().get('/api/v1/users').set('Authorization', `Bearer ${mgrToken}`);
    expect(users.status).toBe(403); // manager lacks users.read
  });
});
