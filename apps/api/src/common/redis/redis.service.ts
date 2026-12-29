import { Injectable } from '@nestjs/common';
import * as net from 'node:net';
import * as tls from 'node:tls';

type RespResult = string | number | null | RespResult[];

function encodeResp(args: string[]): string {
  let out = `*${args.length}\r\n`;
  for (const arg of args) {
    const bufLen = Buffer.byteLength(arg, 'utf8');
    out += `$${bufLen}\r\n${arg}\r\n`;
  }
  return out;
}

function parseSingleResp(raw: string): RespResult {
  if (!raw) return null;
  const first = raw[0];
  const lineEnd = raw.indexOf('\r\n');
  if (lineEnd === -1) return raw.trim();
  const header = raw.slice(1, lineEnd);
  if (first === '+' || first === '-') {
    if (first === '-') throw new Error(header);
    return header;
  }
  if (first === ':') return Number(header);
  if (first === '$') {
    const len = Number(header);
    if (len < 0) return null;
    const start = lineEnd + 2;
    return raw.slice(start, start + len);
  }
  return raw;
}

@Injectable()
export class RedisService {
  private readonly redisUrl = process.env.REDIS_URL?.trim() || '';

  isConfigured(): boolean {
    return Boolean(this.redisUrl);
  }

  /**
   * Strict tenant, role, and user namespace isolation prevents cross-scope cache leakage.
   */
  scopedKey(institutionId: string, role: string, userId: string, key: string): string {
    return `campusone:${institutionId}:${role}:${userId}:${key}`;
  }

  private async execCommand(args: string[], timeoutMs = 2000): Promise<RespResult> {
    if (!this.redisUrl) return null;
    const u = new URL(this.redisUrl);
    const port = Number(u.port || (u.protocol === 'rediss:' ? 6380 : 6379));
    const host = u.hostname;
    const password = u.password ? decodeURIComponent(u.password) : '';
    const username = u.username ? decodeURIComponent(u.username) : '';

    return new Promise((resolve, reject) => {
      const socket: net.Socket =
        u.protocol === 'rediss:'
          ? tls.connect({ host, port, rejectUnauthorized: true })
          : net.connect({ host, port });

      const commands: string[][] = [];
      if (password) {
        commands.push(username ? ['AUTH', username, password] : ['AUTH', password]);
      }
      commands.push(args);

      let buffer = '';
      let responsesReceived = 0;
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error('Redis timeout'));
      }, timeoutMs);

      socket.once('connect', () => {
        for (const cmd of commands) {
          socket.write(encodeResp(cmd));
        }
      });

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        const lines = buffer.split('\r\n');
        // Count top-level responses accurately enough for single command / AUTH + command pipeline
        while (responsesReceived < commands.length && lines.length >= 2) {
          if (buffer.startsWith('$')) {
            const firstNl = buffer.indexOf('\r\n');
            if (firstNl === -1) break;
            const len = Number(buffer.slice(1, firstNl));
            if (len < 0) {
              responsesReceived++;
              buffer = buffer.slice(firstNl + 2);
              if (responsesReceived === commands.length) {
                clearTimeout(timer);
                socket.end();
                resolve(null);
                return;
              }
            } else {
              const totalLen = firstNl + 2 + len + 2;
              if (buffer.length < totalLen) break;
              const slice = buffer.slice(0, totalLen);
              buffer = buffer.slice(totalLen);
              responsesReceived++;
              if (responsesReceived === commands.length) {
                clearTimeout(timer);
                socket.end();
                try {
                  resolve(parseSingleResp(slice));
                } catch (e) {
                  reject(e);
                }
                return;
              }
            }
          } else {
            const nl = buffer.indexOf('\r\n');
            if (nl === -1) break;
            const slice = buffer.slice(0, nl + 2);
            buffer = buffer.slice(nl + 2);
            responsesReceived++;
            if (slice.startsWith('-')) {
              clearTimeout(timer);
              socket.end();
              reject(new Error(slice.slice(1).trim()));
              return;
            }
            if (responsesReceived === commands.length) {
              clearTimeout(timer);
              socket.end();
              resolve(parseSingleResp(slice));
              return;
            }
          }
        }
      });

      socket.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  async ping(): Promise<'ok' | 'not_configured' | 'error'> {
    if (!this.isConfigured()) return 'not_configured';
    try {
      const res = await this.execCommand(['PING'], 1500);
      return res === 'PONG' ? 'ok' : 'error';
    } catch {
      return 'error';
    }
  }

  async getJson<T>(institutionId: string, role: string, userId: string, key: string): Promise<T | null> {
    if (!this.isConfigured()) return null;
    try {
      const raw = await this.execCommand(['GET', this.scopedKey(institutionId, role, userId, key)]);
      if (typeof raw !== 'string') return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(institutionId: string, role: string, userId: string, key: string, value: unknown, ttlSec = 60): Promise<void> {
    if (!this.isConfigured()) return;
    try {
      await this.execCommand(['SET', this.scopedKey(institutionId, role, userId, key), JSON.stringify(value), 'EX', String(ttlSec)]);
    } catch {
      // Cache failure never breaks database truth
    }
  }

  async invalidateScoped(institutionId: string, role: string, userId: string, key: string): Promise<void> {
    if (!this.isConfigured()) return;
    try {
      await this.execCommand(['DEL', this.scopedKey(institutionId, role, userId, key)]);
    } catch {
      // Non-blocking cache invalidation
    }
  }
}
