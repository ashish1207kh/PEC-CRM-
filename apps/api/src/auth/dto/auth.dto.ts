import { Role } from '@prisma/client';
import { IsArray, IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  institutionCode!: string;

  @IsString()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  totpCode?: string;

  @IsOptional()
  @IsEnum(Role)
  expectedRole?: Role;

  @IsOptional()
  @IsBoolean()
  rememberDevice?: boolean;
}

export class ActivateDto {
  @IsString()
  institutionCode!: string;

  @IsEmail()
  email!: string;

  @IsString()
  activationToken!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;

  @IsBoolean()
  dpdpConsent!: boolean;

  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @IsOptional()
  @IsString()
  guardianName?: string;
}

export class ForgotPasswordDto {
  @IsString()
  institutionCode!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(8)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class SwitchRoleDto {
  @IsEnum(Role)
  targetRole!: Role;
}

export class MfaVerifyDto {
  @IsString()
  code!: string;
}

export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  fullName!: string;

  @IsEnum(Role)
  role!: Role;

  @IsOptional()
  @IsArray()
  @IsEnum(Role, { each: true })
  secondaryRoles?: Role[];

  @IsString()
  @MinLength(8)
  password!: string;
}

export class AdminResetPasswordDto {
  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class ConsentDto {
  @IsString()
  purpose!: string;

  @IsBoolean()
  granted!: boolean;

  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @IsOptional()
  @IsString()
  guardianName?: string;
}

export class ToggleModuleDto {
  @IsString()
  moduleKey!: string;

  @IsBoolean()
  enabled!: boolean;
}
