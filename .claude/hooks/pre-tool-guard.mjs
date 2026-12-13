#!/usr/bin/env node
// PreToolUse: shared safety checks plus optional per-agent scopes.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const SHELL_TOOLS = new Set(['Bash', 'Shell', 'run_terminal_command']);
const READ_TOOLS = new Set(['Read', 'read_file', 'view_file']);
const WRITE_TOOLS = new Set([
  'Edit',
  'MultiEdit',
  'Write',
  'Delete',
  'NotebookEdit',
  'StrReplace',
  'search_replace',
  'write',
  'delete_file',
]);

// These policies apply only to the named agents. Add other agents only when
// their actual file and shell responsibilities are known.
const AGENT_POLICIES = {
  'playwright-test-reviewer': { write: null, shell: 'readonly' },
  'playwright-test-planner': { write: 'specs/features/', shell: 'none' },
  'playwright-exploratory-tester': {
    write: 'specs/exploration/',
    shell: 'playwright-cli',
  },
  'playwright-mutation-auditor': {
    write: 'specs/mutation/',
    shell: 'mutation-audit',
  },
};

const READ_COMMANDS = /^(head|tail|wc|sort|cut|grep|rg|ls|cat|uniq)\b/;
const EXPLORE_SEED = /^npx playwright test\b.*\btests\/agents\/explore\.spec\.ts\b.*--debug=cli\b/;

const SHELL_PROFILES = {
  none: [],
  readonly: [
    /^git (status|diff|log|show|ls-files|rev-parse|merge-base|blame)\b/,
    /^npm run (lint|typecheck|spec:check)\b/,
    /^npx (tsc --noEmit|oxlint)\b/,
    /^npx playwright test\b.*\s--list\b/,
    READ_COMMANDS,
  ],
  'playwright-cli': [
    /^npx playwright cli\b/,
    EXPLORE_SEED,
    /^curl -s\b(?!.*\s(-X|--request|-d|--data\S*|-F|--form|-T|--upload-file)\b)/,
    /^gh issue (list|view|create|comment)\b/,
    READ_COMMANDS,
  ],
  'mutation-audit': [
    /^npm run mutation:audit\b/,
    /^npx playwright cli\b/,
    EXPLORE_SEED,
    /^npx playwright test\b/,
    READ_COMMANDS,
  ],
};

const deny = reason => {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason} (pre-tool-guard.mjs)`,
      },
    }),
  );
  process.exit(0);
};

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    deny('Could not parse hook input; refusing the tool call.');
  }
}

function blankQuotedText(command) {
  return command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '""');
}

function resolveForCheck(root, rawPath) {
  const absolute = path.resolve(root, rawPath);
  let existing = absolute;
  const remainder = [];

  while (!existsSync(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) break;
    remainder.unshift(path.basename(existing));
    existing = parent;
  }

  const realExisting = realpathSync(existing);
  return path.join(realExisting, ...remainder);
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}

const input = readInput();
const toolName = input.tool_name ?? '';
const toolInput = input.tool_input ?? {};
// Claude sends agent_type. Grok sends subagentType on the subagent's own events.
const agent = input.agent_type ?? input.subagent_type ?? input.subagentType ?? '';
const policy = AGENT_POLICIES[agent];

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());

// Shared shell protections apply to every agent.
if (SHELL_TOOLS.has(toolName) && typeof toolInput.command === 'string') {
  const command = toolInput.command.replace(/\\\r?\n\s*/g, ' ').trim();
  const bare = blankQuotedText(command);

  if (/(^|[;&|(\n])\s*(?:[A-Z_][A-Z0-9_]*=\S*\s+)*git(?:\s+-[cC]\s+\S+)?\s+(commit|push)\b/.test(bare)) {
    deny('Git commit and push must be performed manually.');
  }

  if (/\b(prod|production)\b.*(--project\b|PW_ENV\b|ENV\b|BASE_URL\b|test:)/i.test(bare)) {
    deny('Tests must not target production.');
  }

  if (/(^|[\s'"/=])\.env\.(?!example\b)[\w.-]+|playwright\/\.auth\//.test(command)) {
    deny('Do not read or modify local environment secrets or Playwright auth state.');
  }

  if (policy) {
    const allowed = SHELL_PROFILES[policy.shell] ?? [];
    const unsafeSyntax = /[;&><`\n]|\$\(|--fix\b|--write\b|--update-snapshots\b|--output\b|--pre\b|\s-o\b/;
    const stages = bare
      .replace(/\s-o \/dev\/null\b/g, '')
      .split('|')
      .map(stage => stage.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)*/, ''));

    if (
      allowed.length === 0 ||
      !command ||
      unsafeSyntax.test(bare) ||
      !stages.every(stage => allowed.some(pattern => pattern.test(stage)))
    ) {
      deny(`${agent} shell command is outside its '${policy.shell}' scope.`);
    }
  }
}

if (READ_TOOLS.has(toolName)) {
  // read_file uses target_file. Claude's Read tool uses file_path.
  const rawPath = toolInput.file_path ?? toolInput.target_file ?? toolInput.path;
  if (typeof rawPath === 'string') {
    const normalized = rawPath.split(path.sep).join('/');
    if (/(^|\/)\.env\.(?!example$)[^/]+$/.test(normalized) || /(^|\/)playwright\/\.auth\//.test(normalized)) {
      deny('Reading local secrets or Playwright auth state is blocked.');
    }
  }
}

if (WRITE_TOOLS.has(toolName)) {
  if (policy?.write === null) {
    deny(`${agent} is read-only and may not modify files.`);
  }

  const paths = [
    toolInput.file_path,
    toolInput.target_file,
    toolInput.path,
    toolInput.notebook_path,
    ...(Array.isArray(toolInput.edits)
      ? toolInput.edits.map(edit => edit?.file_path ?? edit?.target_file ?? edit?.path)
      : []),
  ].filter(value => typeof value === 'string');

  if (paths.length === 0) {
    deny('Write blocked: could not identify the target file.');
  }

  for (const rawPath of paths) {
    let target;
    try {
      target = resolveForCheck(root, rawPath);
    } catch {
      deny(`Write blocked: could not safely resolve '${rawPath}'.`);
    }

    if (!isInside(root, target)) {
      deny(`Write blocked: '${rawPath}' resolves outside the repository.`);
    }

    if (policy?.write) {
      const relative = path.relative(root, target).split(path.sep).join('/');
      const prefix = policy.write.endsWith('/') ? policy.write : `${policy.write}/`;

      if (!relative.startsWith(prefix)) {
        deny(`${agent} may only write under '${prefix}'.`);
      }
    }
  }
}
