#!/usr/bin/env node
/**
 * Regression test suite for `.agents/scripts/init.mjs` `--upgrade` preservation rules:
 * 1. Preserves `.agents/project.config.json` when `savedUserCfg` is present
 * 2. Always preserves `.agents/rules/` (files and nested subdirs), even if upstream ships files in `rules/` or `savedUserCfg` is null
 * 3. Preserves custom file/directory paths listed in `savedUserCfg.preserve` (with or without `.agents/` prefix or trailing slash)
 * 4. Updates core ZeroBurn files (`.agents/AGENTS.md`, unpreserved `.agents/base/*`, new upstream files)
 * 5. Preserves CLI `--version` entrypoint behavior
 *
 * Usage:
 *   node benchmarks/test-init-upgrade.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  applyUpgradeOverlay,
  normalizePreserveEntries,
} from '../.agents/scripts/init.mjs';

const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'zeroburn-upgrade-test-'));

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

try {
  // 1. normalizePreserveEntries handles relative, .agents/-prefixed, Windows slashes, and invalid values
  assert.deepEqual(
    normalizePreserveEntries([
      'base/CORE.md',
      '.agents/scripts/custom.mjs',
      './plugins/my-plugin/',
      '  .agents\\hooks\\local.mjs  ',
      '',
      '.',
      '.agents',
      null,
      42,
    ]),
    ['base/CORE.md', 'scripts/custom.mjs', 'plugins/my-plugin', 'hooks/local.mjs']
  );
  assert.deepEqual(normalizePreserveEntries(undefined), []);

  // 2. Full overlay test with savedUserCfg + rules/ + preserve[]
  const upstreamAgents = path.join(TMP_ROOT, 'upstream', '.agents');
  const destAgents = path.join(TMP_ROOT, 'repo', '.agents');

  // Seed upstream template
  writeFile(path.join(upstreamAgents, 'AGENTS.md'), 'UPSTREAM_AGENTS_V2');
  writeFile(path.join(upstreamAgents, 'project.config.json'), '{"projectName":"template"}');
  writeFile(path.join(upstreamAgents, 'base', 'CORE.md'), 'UPSTREAM_CORE');
  writeFile(path.join(upstreamAgents, 'base', 'VARIABLES.md'), 'UPSTREAM_VARIABLES');
  writeFile(path.join(upstreamAgents, 'plugins', 'custom', 'plugin.json'), '{"version":"upstream"}');
  writeFile(path.join(upstreamAgents, 'scripts', 'custom.mjs'), 'UPSTREAM_CUSTOM');
  writeFile(path.join(upstreamAgents, 'scripts', 'new-helper.mjs'), 'UPSTREAM_NEW_HELPER');
  // Even if an upstream template ever shipped something inside rules/, it must be skipped
  writeFile(path.join(upstreamAgents, 'rules', '.gitkeep'), '');
  writeFile(path.join(upstreamAgents, 'rules', 'repo.md'), 'UPSTREAM_CONFLICT');
  writeFile(path.join(upstreamAgents, 'rules', 'nested', 'sub.md'), 'UPSTREAM_SUB_CONFLICT');

  // Seed existing repo .agents/
  const savedUserCfg = {
    projectName: 'my-real-app',
    preserve: ['.agents/base/CORE.md', 'scripts/custom.mjs', 'plugins/custom/'],
  };
  writeFile(path.join(destAgents, 'AGENTS.md'), 'OLD_AGENTS_V1');
  writeFile(path.join(destAgents, 'project.config.json'), JSON.stringify(savedUserCfg));
  writeFile(path.join(destAgents, 'base', 'CORE.md'), 'USER_CUSTOM_CORE');
  writeFile(path.join(destAgents, 'base', 'VARIABLES.md'), 'OLD_VARIABLES');
  writeFile(path.join(destAgents, 'plugins', 'custom', 'plugin.json'), '{"version":"user"}');
  writeFile(path.join(destAgents, 'scripts', 'custom.mjs'), 'USER_CUSTOM_SCRIPT');
  writeFile(path.join(destAgents, 'rules', 'repo.md'), 'USER_REPO_RULES');
  writeFile(path.join(destAgents, 'rules', 'nested', 'sub.md'), 'USER_SUB_RULES');

  applyUpgradeOverlay(upstreamAgents, destAgents, savedUserCfg);

  // Core files updated
  assert.equal(fs.readFileSync(path.join(destAgents, 'AGENTS.md'), 'utf8'), 'UPSTREAM_AGENTS_V2');
  assert.equal(fs.readFileSync(path.join(destAgents, 'base', 'VARIABLES.md'), 'utf8'), 'UPSTREAM_VARIABLES');
  assert.equal(fs.readFileSync(path.join(destAgents, 'scripts', 'new-helper.mjs'), 'utf8'), 'UPSTREAM_NEW_HELPER');

  // project.config.json preserved
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(destAgents, 'project.config.json'), 'utf8')),
    savedUserCfg
  );

  // .agents/rules/ always preserved (both top-level and nested; upstream .gitkeep not copied)
  assert.equal(fs.readFileSync(path.join(destAgents, 'rules', 'repo.md'), 'utf8'), 'USER_REPO_RULES');
  assert.equal(fs.readFileSync(path.join(destAgents, 'rules', 'nested', 'sub.md'), 'utf8'), 'USER_SUB_RULES');
  assert.equal(fs.existsSync(path.join(destAgents, 'rules', '.gitkeep')), false);

  // Custom preserve entries preserved
  assert.equal(fs.readFileSync(path.join(destAgents, 'base', 'CORE.md'), 'utf8'), 'USER_CUSTOM_CORE');
  assert.equal(fs.readFileSync(path.join(destAgents, 'scripts', 'custom.mjs'), 'utf8'), 'USER_CUSTOM_SCRIPT');
  assert.equal(
    fs.readFileSync(path.join(destAgents, 'plugins', 'custom', 'plugin.json'), 'utf8'),
    '{"version":"user"}'
  );

  // 3. Even when savedUserCfg is null, .agents/rules/ is still preserved while project.config.json is copied
  const destNoCfg = path.join(TMP_ROOT, 'repo-nocfg', '.agents');
  writeFile(path.join(destNoCfg, 'rules', 'repo.md'), 'USER_REPO_RULES_NOCFG');
  applyUpgradeOverlay(upstreamAgents, destNoCfg, null);
  assert.equal(fs.readFileSync(path.join(destNoCfg, 'rules', 'repo.md'), 'utf8'), 'USER_REPO_RULES_NOCFG');
  assert.equal(fs.readFileSync(path.join(destNoCfg, 'project.config.json'), 'utf8'), '{"projectName":"template"}');

  // 4. CLI entrypoint guard still executes `--version`
  const cliRes = spawnSync(process.execPath, ['.agents/scripts/init.mjs', '--version'], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
  assert.equal(cliRes.status, 0, `init.mjs --version failed: ${cliRes.stderr}`);
  assert.match(cliRes.stdout, /^zeroburn v\d+\.\d+\.\d+/);

  console.log('✅ All init-upgrade tests PASSED (rules/ preservation, preserve[], config preservation, CLI --version)');
} finally {
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
}
