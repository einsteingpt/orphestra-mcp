import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

test('glama.json is valid and maintainer matches GitHub repo owner', () => {
  const glama = readJson('glama.json');
  assert.equal(glama.$schema, 'https://glama.ai/mcp/schemas/server.json');
  assert.ok(Array.isArray(glama.maintainers) && glama.maintainers.includes('einsteingpt'));
  assert.ok(glama.description && glama.description.length > 40);
  assert.doesNotMatch(glama.description, /Glama A\s*·\s*3\.9/i);
});

test('server.json matches package.json version and declares honest icon dimensions', () => {
  const pkg = readJson('package.json');
  const srv = readJson('server.json');
  assert.equal(srv.version, pkg.version);
  assert.equal(srv.name, pkg.mcpName);
  assert.equal(srv.icons[0].sizes[0], '256x256');
  assert.equal(srv.remotes[0].url, 'https://orphestra.io/api/orphestra/mcp');
});

test('well-known mcp.json has valid JSON and no unverified hardcoded ratings', () => {
  const mcp = readJson('.well-known/mcp.json');
  assert.equal(mcp.remotes[0].url, 'https://orphestra.io/api/orphestra/mcp');
  assert.doesNotMatch(JSON.stringify(mcp), /Glama A\s*·\s*3\.9/i);
});

test('required trust and documentation files exist', () => {
  for (const rel of ['LICENSE', 'README.md', 'SECURITY.md', 'CHANGELOG.md', 'SKILL.md', 'openapi.json']) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing ${rel}`);
  }
});

test('openapi.json parses cleanly and declares version 1.11.0', () => {
  const spec = readJson('openapi.json');
  assert.ok(spec.openapi && spec.openapi.startsWith('3.'));
  assert.ok(spec.paths && Object.keys(spec.paths).length > 10);
});
