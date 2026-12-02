// scripts/check-insights-copies.sh, run against throwaway repositories (the
// security review of the websites, finding 1).
//
// What is pinned here is that the check cannot be PASSED by hiding a copy: a
// deleted file, a dropped provenance line, an edited body, a copy nobody
// registered and an empty manifest each have to fail. Before this, the check
// looked only at files that still CARRIED a provenance line, so deleting a copy
// or dropping its line passed silently. The real manifest is checked for real
// by `npm test`'s last step; this proves the check itself.

import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repoRoot = path.resolve(__dirname, '..');
const SCRIPT = 'scripts/check-insights-copies.sh';
const MANIFEST = 'scripts/copies-from-eatinsta-insights.tsv';
const SHA = '830a345';

const made: string[] = [];
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

function tmp(name: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), `ein-copies-${name}-`));
  made.push(dir);
  return dir;
}

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t.test', ...args], { cwd, stdio: 'pipe' });
}

function write(root: string, file: string, body: string): void {
  mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(root, file), body);
}

const BODY_A = "export const A = 'Insights wrote this';\n";
const BODY_B = "export const B = 'changed for the admin';\n";
const DATA = '{"cases":[1,2,3]}\n';
const line = (file: string, tail = '; keep in step.') => `// From eatinsta-insights ${SHA} (${file})${tail}\n`;

/** A fake Insights repo with the three files a copy can take, committed. */
function theirRepo(): string {
  const root = tmp('insights');
  git(root, 'init', '-q', '-b', 'main');
  write(root, 'src/a.ts', BODY_A);
  write(root, 'src/b.ts', BODY_B);
  write(root, 'test/fixtures/data.json', DATA);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'Insights');
  return root;
}

/** A fake admin repo holding the real script, a manifest and the copies. */
function ourRepo(): string {
  const root = tmp('admin');
  git(root, 'init', '-q', '-b', 'main');
  mkdirSync(path.join(root, 'scripts'), { recursive: true });
  cpSync(path.join(repoRoot, SCRIPT), path.join(root, SCRIPT));
  write(
    root,
    MANIFEST,
    ['# a throwaway manifest', 'line\tsrc/a.ts\tsrc/a.ts', 'changed\tsrc/b.ts\tsrc/b.ts', 'whole\ttest/fixtures/data.json\ttest/fixtures/data.json', ''].join(
      '\n',
    ),
  );
  write(root, 'src/a.ts', line('src/a.ts') + BODY_A);
  write(root, 'src/b.ts', line('src/b.ts', ', changed for the admin; keep the rest in step.') + BODY_B + "export const C = 'ours';\n");
  write(root, 'test/fixtures/data.json', DATA);
  return root;
}

function check(ours: string, theirs: string | '-'): { code: number; out: string } {
  const r = spawnSync('bash', [SCRIPT, theirs], { cwd: ours, encoding: 'utf8' });
  return { code: r.status ?? -1, out: `${r.stdout}${r.stderr}` };
}

describe('the Insights-copy check', () => {
  const theirs = theirRepo();

  it('says nothing and passes when every copy is in step', () => {
    const r = check(ourRepo(), theirs);
    expect(r.out).toBe('');
    expect(r.code).toBe(0);
  });

  it('fails when a copy the manifest names has been deleted — with or without Insights to compare against', () => {
    const ours = ourRepo();
    rmSync(path.join(ours, 'src/a.ts'));
    const r = check(ours, theirs);
    expect(r.out).toContain('MISSING src/a.ts');
    expect(r.code).toBe(1);
    // The manifest alone catches it: no Insights repo needed.
    const alone = check(ours, '-');
    expect(alone.out).toContain('MISSING src/a.ts');
    expect(alone.code).toBe(1);
  });

  it('fails when the provenance line is dropped and the body then edited', () => {
    const ours = ourRepo();
    write(ours, 'src/a.ts', "export const A = 'edited';\n");
    const r = check(ours, theirs);
    expect(r.out).toContain('NO PROVENANCE src/a.ts');
    expect(r.code).toBe(1);
  });

  it("fails when a copy's body no longer matches Insights'", () => {
    const ours = ourRepo();
    write(ours, 'src/a.ts', line('src/a.ts') + "export const A = 'edited';\n");
    const r = check(ours, theirs);
    expect(r.out).toContain('DIFFERS src/a.ts');
    expect(r.out).toContain("-export const A = 'Insights wrote this';");
    expect(r.code).toBe(1);
  });

  it('fails when a whole-file copy (a JSON fixture) differs', () => {
    const ours = ourRepo();
    write(ours, 'test/fixtures/data.json', '{"cases":[]}\n');
    const r = check(ours, theirs);
    expect(r.out).toContain('DIFFERS test/fixtures/data.json');
    expect(r.code).toBe(1);
  });

  it('fails when a copy names a source the manifest does not', () => {
    const ours = ourRepo();
    write(ours, 'src/a.ts', line('src/elsewhere.ts') + BODY_A);
    const r = check(ours, theirs);
    expect(r.out).toContain('WRONG SOURCE src/a.ts');
    expect(r.code).toBe(1);
  });

  it('fails when a file says it came from Insights and is in no manifest', () => {
    const ours = ourRepo();
    write(ours, 'src/new.ts', line('src/a.ts') + BODY_A);
    const r = check(ours, theirs);
    expect(r.out).toContain('UNREGISTERED src/new.ts');
    expect(r.code).toBe(1);
  });

  it('fails when Insights no longer has a file a copy claims', () => {
    const ours = ourRepo();
    write(ours, MANIFEST, 'line\tsrc/a.ts\tsrc/gone.ts\n');
    write(ours, 'src/a.ts', line('src/gone.ts') + BODY_A);
    const r = check(ours, theirs);
    expect(r.out).toContain('GONE THERE src/gone.ts');
    expect(r.code).toBe(1);
  });

  it('fails on an empty manifest, so emptying it is not a way out', () => {
    const ours = ourRepo();
    write(ours, MANIFEST, '# nothing here\n');
    rmSync(path.join(ours, 'src/a.ts'));
    rmSync(path.join(ours, 'src/b.ts'));
    const r = check(ours, theirs);
    expect(r.out).toContain('EMPTY MANIFEST');
    expect(r.code).toBe(1);
  });

  it('without the Insights repo it checks the manifest, says it did not compare, and passes', () => {
    const ours = ourRepo();
    write(ours, 'src/a.ts', line('src/a.ts') + "export const A = 'drifted';\n");
    const r = check(ours, '-');
    expect(r.out).toContain('NOT compared');
    expect(r.out).not.toContain('DIFFERS');
    expect(r.code).toBe(0);
  });
});
