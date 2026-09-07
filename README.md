# capq-cli

Local caption job queue. Drop image paths in, track pending/running/done/failed, export CSV when you need a spreadsheet.

No service, no database. One JSON file and a CLI.

## Quick start

```sh
node --experimental-strip-types src/capq.ts add img/ --store q.json
node --experimental-strip-types src/capq.ts list --store q.json
node --experimental-strip-types src/capq.ts set cap_7f3a9c1d running --store q.json
node --experimental-strip-types src/capq.ts export --store q.json --out captions.csv
```

`add` walks directories, queues image files, and skips sources already in the store.

## Commands

| Command | What it does |
| --- | --- |
| `add <path>` | Queue image files from a file or directory. |
| `list` | Print jobs. Filter with `--status`. |
| `set <id> <state>` | Move a job to `pending`, `running`, `done`, or `failed`. |
| `export` | Write CSV to stdout or `--out`. |

## Flags

| Flag | Default | Notes |
| --- | --- | --- |
| `--store <file>` | `capq.json` | JSON queue file. Created on first add. |
| `--status <state>` | unset | `list` filter. Invalid states exit 1. |
| `--out <file>` | stdout | `export` target. |
| `--format csv` | `csv` | Only CSV is implemented. |

Exit codes: `0` ok, `1` runtime error, `2` bad command or missing argument.

## Sample

```sh
$ node --experimental-strip-types src/capq.ts add img/ --store q.json
queued 2 job(s)
cap_5d1e0c7a  img/hero.jpg
cap_9b2f4a11  img/sidebar.png

$ node --experimental-strip-types src/capq.ts list --store q.json --status pending
cap_5d1e0c7a  pending  img/hero.jpg
cap_9b2f4a11  pending  img/sidebar.png
```

CSV columns: `id,source,state,attempts,createdAt,updatedAt,note`.

## Tests

```sh
node --experimental-strip-types --test tests/capq.test.ts
```

The queue file is plain JSON. Back it up before bulk edits; the CLI does not lock it.
