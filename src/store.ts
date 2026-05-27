import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

export interface EmailRecord {
  id: string;
  email: string;
  workspace: string;
  task: string;
  userType: string;
  count: number;
  createdAt: string;
}

export interface Store {
  emails: EmailRecord[];
  counters: Record<string, Record<string, Record<string, number>>>;
}

const DATA_DIR = resolve(homedir(), '.test-email-generator');
const DATA_PATH = resolve(DATA_DIR, 'data.json');

function emptyStore(): Store {
  return { emails: [], counters: {} };
}

export function loadStore(): Store {
  if (!existsSync(DATA_PATH)) {
    mkdirSync(DATA_DIR, { recursive: true });
    return emptyStore();
  }
  try {
    const raw = readFileSync(DATA_PATH, 'utf-8');
    const store: Store = { ...emptyStore(), ...JSON.parse(raw) };
    store.emails = store.emails.map(e => ({
      ...e,
      task: String(e.task),
      userType: String(e.userType),
    }));
    return store;
  } catch {
    return emptyStore();
  }
}

export async function saveStore(store: Store): Promise<void> {
  mkdirSync(DATA_DIR, { recursive: true });
  await writeFile(DATA_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

export function getNextCount(store: Store, workspace: string, task: string, userType: string): number {
  const current = store.counters[workspace]?.[task]?.[userType] ?? 0;
  return current + 1;
}

export function bumpCounter(store: Store, workspace: string, task: string, userType: string, count: number): void {
  if (!store.counters[workspace]) store.counters[workspace] = {};
  if (!store.counters[workspace][task]) store.counters[workspace][task] = {};
  store.counters[workspace][task][userType] = Math.max(
    store.counters[workspace][task][userType] ?? 0,
    count,
  );
}

export function findExisting(store: Store, workspace: string, task: string, userType: string, count: number): EmailRecord | undefined {
  return store.emails.find(
    e => e.workspace === workspace && e.task === task && e.userType === userType && e.count === count,
  );
}

export function queryEmails(store: Store, task?: string, userType?: string): EmailRecord[] {
  let results = store.emails;
  if (task) results = results.filter(e => e.task === task);
  if (userType) results = results.filter(e => e.userType === userType);
  return results;
}

export function searchEmails(store: Store, query: string): EmailRecord[] {
  const lower = query.toLowerCase();
  return store.emails.filter(
    e =>
      e.task.toLowerCase().includes(lower) ||
      e.userType.toLowerCase().includes(lower) ||
      e.email.toLowerCase().includes(lower) ||
      e.workspace.toLowerCase().includes(lower),
  );
}
