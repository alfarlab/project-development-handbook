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

const frontendLanguages = ['javascript', 'typescript'];
const backendLanguages = ['javascript', 'python', 'rust', 'typescript'];
const branches = [
  ...frontendLanguages.map((language, i) => ({
    choices: [2, i + 1, 1, 1], project: 'frontend', language, framework: 'react', architecture: 'feature-based',
  })),
  ...backendLanguages.flatMap((language, i) => ['layered', 'modular'].map((architecture, j) => ({
    choices: [1, i + 1, 1, j + 1], project: 'backend', language, framework: 'agnostic', architecture,
  }))),
  { choices: [1, 3, 2, 1], project: 'backend', language: 'rust', framework: 'axum', architecture: 'vertical-slice-modular' },
];

for (const { choices, project, language, framework, architecture } of branches) {
  test(`installs only ${project} / ${language} / ${framework} / ${architecture} references`, (t) => {
    const cwd = workspace(t);
    const result = run(cwd, `${choices.join('\n')}\n`);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.match(/^(Project type|Language|Framework|Architecture)$/gm),
      ['Project type', 'Language', 'Framework', 'Architecture']);
    const languageMenu = project === 'frontend' ? '  1) JavaScript\n  2) TypeScript' :
      '  1) JavaScript\n  2) Python\n  3) Rust\n  4) TypeScript';
    assert.ok(result.stdout.includes(`\nLanguage\n${languageMenu}\n> `));
    const frameworkMenu = project === 'frontend' ? '  1) React' :
      `  1) Framework-agnostic${language === 'rust' ? '\n  2) Axum' : ''}`;
    assert.ok(result.stdout.includes(`\nFramework\n${frameworkMenu}\n> `));
    const architectureMenu = {
      react: '  1) Feature-Based',
      agnostic: '  1) Layered\n  2) Modular',
      axum: '  1) Vertical-Slice Modular',
    }[framework];
    assert.ok(result.stdout.includes(`\nArchitecture\n${architectureMenu}\n> `));

    const output = join(cwd, target);
    assert.deepEqual(readdirSync(output).sort(), ['SKILL.md', 'references']);
    const index = readFileSync(join(output, 'SKILL.md'), 'utf8');
    assert.match(index, /^---\nname: project-development-handbook\ndescription: .+\n---/);
    const languagePath = `${project}/${language}`;
    const frameworkPath = `${languagePath}/${framework}`;
    const expected = [
      ['Project practices', project, `${project}/project`],
      ['Language standards', language, `${languagePath}/language`],
      ...(framework === 'react' ? [['Framework', 'react', `${frameworkPath}/framework`]] : []),
      ['Architecture', architecture, `${frameworkPath}/${architecture}/architecture`],
    ];
    assert.deepEqual(readdirSync(join(output, 'references')).sort(), expected.map(([, name]) => `${name}.md`).sort());
    for (const [label, name, source] of expected) {
      assert.ok(index.includes(`[${label}](references/${name}.md)`));
      const template = new URL(`../catalog/${source}.md`, import.meta.url);
      assert.equal(readFileSync(join(output, 'references', `${name}.md`), 'utf8'), readFileSync(template, 'utf8'));
    }
  });
}

test('rejects Axum for a non-Rust backend', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n2\n2\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Choose 1\./);
  assert.doesNotMatch(result.stdout, /\nArchitecture\n/);
  assert.deepEqual(readdirSync(cwd), []);
});

test('rejects Python in the frontend language menu and prompts again', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '2\n3\n1\n1\n1\n');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Choose 1–2/);
  assert.ok(existsSync(join(cwd, target, 'references/javascript.md')));
});

test('leaves the project unchanged when input closes before selection is complete', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n3\n2\n');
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

  const result = run(cwd, '1\n1\n1\n1\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not a regular directory/);
  assert.deepEqual(readdirSync(outside), []);
});

test('shows help without prompting or writing files', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '', '--help');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Usage: node .*project-development-handbook\/bin\/pdh\.mjs$/m);
  assert.deepEqual(readdirSync(cwd), []);
});
