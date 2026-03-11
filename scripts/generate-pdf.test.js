#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const OUTPUT_FILE = path.join(__dirname, '..', 'reports', 'ai-security-research.pdf');
const SCRIPT_FILE = path.join(__dirname, 'generate-pdf.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// ---------------------------------------------------------------------------
// Clean up any previous output so we test fresh generation
// ---------------------------------------------------------------------------

if (fs.existsSync(OUTPUT_FILE)) {
  fs.unlinkSync(OUTPUT_FILE);
}

console.log('Running PDF generation tests...\n');

// ---------------------------------------------------------------------------
// Test 1: Script runs without errors
// ---------------------------------------------------------------------------

test('PDF generation script runs without errors', () => {
  const result = execSync(`node "${SCRIPT_FILE}"`, {
    encoding: 'utf-8',
    timeout: 30000,
  });
  assert(
    result.includes('PDF generated successfully'),
    `Expected success message in output, got: ${result}`
  );
});

// ---------------------------------------------------------------------------
// Test 2: Output PDF file is created
// ---------------------------------------------------------------------------

test('Output PDF file is created', () => {
  assert(
    fs.existsSync(OUTPUT_FILE),
    `Expected PDF file to exist at ${OUTPUT_FILE}`
  );
});

// ---------------------------------------------------------------------------
// Test 3: PDF file is non-empty
// ---------------------------------------------------------------------------

test('PDF file is non-empty', () => {
  const stats = fs.statSync(OUTPUT_FILE);
  assert(
    stats.size > 0,
    `Expected PDF file to be non-empty, got size: ${stats.size}`
  );
  // A proper multi-page PDF report should be at least 10 KB
  assert(
    stats.size > 10000,
    `Expected PDF file to be at least 10 KB, got: ${(stats.size / 1024).toFixed(1)} KB`
  );
});

// ---------------------------------------------------------------------------
// Test 4: PDF file starts with %PDF header
// ---------------------------------------------------------------------------

test('PDF file starts with %PDF header', () => {
  const fd = fs.openSync(OUTPUT_FILE, 'r');
  const buffer = Buffer.alloc(5);
  fs.readSync(fd, buffer, 0, 5, 0);
  fs.closeSync(fd);
  const header = buffer.toString('ascii');
  assert(
    header.startsWith('%PDF'),
    `Expected PDF header to start with %PDF, got: ${header}`
  );
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\nResults: ${passed} passed, ${failed} failed, ${passed + failed} total\n`);

if (failed > 0) {
  process.exit(1);
} else {
  console.log('All tests passed.\n');
  process.exit(0);
}
