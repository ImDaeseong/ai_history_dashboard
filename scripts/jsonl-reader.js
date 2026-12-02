'use strict';

const fs = require('fs');

const DEFAULT_CHUNK_BYTES = 64 * 1024;
const DEFAULT_MAX_LINE_BYTES = 8 * 1024 * 1024;

/** Scan a line-oriented file without loading the entire file into memory. */
function scanLines(file, onLine, options = {}) {
  const chunkBytes = options.chunkBytes ?? DEFAULT_CHUNK_BYTES;
  const maxLineBytes = options.maxLineBytes ?? DEFAULT_MAX_LINE_BYTES;
  if (!Number.isInteger(chunkBytes) || chunkBytes < 1) throw new Error('chunkBytes must be a positive integer');
  if (!Number.isInteger(maxLineBytes) || maxLineBytes < 1) throw new Error('maxLineBytes must be a positive integer');
  if (typeof onLine !== 'function') throw new Error('onLine must be a function');

  const fd = fs.openSync(file, 'r');
  const buffer = Buffer.allocUnsafe(chunkBytes);
  let fragments = [];
  let pendingBytes = 0;
  let droppingOversized = false;
  let lines = 0;
  let skippedOversized = 0;
  let stopped = false;

  const emit = piece => {
    const total = pendingBytes + piece.length;
    if (total > maxLineBytes) {
      skippedOversized++;
      fragments = [];
      pendingBytes = 0;
      return;
    }
    const parts = fragments.length ? [...fragments, Buffer.from(piece)] : [Buffer.from(piece)];
    let line = Buffer.concat(parts, total).toString('utf8');
    if (line.endsWith('\r')) line = line.slice(0, -1);
    fragments = [];
    pendingBytes = 0;
    lines++;
    if (onLine(line) === false) stopped = true;
  };

  try {
    while (!stopped) {
      const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      let start = 0;
      for (let i = 0; i < bytesRead; i++) {
        if (buffer[i] !== 0x0a) continue;
        if (droppingOversized) {
          skippedOversized++;
          droppingOversized = false;
          fragments = [];
          pendingBytes = 0;
        } else {
          emit(buffer.subarray(start, i));
        }
        start = i + 1;
        if (stopped) break;
      }
      if (stopped || start >= bytesRead || droppingOversized) continue;
      const tail = buffer.subarray(start, bytesRead);
      if (pendingBytes + tail.length > maxLineBytes) {
        fragments = [];
        pendingBytes = 0;
        droppingOversized = true;
      } else {
        fragments.push(Buffer.from(tail));
        pendingBytes += tail.length;
      }
    }
    if (!stopped) {
      if (droppingOversized) skippedOversized++;
      else if (pendingBytes > 0) emit(Buffer.alloc(0));
    }
  } finally {
    fs.closeSync(fd);
  }

  return { lines, skippedOversized };
}

module.exports = { DEFAULT_CHUNK_BYTES, DEFAULT_MAX_LINE_BYTES, scanLines };
