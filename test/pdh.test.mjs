import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/pdh.mjs', import.meta.url));
const skillRoot = '.agents/skills';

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

    const target = join(skillRoot, `development-handbook-${project}`);
    assert.ok(result.stdout.includes(`Installed ${join(target, 'SKILL.md')}\n`));
    const output = join(cwd, target);
    assert.deepEqual(readdirSync(output).sort(), ['SKILL.md', 'references']);
    const index = readFileSync(join(output, 'SKILL.md'), 'utf8');
    assert.match(index, new RegExp(`^---\nname: development-handbook-${project}\ndescription: .+\n---`));
    const languagePath = `${project}/${language}`;
    const frameworkPath = `${languagePath}/${framework}`;
    const expected = [
      ['Language standards', 'language-standard.md', `${languagePath}/language`],
      ...(framework === 'react' ? [['Framework', 'framework-standard.md', `${frameworkPath}/framework`]] : []),
      ['Architecture', 'architecture-standard.md', `${frameworkPath}/${architecture}/architecture`],
    ];
    assert.deepEqual(readdirSync(join(output, 'references')).sort(), expected.map(([, name]) => name).sort());
    const projectGuide = readFileSync(new URL(`../catalog/${project}/project.md`, import.meta.url), 'utf8');
    assert.ok(index.includes(projectGuide.trimEnd()));
    const referenceSection = index.split('\n## References\n')[1];
    assert.match(referenceSection, /\*\*MUST\*\* open and read every reference listed below before/);
    const referenceBlocks = [...referenceSection.matchAll(/^### \[([^\]]+)\]\(references\/([^/)]+)\)\n\n((?:- .*\n)+)/gm)];
    assert.deepEqual(referenceBlocks.map(([, label, name]) => [label, name]),
      expected.map(([label, name]) => [label, name]));
    for (const [, , , rules] of referenceBlocks) {
      assert.deepEqual([...rules.matchAll(/^- \*\*(MUST|SHOULD|MAY)\*\*:/gm)].map(([, level]) => level),
        ['MUST', 'SHOULD', 'MAY']);
    }
    for (const [, name, source] of expected) {
      const template = new URL(`../catalog/${source}.md`, import.meta.url);
      assert.equal(readFileSync(join(output, 'references', name), 'utf8'), readFileSync(template, 'utf8'));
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
  const installed = join(cwd, skillRoot, 'development-handbook-frontend', 'references/language-standard.md');
  const template = new URL('../catalog/frontend/javascript/language.md', import.meta.url);
  assert.equal(readFileSync(installed, 'utf8'), readFileSync(template, 'utf8'));
});

test('leaves the project unchanged when input closes before selection is complete', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n3\n2\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Selection cancelled/);
  assert.deepEqual(readdirSync(cwd), []);
});

test('installs frontend and backend handbooks side by side', (t) => {
  const cwd = workspace(t);
  const backend = run(cwd, '1\n3\n2\n1\n');
  assert.equal(backend.status, 0, backend.stderr);
  const frontend = run(cwd, '2\n2\n1\n1\n');
  assert.equal(frontend.status, 0, frontend.stderr);
  assert.deepEqual(readdirSync(join(cwd, skillRoot)).sort(), ['development-handbook-backend', 'development-handbook-frontend']);
  assert.ok(existsSync(join(cwd, skillRoot, 'development-handbook-backend', 'references/architecture-standard.md')));
  assert.ok(existsSync(join(cwd, skillRoot, 'development-handbook-frontend', 'references/architecture-standard.md')));
});

test('replaces only the selected handbook after confirmation', (t) => {
  const cwd = workspace(t);
  const backend = join(cwd, skillRoot, 'development-handbook-backend');
  const frontend = join(cwd, skillRoot, 'development-handbook-frontend', 'SKILL.md');
  const initial = run(cwd, '1\n3\n2\n1\n');
  assert.equal(initial.status, 0, initial.stderr);
  mkdirSync(join(frontend, '..'), { recursive: true });
  writeFileSync(frontend, 'Frontend edits\n');
  writeFileSync(join(backend, 'SKILL.md'), 'Backend edits\n');
  writeFileSync(join(backend, 'references', 'backend.md'), 'Legacy reference\n');

  const result = run(cwd, '1\n2\n1\n1\nyes\n');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Replace .*development-handbook-backend.*\[y\/N\]/);
  assert.deepEqual(readdirSync(join(backend, 'references')).sort(), ['architecture-standard.md', 'language-standard.md']);
  const template = new URL('../catalog/backend/python/agnostic/layered/architecture.md', import.meta.url);
  assert.equal(readFileSync(join(backend, 'references', 'architecture-standard.md'), 'utf8'), readFileSync(template, 'utf8'));
  assert.match(readFileSync(join(backend, 'SKILL.md'), 'utf8'), /references\/architecture-standard\.md/);
  assert.equal(readFileSync(frontend, 'utf8'), 'Frontend edits\n');
  assert.deepEqual(readdirSync(join(cwd, skillRoot)).sort(), ['development-handbook-backend', 'development-handbook-frontend']);
});

