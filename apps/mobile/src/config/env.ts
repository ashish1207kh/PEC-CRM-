import { APP_VERSION } from '@campusone/shared-types';

declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
    EXPO_PUBLIC_APP_ENV?: string;
  };
};

const rawUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const rawEnv = process.env.EXPO_PUBLIC_APP_ENV?.trim() || (__DEV__ ? 'local' : 'staging');

export const APP_ENV = rawEnv;
export const MOBILE_VERSION = APP_VERSION;

export const API_BASE: string = __DEV__
  ? rawUrl || 'http://10.0.2.2:3001/api/v1'
  : rawUrl && rawUrl.startsWith('https://')
    ? rawUrl
    : '';
