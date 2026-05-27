#!/usr/bin/env node

import { cac } from 'cac';
import chalk from 'chalk';
import { execSync } from 'node:child_process';
import { loadConfig, CONFIG_PATH } from './config.js';
import { loadStore, saveStore, getNextCount, bumpCounter, findExisting, queryEmails, searchEmails } from './store.js';
import { generateEmail, SubstituteVars } from './email.js';

const cli = cac('teg');

cli
  .command('new', 'Generate new email')
  .alias('n')
  .option('-w, --workspace <workspace>', 'Workspace (overrides config)')
  .option('-t, --task <task>', 'Task identifier')
  .option('-u, --user-type <userType>', 'User type')
  .option('-c, --count <count>', 'Explicit count (bypass auto-increment)')
  .action(async (options) => {
    const config = loadConfig();
    const store = loadStore();
    const workspace = options.workspace || config.workspace;
    const task = options.task || config.task;
    const userType = options.userType || config.userType;

    if (!task) {
      console.error(chalk.red('error: --task is required (set in config or pass -t)'));
      process.exit(1);
    }
    if (!userType) {
      console.error(chalk.red('error: --user-type is required (set in config or pass -u)'));
      process.exit(1);
    }

    const explicitCount = options.count !== undefined ? parseInt(options.count, 10) : null;

    let count: number;
    if (explicitCount !== null) {
      if (isNaN(explicitCount) || explicitCount < 1) {
        console.error(chalk.red('error: --count must be a positive integer'));
        process.exit(1);
      }
      count = explicitCount;
    } else {
      count = getNextCount(store, workspace, task, userType);
    }

    const dup = findExisting(store, workspace, task, userType, count);
    if (dup) {
      console.warn(chalk.yellow(`⚠ Email already exists: ${chalk.bold(dup.email)}`));
      return;
    }

    const email = generateEmail(config, {
      prefix: config.prefix,
      workspace,
      task,
      user_type: userType,
      count,
      domain: config.domain,
    });

    const id = `ts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      email,
      workspace,
      task,
      userType,
      count,
      createdAt: new Date().toISOString(),
    };

    store.emails.push(record);
    bumpCounter(store, workspace, task, userType, count);
    await saveStore(store);

    console.log(chalk.green('✔') + ' ' + chalk.bold(email));
  });

cli
  .command('list [task] [user-type]', 'List generated emails')
  .alias('ls')
  .action(async (task: string | undefined, userType: string | undefined) => {
    const store = loadStore();
    const results = queryEmails(store, task ? String(task) : undefined, userType ? String(userType) : undefined);

    if (results.length === 0) {
      console.log(chalk.dim('No emails found.'));
      return;
    }

    for (const r of results) {
      console.log(`${chalk.cyan(r.id)}  ${chalk.bold(r.email)}`);
    }
  });

cli
  .command('search <query>', 'Search generated emails')
  .alias('s')
  .action(async (query: string) => {
    const store = loadStore();
    const results = searchEmails(store, query);

    if (results.length === 0) {
      console.log(chalk.dim('No matches.'));
      return;
    }

    for (const r of results) {
      console.log(`${chalk.cyan(r.id)}  ${chalk.bold(r.email)}`);
    }
  });

cli
  .command('copy <id>', 'Copy email to clipboard')
  .alias('c')
  .action(async (id: string) => {
    const store = loadStore();
    const record = store.emails.find(e => e.id === id);
    if (!record) {
      console.error(chalk.red(`error: no email with id "${id}"`));
      process.exit(1);
    }
    const { default: clipboardy } = await import('clipboardy');
    clipboardy.writeSync(record.email);
    console.log(chalk.green('✔') + ` Copied ${chalk.bold(record.email)} to clipboard`);
  });

cli
  .command('config', 'Open config file in editor')
  .alias('cfg')
  .action(async () => {
    loadConfig();
    const editor = process.env.EDITOR || 'vi';
    try {
      execSync(`${editor} "${CONFIG_PATH}"`, { stdio: 'inherit' });
    } catch {
      console.error(chalk.red(`error: could not open editor "${editor}"`));
      process.exit(1);
    }
  });

if (process.argv.length <= 2) {
  cli.outputHelp();
  process.exit(0);
}

cli.help();
cli.parse();
