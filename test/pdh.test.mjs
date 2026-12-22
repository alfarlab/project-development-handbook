import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/pdh.mjs', import.meta.url));
const target = '.agent/skill/project-development-handbook';

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pdh-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function run(cwd, input = '', ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd, input, encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

for (const [typeChoice, type] of ['frontend', 'backend'].entries()) {
  const guides = type === 'frontend' ? ['react'] : ['layered', 'modular'];
  const languages = type === 'frontend' ? ['typescript', 'javascript'] : ['typescript', 'javascript', 'python'];
  for (const [guideChoice, guide] of guides.entries()) {
    for (const [languageChoice, language] of languages.entries()) {
      test(`installs only ${type} / ${guide} / ${language} references`, (t) => {
        const cwd = workspace(t);
        const result = run(cwd, `${typeChoice + 1}\n${guideChoice + 1}\n${languageChoice + 1}\n`);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.includes('3) Python'), type === 'backend');
        if (type === 'frontend') {
          assert.match(result.stdout, /\nFramework\n  1\) React\n> /);
          assert.doesNotMatch(result.stdout, /Layered|Modular/);
        } else {
          assert.match(result.stdout, /\nArchitecture\n  1\) Layered\n  2\) Modular\n> /);
          assert.doesNotMatch(result.stdout, /Framework|React/);
        }

        const output = join(cwd, target);
        assert.deepEqual(readdirSync(output).sort(), ['SKILL.md', 'references']);
        const index = readFileSync(join(output, 'SKILL.md'), 'utf8');
        assert.match(index, /^---\nname: project-development-handbook\ndescription: .+\n---/);
        const expected = [
          [type, `project/${type}`],
          [guide, type === 'frontend' ? 'framework/react' : `architecture/backend/${guide}`],
          [language, `language/${language}`],
        ];
        const guideLabel = type === 'frontend' ? 'Framework' : 'Architecture';
        assert.ok(index.includes(`[${guideLabel}](references/${guide}.md)`));
        assert.deepEqual(readdirSync(join(output, 'references')).sort(), expected.map(([name]) => `${name}.md`).sort());
        for (const [name, source] of expected) {
          assert.ok(index.includes(`(references/${name}.md)`));
          const template = new URL(`../catalog/${source}.md`, import.meta.url);
          assert.equal(readFileSync(join(output, 'references', `${name}.md`), 'utf8'), readFileSync(template, 'utf8'));
        }
      });
    }
  }
}

test('rejects unavailable frontend frameworks', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n2\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Choose 1\./);
  assert.doesNotMatch(result.stdout, /\nLanguage\n/);
  assert.deepEqual(readdirSync(cwd), []);
});

test('rejects Python in the frontend language menu and prompts again', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n1\n3\n2\n');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Choose 1–2/);
  assert.ok(existsSync(join(cwd, target, 'references/javascript.md')));
});

test('leaves the project unchanged when input closes before selection is complete', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '2\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Selection cancelled/);
  assert.deepEqual(readdirSync(cwd), []);
});

test('does not overwrite an existing handbook', (t) => {
  const cwd = workspace(t);
  const output = join(cwd, target);
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'SKILL.md'), 'Local changes\n');

  const result = run(cwd);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /already exists/);
  assert.deepEqual(readdirSync(output), ['SKILL.md']);
  assert.equal(readFileSync(join(output, 'SKILL.md'), 'utf8'), 'Local changes\n');
});

test('does not write through a symlinked destination parent', (t) => {
  const cwd = workspace(t);
  const outside = workspace(t);
  symlinkSync(outside, join(cwd, '.agent'), 'junction');

  const result = run(cwd, '1\n1\n1\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not a regular directory/);
  assert.deepEqual(readdirSync(outside), []);
});

test('shows help without prompting or writing files', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '', '--help');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /npx @alfarlab\/pdh/);
  assert.deepEqual(readdirSync(cwd), []);
});
