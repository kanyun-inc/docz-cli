/**
 * 配置管理
 *
 * 优先级：环境变量 > ~/.docz/config.json > DocSync 桌面客户端配置 (~/.docsync/config.json)
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getDocSyncClientDataDir } from './local.js';

const DEFAULT_BASE_URL = 'https://docz.zhenguanyu.com';

interface Config {
  base_url?: unknown;
  token?: unknown;
}

interface ClientConfig {
  server_url?: unknown;
  token?: unknown;
}

function getConfigDir(): string {
  return join(homedir(), '.docz');
}

function getClientConfigPath(): string {
  return join(getDocSyncClientDataDir(), 'config.json');
}

function readJsonObject(filePath: string): Record<string, unknown> {
  if (!existsSync(filePath)) return {};
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf-8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readConfig(): Config {
  return readJsonObject(getConfigPath());
}

function readClientConfig(): ClientConfig {
  return readJsonObject(getClientConfigPath());
}

function writeConfig(config: { base_url: string; token: string }): void {
  const configDir = getConfigDir();
  mkdirSync(configDir, { recursive: true });
  writeFileSync(
    join(configDir, 'config.json'),
    `${JSON.stringify(config, null, 2)}\n`
  );
}

export function getBaseUrl(): string {
  return (
    nonEmptyString(process.env.DOCSYNC_BASE_URL) ??
    nonEmptyString(readConfig().base_url) ??
    nonEmptyString(readClientConfig().server_url) ??
    DEFAULT_BASE_URL
  );
}

export function getToken(): string | undefined {
  if (process.env.DOCSYNC_API_TOKEN !== undefined) {
    return process.env.DOCSYNC_API_TOKEN;
  }
  return (
    nonEmptyString(readConfig().token) ??
    nonEmptyString(readClientConfig().token)
  );
}

export function saveConfig(baseUrl: string, token: string): void {
  writeConfig({ base_url: baseUrl, token });
}

export function getConfigPath(): string {
  return join(getConfigDir(), 'config.json');
}