for (const [label, answer] of [['declined', 'n\n'], ['blank', '\n'], ['input closed', '']]) {
  test(`keeps the installed handbook when confirmation is ${label}`, (t) => {
    const cwd = workspace(t);
    const target = join(skillRoot, 'development-handbook-backend');
    const output = join(cwd, target);
    mkdirSync(output, { recursive: true });
    writeFileSync(join(output, 'SKILL.md'), 'Local changes\n');

    const result = run(cwd, `1\n2\n1\n1\n${answer}`);
    assert.notEqual(result.status, 0);
    assert.ok(result.stdout.includes(`Replace ${target}`));
    assert.match(result.stderr, /No files overwritten\./);
    assert.deepEqual(readdirSync(output), ['SKILL.md']);
    assert.equal(readFileSync(join(output, 'SKILL.md'), 'utf8'), 'Local changes\n');
  });
}

test('does not write through a symlinked destination parent', (t) => {
  const cwd = workspace(t);
  const outside = workspace(t);
  symlinkSync(outside, join(cwd, '.agents'), 'junction');

  const result = run(cwd, '1\n1\n1\n1\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not a regular directory/);
  assert.deepEqual(readdirSync(outside), []);
});

test('does not replace a symlinked handbook', (t) => {
  const cwd = workspace(t);
  const outside = workspace(t);
  const root = join(cwd, skillRoot);
  const target = join(root, 'development-handbook-backend');
  mkdirSync(root, { recursive: true });
  symlinkSync(outside, target, 'junction');
  writeFileSync(join(outside, 'SKILL.md'), 'External handbook\n');

  const result = run(cwd, '1\n2\n1\n1\ny\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not a regular directory/);
  assert.doesNotMatch(result.stdout, /Replace /);
  assert.deepEqual(readdirSync(root), ['development-handbook-backend']);
  assert.equal(readFileSync(join(target, 'SKILL.md'), 'utf8'), 'External handbook\n');
});

test('lists installed handbooks in AGENTS.md and keeps existing text', (t) => {
  const cwd = workspace(t);
  const agents = join(cwd, 'AGENTS.md');
  writeFileSync(agents, '# Rules\n\nKeep this.\n');
  const backend = run(cwd, '1\n3\n2\n1\n');
  assert.equal(backend.status, 0, backend.stderr);
  assert.match(backend.stdout, /^Updated AGENTS\.md$/m);
  writeFileSync(agents, `${readFileSync(agents, 'utf8')}\nAfter block.\n`);
  const frontend = run(cwd, '2\n2\n1\n1\n');
  assert.equal(frontend.status, 0, frontend.stderr);

  const block = '<!-- pdh:start -->\n## Development handbooks\n\n' +
    'Before planning, writing, or reviewing code, read the handbook for that code and every reference it lists:\n\n' +
    `- \`${skillRoot}/development-handbook-backend/SKILL.md\`\n` +
    `- \`${skillRoot}/development-handbook-frontend/SKILL.md\`\n<!-- pdh:end -->`;
  const expected = `# Rules\n\nKeep this.\n\n${block}\n\nAfter block.\n`;
  assert.equal(readFileSync(agents, 'utf8'), expected);

  const again = run(cwd, '2\n2\n1\n1\ny\n');
  assert.equal(again.status, 0, again.stderr);
  assert.doesNotMatch(again.stdout, /Updated AGENTS\.md/);
  assert.equal(readFileSync(agents, 'utf8'), expected);
});

test('creates AGENTS.md when the project has none', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '1\n1\n1\n1\n');
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'),
    /^<!-- pdh:start -->\n[^]*development-handbook-backend\/SKILL\.md`\n<!-- pdh:end -->\n$/);
});

for (const [label, content] of [
  ['an unmatched marker', 'Notes\n<!-- pdh:start -->\n'],
  ['repeated markers', '<!-- pdh:start -->\n<!-- pdh:end -->\n<!-- pdh:start -->\n<!-- pdh:end -->\n'],
]) {
  test(`leaves AGENTS.md unchanged when it has ${label}`, (t) => {
    const cwd = workspace(t);
    writeFileSync(join(cwd, 'AGENTS.md'), content);
    const result = run(cwd, '1\n1\n1\n1\n');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Handbook installed, but AGENTS\.md was not updated\. .*markers/);
    assert.ok(existsSync(join(cwd, skillRoot, 'development-handbook-backend', 'SKILL.md')));
    assert.equal(readFileSync(join(cwd, 'AGENTS.md'), 'utf8'), content);
    assert.deepEqual(readdirSync(cwd).sort(), ['.agents', 'AGENTS.md']);
  });
}

test('does not write through a symlinked AGENTS.md', (t) => {
  const cwd = workspace(t);
  const outside = workspace(t);
  writeFileSync(join(outside, 'AGENTS.md'), 'External\n');
  symlinkSync(join(outside, 'AGENTS.md'), join(cwd, 'AGENTS.md'));
  const result = run(cwd, '1\n1\n1\n1\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /AGENTS\.md is not a regular file/);
  assert.equal(readFileSync(join(outside, 'AGENTS.md'), 'utf8'), 'External\n');
});

test('shows help without prompting or writing files', (t) => {
  const cwd = workspace(t);
  const result = run(cwd, '', '--help');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Usage: pdh$/m);
  assert.ok(result.stdout.includes(join(skillRoot, 'development-handbook-<project-type>')));
  assert.deepEqual(readdirSync(cwd), []);
});
