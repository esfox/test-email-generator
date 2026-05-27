import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

export interface Config {
  prefix: string;
  domain: string;
  workspace: string;
  task: string;
  userType: string;
  formatTemplate: string;
}

const CONFIG_DIR = resolve(homedir(), '.test-email-generator');
export const CONFIG_PATH = resolve(CONFIG_DIR, 'config.json');

const DEFAULTS: Config = {
  prefix: 'teg',
  domain: 'test.com',
  workspace: 'default',
  task: '',
  userType: '',
  formatTemplate: '{prefix}+{workspace}_{task}_{user_type}_{count}@{domain}',
};

export function loadConfig(): Config {
  if (!existsSync(CONFIG_PATH)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
    const init = { ...DEFAULTS };
    writeFile(CONFIG_PATH, JSON.stringify(init, null, 2)).catch(() => {});
    return init;
  }
  try {
    const raw = readFileSync(CONFIG_PATH, 'utf-8');
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}
