import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { Counter, CounterSchema } from './counter.schema';
import { JwtAuthGuard, PermissionsGuard } from './guards';
import { BranchScopeService } from './branch-scope.service';
import { CounterService } from './counter.service';
import { MailerService } from './mailer.service';
import { UsersModule } from '../modules/users/users.module';
import { RolesModule } from '../modules/roles/roles.module';

@Global()
@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    MongooseModule.forFeature([{ name: Counter.name, schema: CounterSchema }]),
    UsersModule,
    RolesModule,
  ],
  providers: [JwtAuthGuard, PermissionsGuard, BranchScopeService, CounterService, MailerService],
  exports: [JwtAuthGuard, PermissionsGuard, BranchScopeService, CounterService, MailerService, UsersModule, RolesModule, JwtModule],
})
export class CommonModule {}
