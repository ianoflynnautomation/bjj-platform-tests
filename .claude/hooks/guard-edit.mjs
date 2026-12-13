#!/usr/bin/env node
// PreToolUse: block edits to generated, protected, secret and output files.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const PROTECTED = [
  {
    pattern: /^src\/api\/generated\//,
    reason: 'generated from OpenAPI; use the API schema generation command',
  },
  {
    pattern: /\/__(screenshots|aria)__\//,
    reason: 'snapshot baseline; use the snapshot update workflow',
  },
  {
    pattern: /^\.github\/workflows\/.*\.lock\.yml$/,
    reason: 'compiled workflow; edit its source instead',
  },
  {
    pattern: /^playwright\/\.auth\//,
    reason: 'Playwright authentication cache',
  },
  {
    pattern: /^\.env(?!.*\.example$)/,
    reason: 'local environment configuration or secrets',
  },
  {
    pattern: /^(test-results|playwright-report|blob-report)\//,
    reason: 'generated test output',
  },
];

const deny = reason => {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason} (guard-edit.mjs)`,
      },
    }),
  );
  process.exit(0);
};

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  deny('Could not parse hook input; refusing the edit.');
}

const toolInput = input.tool_input ?? {};
const paths = [
  toolInput.file_path,
  toolInput.target_file,
  toolInput.path,
  toolInput.notebook_path,
  ...(Array.isArray(toolInput.edits)
    ? toolInput.edits.map(edit => edit?.file_path ?? edit?.target_file ?? edit?.path)
    : []),
].filter(value => typeof value === 'string');

if (paths.length === 0) process.exit(0);

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());

for (const rawPath of paths) {
  const absolute = path.resolve(root, rawPath);
  let resolved;

  try {
    // Resolve existing symlinks in the target or its nearest existing parent.
    let existing = absolute;
    const remainder = [];

    while (!existsSync(existing)) {
      const parent = path.dirname(existing);
      if (parent === existing) break;
      remainder.unshift(path.basename(existing));
      existing = parent;
    }

    resolved = path.join(realpathSync(existing), ...remainder);
  } catch {
    deny(`Cannot safely resolve edit target '${rawPath}'.`);
  }

  const relative = path.relative(root, resolved).split(path.sep).join('/');
  if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) {
    deny(`Edit target '${rawPath}' resolves outside the repository.`);
  }

  const match = PROTECTED.find(({ pattern }) => pattern.test(relative));
  if (match) {
    deny(`Do not edit '${relative}': ${match.reason}.`);
  }
}
