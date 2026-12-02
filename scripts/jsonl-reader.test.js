'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-history-jsonl-'));
const fixture = path.join(fixtureRoot, 'sessions.jsonl');

try {
  fs.writeFileSync(fixture, [
    JSON.stringify({ id: 1, text: '한글 경계' }),
    JSON.stringify({ id: 2, text: 'x'.repeat(80) }),
    JSON.stringify({ id: 3, text: 'kept after oversized line' }),
  ].join('\n') + '\n', 'utf8');

  const { scanLines } = require('./jsonl-reader');
  const lines = [];
  const result = scanLines(fixture, line => lines.push(JSON.parse(line)), {
    chunkBytes: 7,
    maxLineBytes: 64,
  });

  assert.deepStrictEqual(lines.map(row => row.id), [1, 3]);
  assert.strictEqual(result.lines, 2);
  assert.strictEqual(result.skippedOversized, 1);
  console.log('PASS: bounded JSONL scanner handles UTF-8 chunk boundaries and oversized records');
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true });
}
