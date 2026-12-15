import { SetMetadata } from '@nestjs/common';
import { PermissionAction } from '@campusone/shared-types';

export const PERMISSION_KEY = 'required_permission';

export interface RequiredPermission {
  moduleKey: string;
  action: PermissionAction;
}

export const RequirePermission = (moduleKey: string, action: PermissionAction) =>
  SetMetadata(PERMISSION_KEY, { moduleKey, action } satisfies RequiredPermission);
