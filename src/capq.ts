#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  addJobs,
  exportCsv,
  isJobState,
  listJobs,
  readQueue,
  setJobState,
  type JobState,
} from './store.ts';

const HELP = `capq - local caption job queue

Usage:
  capq add <path> [--store q.json]
  capq list [--status pending] [--store q.json]
  capq set <id> <state> [--store q.json]
  capq export [--out captions.csv] [--store q.json]

States: pending, running, done, failed
Store: plain JSON, created on first add.`;

function usage(): never {
  console.log(HELP);
  process.exit(2);
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      store: { type: 'string', default: 'capq.json' },
      status: { type: 'string' },
      out: { type: 'string' },
      format: { type: 'string', default: 'csv' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help) {
    console.log(HELP);
    return 0;
  }

  const store = values.store ?? 'capq.json';
  const command = positionals[0];

  if (command === 'add') {
    const input = positionals[1];
    if (!input) usage();
    const added = addJobs(store, input);
    console.log(`queued ${added.length} job(s)`);
    for (const job of added) console.log(`${job.id}  ${job.source}`);
    return 0;
  }

  if (command === 'list') {
    const status = values.status;
    if (status && !isJobState(status)) throw new Error(`unknown state: ${status}`);
    const jobs = listJobs(readQueue(store), status as JobState | undefined);
    if (jobs.length === 0) {
      console.log('no jobs');
      return 0;
    }
    for (const job of jobs) {
      console.log(`${job.id}  ${job.state.padEnd(7)}  ${job.source}`);
    }
    return 0;
  }

  if (command === 'set') {
    const id = positionals[1];
    const state = positionals[2] ?? values.status;
    if (!id || !state || !isJobState(state)) usage();
    const job = setJobState(store, id, state);
    console.log(`${job.id} -> ${job.state}`);
    return 0;
  }

  if (command === 'export') {
    if ((values.format ?? 'csv') !== 'csv') throw new Error('only csv export is supported');
    const csv = exportCsv(readQueue(store).jobs);
    if (values.out) {
      writeFileSync(values.out, csv, 'utf8');
      console.log(`wrote ${values.out}`);
    } else {
      process.stdout.write(csv);
    }
    return 0;
  }

  console.log(HELP);
  return 2;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
}
