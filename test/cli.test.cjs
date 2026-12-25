'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const repository = path.resolve(__dirname, '..');
const cli = path.join(repository, 'bin/agent-rules');

function fixture(context) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-rules-test-'));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = path.join(directory, 'source');
  fs.mkdirSync(source);
  fs.cpSync(path.join(repository, 'rules'), path.join(source, 'rules'), { recursive: true });
  fs.writeFileSync(path.join(source, 'VERSION'), '1.2.3\n');
  const config = { source, stacks: [] };
  const configure = (value) => fs.writeFileSync(
    path.join(directory, '.agentrules.json'), JSON.stringify(value) + '\n');
  configure(config);
  fs.writeFileSync(path.join(directory, 'AGENTS.project.md'), '# Fixture project\n');
  const run = (...args) => spawnSync(process.execPath, [cli, 'sync', ...args], {
    cwd: directory, encoding: 'utf8',
  });
  return { directory, source, config, configure, run };
}

function assertFailure(result, status, message) {
  assert.equal(result.status, status, result.stdout + result.stderr);
  assert.match(result.stderr, message);
}

test('sync generates entry files, pins the version, and preserves project guidance', (context) => {
  const project = fixture(context);
  project.configure({ ...project.config, stacks: ['rust', 'ts', 'react', 'gdscript'] });
  assert.equal(project.run().status, 0);
  const agents = fs.readFileSync(path.join(project.directory, 'AGENTS.md'), 'utf8');
  assert.match(agents, /agent-rules v1\.2\.3/);
  assert.match(agents, /## Rust/);
  assert.match(agents, /## GDScript \/ Godot/);
  assert.equal(agents.split('## TypeScript & React').length - 1, 1);
  assert.ok(agents.endsWith('# Fixture project\n'));
  const config = JSON.parse(fs.readFileSync(path.join(project.directory, '.agentrules.json'), 'utf8'));
  assert.equal(config.version, '1.2.3');
  assert.equal(project.run('--check').status, 0);
});

test('optional rules are included only when the config asks for them', (context) => {
  const project = fixture(context);
  const read = (name) => fs.readFileSync(path.join(project.directory, name), 'utf8');
  assert.equal(project.run().status, 0);
  const without = read('AGENTS.md');
  assert.doesNotMatch(without, /## References/);

  project.configure({ ...project.config, version: '1.2.3', optional: ['References', 'references'] });
  assertFailure(project.run('--check'), 2, /AGENTS.md is missing or out of date/);
  assert.equal(project.run().status, 0);
  assert.equal(read('AGENTS.md').split('## References').length - 1, 1);
  assert.deepEqual(JSON.parse(read('.agentrules.json')).optional, ['References', 'references']);
  assert.equal(project.run('--check').status, 0);

  project.configure({ ...project.config, optional: [] });
  assert.equal(project.run().status, 0);
  assert.equal(read('AGENTS.md'), without);
});

for (const name of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md']) {
  for (const state of ['missing', 'changed']) {
    test(`check detects ${state} ${name} without writing`, (context) => {
      const project = fixture(context);
      assert.equal(project.run().status, 0);
      const target = path.join(project.directory, name);
      if (state === 'missing') fs.unlinkSync(target);
      else fs.writeFileSync(target, 'Changed\n');
      assertFailure(project.run('--check'), 2, new RegExp(name.replace('.', '\\.') + ' is missing or out of date'));
      if (state === 'missing') assert.equal(fs.existsSync(target), false);
      else assert.equal(fs.readFileSync(target, 'utf8'), 'Changed\n');
    });
  }
}

test('check detects pin and project guide drift', (context) => {
  const project = fixture(context);
  assert.equal(project.run().status, 0);
  project.configure({ ...project.config, version: '1.0.0' });
  fs.writeFileSync(path.join(project.directory, 'AGENTS.project.md'), '# Updated project\n');
  const result = project.run('--check');
  assertFailure(result, 2, /pinned version/);
  assert.match(result.stderr, /AGENTS.md is missing or out of date/);
});

for (const value of [null, [], 'config', 1]) {
  test(`rejects non-object config ${JSON.stringify(value)}`, (context) => {
    const project = fixture(context);
    project.configure(value);
    assertFailure(project.run(), 1, /must contain an object/);
  });
}

for (const [field, value, message] of [
  ['stacks', 'rust', /stacks must be an array/],
  ['stacks', [1], /stacks must be an array/],
  ['stacks', ['unknown'], /unknown stack/],
  ['stacks', ['constructor'], /unknown stack/],
  ['optional', 'references', /optional must be an array/],
  ['optional', [1], /optional must be an array/],
  ['optional', null, /optional must be an array/],
  ['optional', ['unknown'], /unknown optional rules/],
  ['optional', ['constructor'], /unknown optional rules/],
  ['source', '', /source must be a non-empty/],
  ['source', 42, /source must be a non-empty/],
  ['version', 'v1.0.0', /version must use/],
  ['version', '01.0.0', /version must use/],
  ['version', 1, /version must use/],
]) {
  test(`rejects invalid ${field}: ${JSON.stringify(value)}`, (context) => {
    const project = fixture(context);
    project.configure({ ...project.config, [field]: value });
    assertFailure(project.run(), 1, message);
    assert.equal(fs.existsSync(path.join(project.directory, 'AGENTS.md')), false);
  });
}

for (const argumentsList of [['--source'], ['--source', '--check'], ['--source', ' ']]) {
  test(`rejects missing source path: ${JSON.stringify(argumentsList)}`, (context) => {
    const project = fixture(context);
    assertFailure(project.run(...argumentsList), 1, /--source requires a path/);
  });
}

for (const version of [null, '', 'invalid', '1.2.3-beta.1', '01.2.3']) {
  test(`rejects invalid source VERSION ${JSON.stringify(version)}`, (context) => {
    const project = fixture(context);
    const versionPath = path.join(project.source, 'VERSION');
    if (version === null) fs.unlinkSync(versionPath);
    else fs.writeFileSync(versionPath, version);
    assertFailure(project.run(), 1, /VERSION/);
    assert.equal(fs.existsSync(path.join(project.directory, 'AGENTS.md')), false);
  });
}

test('source override works with a different configured path', (context) => {
  const project = fixture(context);
  project.configure({ source: './missing' });
  assert.equal(project.run('--source', project.source).status, 0);
  assert.equal(project.run('--check', '--source', project.source).status, 0);
});

test('malformed JSON reports a configuration error', (context) => {
  const project = fixture(context);
  fs.writeFileSync(path.join(project.directory, '.agentrules.json'), '{');
  assertFailure(project.run(), 1, /not valid JSON/);
});
