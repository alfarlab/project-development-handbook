#!/usr/bin/env node
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';

const destination = ['.agent', 'skill', 'project-development-handbook'];
const target = join(...destination);
const catalog = new URL('../catalog/', import.meta.url);
const levels = [
  { title: 'Project type', file: 'project', label: 'Project practices' },
  { title: 'Language', file: 'language', label: 'Language standards' },
  { title: 'Framework', file: 'framework', label: 'Framework', optional: true },
  { title: 'Architecture', file: 'architecture', label: 'Architecture' },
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

function checkDestination() {
  let path = '';
  for (const [i, segment] of destination.entries()) {
    path = join(path, segment);
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (!entry) return;
    if (i === destination.length - 1) throw new Error(`${target} already exists; no files overwritten.`);
    if (!entry.isDirectory()) throw new Error(`${path} is not a regular directory.`);
  }
}

function install(selection) {
  const references = selection.map(({ name, source, label }) => ({
    name, label, content: readFileSync(source),
  }));
  const links = references.map(({ name, label }) => `- [${label}](references/${name})`).join('\n');
  const index = readFileSync(new URL('SKILL.md', catalog), 'utf8').replace('{references}', () => links);

  checkDestination();
  mkdirSync(join(...destination.slice(0, -1)), { recursive: true });
  mkdirSync(target);
  try {
    const folder = join(target, 'references');
    mkdirSync(folder);
    for (const { name, content } of references) {
      writeFileSync(join(folder, name), content, { flag: 'wx' });
    }
    writeFileSync(join(target, 'SKILL.md'), index, { flag: 'wx' });
  } catch (error) {
    // ponytail: Leave partial output visible on I/O errors rather than risk deleting edits.
    throw new Error(`Installation incomplete at ${target}. Review or move the folder before retrying. ${error.message}`);
  }
}

async function main(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    console.log(`Usage: node /path/to/project-development-handbook/bin/pdh.mjs\n\nChoose a project type, language, framework, and architecture, in that order.\nInstalls a handbook in ${target} under the current directory.`);
    return;
  }
  if (args.length) throw new Error('No arguments expected. Use --help for usage.');
  checkDestination();

  const input = createInterface({ input: stdin, output: stdout, crlfDelay: Infinity });
  input.on('SIGINT', () => input.close());
  const selection = [];
  try {
    const lines = input[Symbol.asyncIterator]();
    let folder = catalog;
    for (const { title, file, label, optional } of levels) {
      const choices = choicesIn(folder);
      if (!Object.keys(choices).length) throw new Error(`No ${title.toLowerCase()} choices in ${folder.pathname}.`);
      const id = await choose(lines, title, choices);
      folder = new URL(`${encodeURIComponent(id)}/`, folder);
      const source = new URL(`${file}.md`, folder);
      if (optional && !lstatSync(source, { throwIfNoEntry: false })) continue;
      selection.push({ name: `${id}.md`, source, label });
    }
  } finally {
    input.close();
  }

  install(selection);
  console.log(`Installed ${join(target, 'SKILL.md')}`);
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(`pdh: ${error.message}`);
  process.exitCode = 1;
}
