#!/usr/bin/env node
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';

const skillRoot = ['.agents', 'skills'];
const skillPrefix = 'development-handbook-';
const agentsFile = 'AGENTS.md';
const agentsStart = '<!-- pdh:start -->';
const agentsEnd = '<!-- pdh:end -->';
const catalog = new URL('../catalog/', import.meta.url);
const levels = [
  { title: 'Project type', file: 'project' },
  {
    title: 'Language', file: 'language', label: 'Language standards',
    rules: `- **MUST**: Apply language rules to code and tests you write or review, including naming, types, and error handling.
- **SHOULD**: Use the guide's default idioms when more than one implementation meets the requirements.
- **MAY**: Follow existing project conventions where the guide leaves a choice open.`,
  },
  {
    title: 'Framework', file: 'framework', label: 'Framework', optional: true,
    rules: `- **MUST**: When using or reviewing framework APIs or integration points, apply the guide's rules for those features.
- **SHOULD**: Reuse documented framework patterns and built-in features before introducing custom abstractions.
- **MAY**: Choose among supported framework patterns where the guide does not prescribe one.`,
  },
  {
    title: 'Architecture', file: 'architecture', label: 'Architecture',
    rules: `- **MUST**: Check file placement, ownership, and dependency direction before adding, moving, or reviewing affected code.
- **SHOULD**: Fit changes into existing modules that already own the responsibility before adding new ones.
- **MAY**: Choose another file layout only where the guide permits it and required boundaries stay intact.`,
  },
];
const labels = {
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  agnostic: 'Framework-agnostic',
  'feature-based': 'Feature-Based',
  'vertical-slice-modular': 'Vertical-Slice Modular',
};

function choicesIn(folder) {
  const names = readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort();
  return Object.fromEntries(names.map(name => [name,
    Object.hasOwn(labels, name) ? labels[name] : name.replace(/(^|-)([a-z])/g, (_, separator, char) =>
      `${separator ? ' ' : ''}${char.toUpperCase()}`),
  ]));
}

async function choose(lines, title, choices) {
  const entries = Object.entries(choices);
  stdout.write(`\n${title}\n${entries.map(([, label], i) => `  ${i + 1}) ${label}`).join('\n')}\n`);
  while (true) {
    stdout.write('> ');
    const answer = await lines.next();
    if (answer.done) throw new Error('Selection cancelled. No handbook installed.');
    const index = entries.findIndex((_, i) => answer.value.trim() === String(i + 1));
    if (index >= 0) return entries[index][0];
    stdout.write(`Choose ${entries.length === 1 ? '1' : `1–${entries.length}`}.\n`);
  }
}

function checkDestination(skillName) {
  const destination = [...skillRoot, skillName];
  let path = '';
  for (const [i, segment] of destination.entries()) {
    path = join(path, segment);
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (!entry) return;
    if (!entry.isDirectory()) throw new Error(`${path} is not a regular directory.`);
    if (i === destination.length - 1) return entry;
  }
}

function replaceHandbook(skillName, target, existing, writeHandbook) {
  const current = checkDestination(skillName);
  if (!current || current.dev !== existing.dev || current.ino !== existing.ino) {
    throw new Error(`${target} changed after confirmation. No files overwritten.`);
  }

  // Build the replacement before moving the installed handbook out of the way.
  const staging = mkdtempSync(join(...skillRoot, '.pdh-'));
  const staged = join(staging, 'handbook');
  const backup = join(staging, 'previous');
  let keepBackup = false;
  try {
    mkdirSync(staged);
    writeHandbook(staged);
    renameSync(target, backup);
    try {
      renameSync(staged, target);
    } catch (error) {
      try {
        renameSync(backup, target);
      } catch (restoreError) {
        keepBackup = true;
        throw new Error(`Could not restore ${target}. Previous handbook saved at ${backup}.`, { cause: restoreError });
      }
      throw error;
    }
  } finally {
    if (!keepBackup) rmSync(staging, { recursive: true, force: true });
  }
}

function install(skillName, projectGuide, selection, existing) {
  const target = join(...skillRoot, skillName);
  const references = selection.map(({ name, source, label, rules }) => ({
    name, label, rules, content: readFileSync(source),
  }));
  const referenceSections = references.map(({ name, label, rules }) =>
    `### [${label}](references/${name})\n\n${rules}`).join('\n\n');
  const index = readFileSync(new URL('SKILL.md', catalog), 'utf8')
    .replace('{skillName}', () => skillName)
    .replace('{references}', () => referenceSections)
    .replace('{projectGuide}', () => readFileSync(projectGuide, 'utf8').trimEnd());

  function writeHandbook(folder) {
    const refs = join(folder, 'references');
    mkdirSync(refs);
    for (const { name, content } of references) {
      writeFileSync(join(refs, name), content, { flag: 'wx' });
    }
    writeFileSync(join(folder, 'SKILL.md'), index, { flag: 'wx' });
  }

  if (existing) {
    replaceHandbook(skillName, target, existing, writeHandbook);
  } else {
    if (checkDestination(skillName)) throw new Error(`${target} already exists; no files overwritten.`);
    mkdirSync(join(...skillRoot), { recursive: true });
    mkdirSync(target);
    try {
      writeHandbook(target);
    } catch (error) {
      // ponytail: Leave partial output visible on I/O errors rather than risk deleting edits.
      throw new Error(`Installation incomplete at ${target}. Review or move the folder before retrying. ${error.message}`);
    }
  }
  return join(target, 'SKILL.md');
}

