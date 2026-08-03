import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

export const STATES = ['pending', 'running', 'done', 'failed'] as const;
export type JobState = (typeof STATES)[number];

export interface Job {
  id: string;
  source: string;
  state: JobState;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  note: string;
}

export interface QueueFile {
  version: 1;
  jobs: Job[];
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff']);

export function isJobState(value: string): value is JobState {
  return (STATES as readonly string[]).includes(value);
}

export function emptyQueue(): QueueFile {
  return { version: 1, jobs: [] };
}

function isJob(value: unknown): value is Job {
  if (typeof value !== 'object' || value === null) return false;
  const job = value as Record<string, unknown>;
  return (
    typeof job.id === 'string' &&
    typeof job.source === 'string' &&
    typeof job.state === 'string' &&
    isJobState(job.state) &&
    typeof job.attempts === 'number' &&
    typeof job.createdAt === 'string' &&
    typeof job.updatedAt === 'string' &&
    typeof job.note === 'string'
  );
}

export function readQueue(storePath: string): QueueFile {
  try {
    const raw = readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<QueueFile>;
    if (parsed.version !== 1 || !Array.isArray(parsed.jobs)) {
      throw new Error(`invalid queue file: ${storePath}`);
    }
    return { version: 1, jobs: parsed.jobs.filter(isJob) };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'ENOENT') return emptyQueue();
    throw err;
  }
}

export function writeQueue(storePath: string, queue: QueueFile): void {
  mkdirSync(dirname(storePath), { recursive: true });
  writeFileSync(storePath, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');
}

export function collectSources(input: string): string[] {
  const info = statSync(resolve(input));
  if (info.isFile()) return [input];
  if (!info.isDirectory()) throw new Error(`not a file or directory: ${input}`);
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        found.push(full);
      }
    }
  };
  walk(input);
  return found.sort();
}

export function addJobs(storePath: string, input: string): Job[] {
  const queue = readQueue(storePath);
  const known = new Set(queue.jobs.map((job) => job.source));
  const now = new Date().toISOString();
  const added: Job[] = [];
  for (const source of collectSources(input)) {
    if (known.has(source)) continue;
    const job: Job = {
      id: `cap_${randomUUID().slice(0, 8)}`,
      source,
      state: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
      note: '',
    };
    queue.jobs.push(job);
    added.push(job);
    known.add(source);
  }
  if (added.length > 0) writeQueue(storePath, queue);
  return added;
}

export function listJobs(queue: QueueFile, state?: JobState): Job[] {
  return state ? queue.jobs.filter((job) => job.state === state) : queue.jobs;
}

export function setJobState(storePath: string, id: string, state: JobState, note = ''): Job {
  const queue = readQueue(storePath);
  const job = queue.jobs.find((item) => item.id === id);
  if (!job) throw new Error(`job not found: ${id}`);
  job.state = state;
  job.updatedAt = new Date().toISOString();
  if (state === 'running') job.attempts += 1;
  if (note.length > 0) job.note = note;
  writeQueue(storePath, queue);
  return job;
}

function csvCell(value: string): string {
  const quote = String.fromCharCode(34);
  const needsQuotes = value.includes(',') || value.includes(quote) || value.includes('\n') || value.includes('\r');
  if (!needsQuotes) return value;
  return quote + value.split(quote).join(quote + quote) + quote;
}

export function exportCsv(jobs: Job[]): string {
  const header = ['id', 'source', 'state', 'attempts', 'createdAt', 'updatedAt', 'note'];
  const rows = jobs.map((job) => [
    job.id,
    job.source,
    job.state,
    String(job.attempts),
    job.createdAt,
    job.updatedAt,
    job.note,
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}
