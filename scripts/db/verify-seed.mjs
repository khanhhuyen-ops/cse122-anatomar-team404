#!/usr/bin/env node
/**
 * Static verification script for Supabase migrations and generated seed data.
 * Checks:
 * - Migration files exist and are ordered.
 * - Balanced parentheses and single quotes (ignoring SQL comments).
 * - Every table created in 0001_initial_schema.sql has RLS enabled in 0002_rls_policies.sql.
 * - Zero plaintext password / passwordHash columns or values.
 * - Zero service_role keys, destructive DELETE statements or conflict updates in seed.sql.
 * - Row counts in seed.sql match seed-report.json and db.json source collections.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const SEED_SQL_PATH = path.join(ROOT, 'supabase', 'seed.sql');
const REPORT_JSON_PATH = path.join(ROOT, 'supabase', 'seed-report.json');
const DB_JSON_PATH = path.join(ROOT, 'db.json');

const failures = [];
const ok = (msg) => console.log(`[PASS] ${msg}`);
const fail = (msg) => {
  failures.push(msg);
  console.error(`[FAIL] ${msg}`);
};

function stripSqlCommentsAndStrings(sql) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let parenDepth = 0;
  let unclosedQuote = false;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!inSingle && ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (!inSingle && ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (ch === "'") {
      if (inSingle && next === "'") {
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      i++;
      continue;
    }
    if (!inSingle) {
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth--;
      out += ch;
    }
    i++;
  }
  if (inSingle) unclosedQuote = true;
  return { stripped: out, parenDepth, unclosedQuote };
}

// 1. Check migrations exist and are ordered
const migrationFiles = fs.existsSync(MIGRATIONS_DIR)
  ? fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
  : [];
if (migrationFiles.length < 2) {
  fail(`Expected at least 2 migrations, found: ${migrationFiles.join(', ')}`);
} else {
  ok(`Found ordered migrations: ${migrationFiles.join(', ')}`);
}

// 2. Check SQL syntax hygiene on all migrations + seed.sql
for (const file of [...migrationFiles.map((f) => path.join(MIGRATIONS_DIR, f)), SEED_SQL_PATH]) {
  if (!fs.existsSync(file)) {
    fail(`Missing SQL file: ${file}`);
    continue;
  }
  const sql = fs.readFileSync(file, 'utf8');
  const { parenDepth, unclosedQuote } = stripSqlCommentsAndStrings(sql);
  const rel = path.relative(ROOT, file);
  if (unclosedQuote) fail(`${rel}: unclosed single quote`);
  else ok(`${rel}: quotes balanced`);
  if (parenDepth !== 0) fail(`${rel}: unbalanced parentheses (delta=${parenDepth})`);
  else ok(`${rel}: parentheses balanced`);
}

// 3. Check every table has RLS enabled
const schemaSql = fs.readFileSync(path.join(MIGRATIONS_DIR, '0001_initial_schema.sql'), 'utf8');
const rlsSql = fs.readFileSync(path.join(MIGRATIONS_DIR, '0002_rls_policies.sql'), 'utf8');
const createdTables = [...schemaSql.matchAll(/create table if not exists public\.([a-z0-9_]+)/gi)].map((m) => m[1]);
const rlsTables = new Set([...rlsSql.matchAll(/alter table public\.([a-z0-9_]+)\s+enable row level security/gi)].map((m) => m[1]));

const missingRls = createdTables.filter((t) => !rlsTables.has(t));
if (missingRls.length > 0) {
  fail(`Tables missing RLS: ${missingRls.join(', ')}`);
} else {
  ok(`All ${createdTables.length} tables have RLS enabled`);
}

// 4. Security checks (no passwords, no service_role keys, no DELETE in seed)
const seedSql = fs.readFileSync(SEED_SQL_PATH, 'utf8');
if (/\bpasswordHash\b|\bpassword_hash\b/i.test(schemaSql)) {
  fail('Schema contains passwordHash / password_hash column');
} else {
  ok('Schema has zero passwordHash columns');
}
if (/\bpasswordHash\b|\bpassword_hash\b/i.test(seedSql)) {
  fail('seed.sql leaks passwordHash / password_hash');
} else {
  ok('seed.sql has zero passwordHash leaks');
}
if (/service_role/i.test(seedSql) || /service_role/i.test(schemaSql) || /service_role/i.test(rlsSql)) {
  fail('SQL files reference service_role key');
} else {
  ok('No service_role key references found');
}
if (/^\s*DELETE\s+FROM\b/im.test(seedSql)) {
  fail('seed.sql contains destructive DELETE statement');
} else {
  ok('seed.sql contains zero DELETE statements');
}
if (/\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+UPDATE\b/i.test(stripSqlCommentsAndStrings(seedSql).stripped)) {
  fail('seed.sql overwrites existing rows on conflict');
} else {
  ok('seed.sql preserves existing rows on conflict');
}

// 5. Verify INSERT counts vs seed-report.json and db.json
const report = JSON.parse(fs.readFileSync(REPORT_JSON_PATH, 'utf8'));
const db = JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf8'));
const insertMatches = [...seedSql.matchAll(/^INSERT INTO public\.([a-z0-9_]+)\s/gm)];
const actualCounts = {};
for (const m of insertMatches) {
  actualCounts[m[1]] = (actualCounts[m[1]] || 0) + 1;
}

let countsOk = true;
for (const [table, expected] of Object.entries(report.tableCounts)) {
  const actual = actualCounts[table] || 0;
  if (actual !== expected) {
    fail(`Row count mismatch for ${table}: seed.sql=${actual}, report=${expected}`);
    countsOk = false;
  }
}
if (countsOk) ok(`All ${Object.keys(report.tableCounts).length} table row counts match seed-report.json (${report.totalRows} total rows)`);

// Spot-check key db.json counts
const expectedDbChecks = [
  ['profiles', db.users.length],
  ['body_systems', db.bodySystems.length],
  ['system_subdivisions', db.systemSubdivisions.length],
  ['organs', db.organs.length],
  ['organ_models', db.organModels.length],
  ['content_versions', db.contentVersions.length],
  ['classes', db.classes.length],
  ['assignments', db.assignments.length],
  ['assignment_progress', db.assignmentProgress.length],
  ['memorized_markers', db.memorizedMarkers.length],
  ['quiz_attempts', db.quizAttempts.length],
  ['flashcard_reviews', db.flashcardReviews.length],
];
for (const [table, expected] of expectedDbChecks) {
  if (actualCounts[table] !== expected) {
    fail(`db.json parity failed for ${table}: seed.sql=${actualCounts[table] || 0}, db.json=${expected}`);
  }
}
ok('db.json parity verified for core tables');

if (failures.length > 0) {
  console.error(`\nVerification FAILED with ${failures.length} error(s).`);
  process.exit(1);
}
console.log('\nAll Supabase schema, RLS, and seed checks PASSED.');
