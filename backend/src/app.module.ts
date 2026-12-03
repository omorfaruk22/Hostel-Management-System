import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { validateEnv } from './config/env.validation';
import { ResponseInterceptor } from './common/response.interceptor';
import { GlobalExceptionFilter } from './common/http-exception.filter';
import { AuditModule } from './common/audit.service';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard, PermissionsGuard } from './common/guards';
import { AppController } from './app.controller';

import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { SettingsModule } from './modules/settings/settings.module';
import { BranchesModule } from './modules/branches/branches.module';
import { BuildingsModule } from './modules/infrastructure/buildings.module';
import { FloorsModule } from './modules/infrastructure/floors.module';
import { RoomsModule } from './modules/infrastructure/rooms.module';
import { BedsModule } from './modules/infrastructure/beds.module';
import { StudentsModule } from './modules/students/students.module';
import { GuardiansModule } from './modules/guardians/guardians.module';
import { AdmissionsModule } from './modules/admissions/admissions.module';
import { AllocationsModule } from './modules/allocations/allocations.module';
import { FeesModule } from './modules/fees/fees.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AccountingModule } from './modules/accounting/accounting.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { LeaveModule } from './modules/leave/leave.module';
import { OutpassModule } from './modules/outpass/outpass.module';
import { VisitorsModule } from './modules/visitors/visitors.module';
import { MealsModule } from './modules/meals/meals.module';
import { ComplaintsModule } from './modules/complaints/complaints.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { StaffModule } from './modules/staff/staff.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { NoticesModule } from './modules/notices/notices.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PortalModule } from './modules/portal/portal.module';
import { PublicInfoModule } from './modules/public-info/public-info.module';
import { UploadsModule } from './modules/uploads/uploads.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv, envFilePath: ['.env', '.env.local'] }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI'),
        autoIndex: config.get<string>('NODE_ENV') !== 'production',
        retryWrites: true,
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 10_000,
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [{
        ttl: Number(config.get('THROTTLE_TTL') || 60) * 1000,
        limit: Number(config.get('THROTTLE_LIMIT') || 120),
      }],
    }),
    AuditModule,
    CommonModule,

    AuthModule,
    UsersModule,
    RolesModule,
    SettingsModule,
    BranchesModule,
    BuildingsModule,
    FloorsModule,
    RoomsModule,
    BedsModule,
    StudentsModule,
    GuardiansModule,
    AdmissionsModule,
    AllocationsModule,
    FeesModule,
    InvoicesModule,
    PaymentsModule,
    AccountingModule,
    AttendanceModule,
    LeaveModule,
    OutpassModule,
    VisitorsModule,
    MealsModule,
    ComplaintsModule,
    MaintenanceModule,
    StaffModule,
    PayrollModule,
    InventoryModule,
    NoticesModule,
    NotificationsModule,
    ReportsModule,
    AuditLogsModule,
    SchedulerModule,
    DashboardModule,
    PortalModule,
    PublicInfoModule,
    UploadsModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
  ],
})
export class AppModule {}