// Keeps one marked block in AGENTS.md listing every installed handbook; text outside the markers is preserved.
function linkAgents() {
  const handbooks = readdirSync(join(...skillRoot), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith(skillPrefix))
    .map(entry => [...skillRoot, entry.name, 'SKILL.md'].join('/'))
    .filter(path => lstatSync(path, { throwIfNoEntry: false })?.isFile())
    .sort();
  const block = `${agentsStart}\n## Development handbooks\n\nBefore planning, writing, or reviewing code, read the handbook for that code and every reference it lists:\n\n${handbooks.map(path => `- \`${path}\``).join('\n')}\n${agentsEnd}`;

  const entry = lstatSync(agentsFile, { throwIfNoEntry: false });
  if (entry && !entry.isFile()) throw new Error(`${agentsFile} is not a regular file.`);
  const current = entry ? readFileSync(agentsFile, 'utf8') : '';
  const start = current.indexOf(agentsStart);
  const end = current.indexOf(agentsEnd);
  let next;
  if (start === -1 && end === -1) {
    next = `${current ? `${current.replace(/\n*$/, '')}\n\n` : ''}${block}\n`;
  } else if (start !== -1 && end > start && current.indexOf(agentsStart, start + 1) === -1 &&
    current.indexOf(agentsEnd, end + 1) === -1) {
    next = current.slice(0, start) + block + current.slice(end + agentsEnd.length);
  } else {
    throw new Error(`${agentsFile} has unmatched or repeated ${agentsStart} / ${agentsEnd} markers.`);
  }
  if (next === current) return false;

  // Write a sibling file and rename it so a failed write never truncates the existing AGENTS.md.
  const temporary = `${agentsFile}.pdh-${process.pid}`;
  writeFileSync(temporary, next, { flag: 'wx', mode: entry?.mode });
  try {
    renameSync(temporary, agentsFile);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
  return true;
}

async function main(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    console.log(`Usage: pdh\n\nChoose a project type, language, framework, and architecture, in that order.\nInstalls a handbook in ${join(...skillRoot, `${skillPrefix}<project-type>`)} under the current directory\nand lists installed handbooks in a marked block in ${agentsFile}.`);
    return;
  }
  if (args.length) throw new Error('No arguments expected. Use --help for usage.');

  const input = createInterface({ input: stdin, output: stdout, crlfDelay: Infinity });
  input.on('SIGINT', () => input.close());
  const selection = [];
  let skillName;
  let projectGuide;
  let existing;
  try {
    const lines = input[Symbol.asyncIterator]();
    let folder = catalog;
    for (const { title, file, label, optional, rules } of levels) {
      const choices = choicesIn(folder);
      if (!Object.keys(choices).length) throw new Error(`No ${title.toLowerCase()} choices in ${folder.pathname}.`);
      const id = await choose(lines, title, choices);
      folder = new URL(`${encodeURIComponent(id)}/`, folder);
      const source = new URL(`${file}.md`, folder);
      if (file === 'project') {
        skillName = `${skillPrefix}${id}`;
        projectGuide = source;
        continue;
      }
      if (optional && !lstatSync(source, { throwIfNoEntry: false })) continue;
      selection.push({ name: `${file}-standard.md`, source, label, rules });
    }
    existing = checkDestination(skillName);
    if (existing) {
      stdout.write(`Replace ${join(...skillRoot, skillName)}? This removes local edits and old references. [y/N] `);
      const answer = await lines.next();
      if (answer.done || !/^y(es)?$/i.test(answer.value.trim())) {
        throw new Error('Replacement cancelled. No files overwritten.');
      }
    }
  } finally {
    input.close();
  }

  console.log(`Installed ${install(skillName, projectGuide, selection, existing)}`);
  try {
    if (linkAgents()) console.log(`Updated ${agentsFile}`);
  } catch (error) {
    throw new Error(`Handbook installed, but ${agentsFile} was not updated. ${error.message}`);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(`pdh: ${error.message}`);
  process.exitCode = 1;
}
