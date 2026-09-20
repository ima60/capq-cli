import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addJobs, collectSources, exportCsv, listJobs, readQueue, setJobState } from '../src/store.ts';

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'capq-'));
  mkdirSync(join(root, 'img'));
  writeFileSync(join(root, 'img', 'hero.jpg'), 'x');
  writeFileSync(join(root, 'img', 'sidebar.png'), 'x');
  writeFileSync(join(root, 'img', 'notes.txt'), 'x');
  return root;
}

test('collectSources ignores non-images', (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const sources = collectSources(join(root, 'img'));
  assert.equal(sources.length, 2);
  assert.ok(sources.some((source) => source.endsWith('hero.jpg')));
  assert.ok(sources.every((source) => !source.endsWith('.txt')));
});

test('addJobs skips duplicate sources', (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = join(root, 'q.json');
  assert.equal(addJobs(store, join(root, 'img')).length, 2);
  assert.equal(addJobs(store, join(root, 'img')).length, 0);
  assert.equal(readQueue(store).jobs.length, 2);
});

test('setJobState tracks attempts and filters by state', (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = join(root, 'q.json');
  const [job] = addJobs(store, join(root, 'img'));
  const running = setJobState(store, job.id, 'running');
  assert.equal(running.attempts, 1);
  assert.equal(listJobs(readQueue(store), 'pending').length, 1);
  assert.equal(listJobs(readQueue(store), 'running').length, 1);
});

test('exportCsv quotes commas and quotes', (t) => {
  const root = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = join(root, 'q.json');
  const [job] = addJobs(store, join(root, 'img'));
  setJobState(store, job.id, 'failed', 'needs, review');
  const csv = exportCsv(readQueue(store).jobs);
  assert.ok(csv.startsWith('id,source,state,attempts,createdAt,updatedAt,note\n'));
  assert.ok(csv.includes('needs, review'));
});
