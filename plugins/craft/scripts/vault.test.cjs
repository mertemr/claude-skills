"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, existsSync, renameSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { save, findVault, SECRET_RULES } = require("./vault.cjs");

const NOTE = "decisions/cache.md";

function run(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function tempDir(label) {
  return mkdtempSync(join(tmpdir(), `craft-${label}-`));
}

/** Subjects of the commits on a ref, newest first. */
function subjects(repo, ref = "HEAD") {
  const out = run(repo, "log", "--pretty=%s", ref);
  return out === "" ? [] : out.split("\n");
}

function identify(repo) {
  run(repo, "config", "user.name", "craft-test");
  run(repo, "config", "user.email", "craft-test@example.invalid");
}

function writeNote(repo, rel = NOTE, text = "- [decision] cache for ten minutes\n") {
  mkdirSync(join(repo, rel, ".."), { recursive: true });
  writeFileSync(join(repo, rel), text);
}

function addLine(repo, line, rel = NOTE) {
  appendFileSync(join(repo, rel), `${line}\n`);
}

function commitAll(repo, subject) {
  run(repo, "add", "--all");
  run(repo, "commit", "--quiet", "-m", subject);
}

/** A new, empty repository with a committer identity. */
function freshRepo(dir) {
  mkdirSync(dir, { recursive: true });
  run(dir, "init", "--quiet", "--initial-branch=main");
  identify(dir);
  return dir;
}

/**
 * A shared remote with one seeded note, and two clones of it:
 * `laptop` is the clone under test, `desktop` plays the other computer.
 */
function sharedVault() {
  const base = tempDir("shared");
  const hub = join(base, "hub.git");
  mkdirSync(hub);
  run(hub, "init", "--quiet", "--bare", "--initial-branch=main");

  const desktop = join(base, "desktop");
  run(base, "clone", "--quiet", hub, desktop);
  identify(desktop);
  writeNote(desktop);
  commitAll(desktop, "seed vault");
  run(desktop, "push", "--quiet", "origin", "HEAD:main");

  const laptop = join(base, "laptop");
  run(base, "clone", "--quiet", hub, laptop);
  identify(laptop);
  return { hub, desktop, laptop };
}

function desktopPushes(vault) {
  writeNote(vault.desktop, "decisions/queue.md", "- [decision] use one queue per tenant\n");
  commitAll(vault.desktop, "desktop edit");
  run(vault.desktop, "push", "--quiet", "origin", "HEAD:main");
}

/** Build credential-shaped strings from pieces so the source itself holds no full match. */
const glue = (...pieces) => pieces.join("");

describe("save with a remote", () => {
  it("pushes the note past a dirty unrelated file after the remote moved ahead", () => {
    const vault = sharedVault();
    desktopPushes(vault);
    addLine(vault.laptop, "- [trap] stale entries after deploy");
    writeFileSync(join(vault.laptop, "draft.txt"), "not a note\n");

    const result = save(vault.laptop, "memory: cache trap", [NOTE]);

    assert.equal(result.ok, true, result.message);
    const pushed = subjects(vault.hub, "main");
    assert.ok(pushed.includes("memory: cache trap"));
    assert.ok(pushed.includes("desktop edit"));
    assert.equal(existsSync(join(vault.laptop, "draft.txt")), true);
    assert.throws(() => run(vault.hub, "cat-file", "-e", "main:draft.txt"));
  });

  it("sends a commit left behind by an earlier failed push", () => {
    const vault = sharedVault();
    addLine(vault.laptop, "- [fact] ttl is set per route");
    commitAll(vault.laptop, "memory: left behind");
    addLine(vault.laptop, "- [fact] ttl defaults to ten minutes");

    const result = save(vault.laptop, "memory: ttl default", [NOTE]);

    assert.equal(result.ok, true, result.message);
    assert.ok(subjects(vault.hub, "main").includes("memory: left behind"));
  });

  it("rebases on the remote branch when the clone lost its upstream", () => {
    const vault = sharedVault();
    run(vault.laptop, "branch", "--unset-upstream");
    desktopPushes(vault);
    addLine(vault.laptop, "- [trap] warm the cache before switching traffic");

    const result = save(vault.laptop, "memory: warm cache", [NOTE]);

    assert.equal(result.ok, true, result.message);
    const pushed = subjects(vault.hub, "main");
    assert.ok(pushed.includes("memory: warm cache"));
    assert.ok(pushed.includes("desktop edit"));
    assert.equal(run(vault.laptop, "rev-parse", "--abbrev-ref", "@{upstream}"), "origin/main");
  });

  it("says there is nothing to push when the named note is unchanged", () => {
    const vault = sharedVault();
    writeFileSync(join(vault.laptop, "unrelated.md"), "staged elsewhere\n");
    run(vault.laptop, "add", "unrelated.md");

    const result = save(vault.laptop, "memory: cache", [NOTE]);

    assert.equal(result.ok, true, result.message);
    assert.equal(result.message, "nothing to push");
  });
});

describe("save refusals", () => {
  it("refuses a line that holds a credential and leaves nothing staged", () => {
    const vault = sharedVault();
    addLine(vault.laptop, `- [fact] ${glue("api", "_key")} = ${glue("sk-", "Zx9Yw8Vu7Ts6Rq5Po4Nm3Lk2")}`);

    const result = save(vault.laptop, "memory: cache", [NOTE]);

    assert.equal(result.ok, false);
    assert.match(result.message, /looks like a secret/);
    assert.equal(run(vault.laptop, "diff", "--cached", "--name-only"), "");
    assert.deepEqual(subjects(vault.hub, "main"), ["seed vault"]);
  });

  it("refuses a path that leaves the vault before staging anything", () => {
    const vault = sharedVault();
    const result = save(vault.laptop, "memory: cache", ["../escape.md"]);
    assert.equal(result.ok, false);
    assert.equal(result.message, "../escape.md is outside the vault");
  });
});

describe("save without a working remote", () => {
  it("commits locally and reports a local-only vault", () => {
    const repo = freshRepo(tempDir("solo"));
    writeNote(repo);

    const first = save(repo, "memory: cache", [NOTE]);

    assert.equal(first.ok, true, first.message);
    assert.match(first.message, /local-only/);
    assert.deepEqual(subjects(repo), ["memory: cache"]);
    assert.equal(save(repo, "memory: cache", [NOTE]).message, "nothing to save");
  });

  it("sets the upstream on the first push to a newly added remote", () => {
    const base = tempDir("first-push");
    const hub = join(base, "hub.git");
    mkdirSync(hub);
    run(hub, "init", "--quiet", "--bare", "--initial-branch=main");
    const repo = freshRepo(join(base, "vault"));
    run(repo, "remote", "add", "origin", hub);
    writeNote(repo);

    const first = save(repo, "memory: cache", [NOTE]);

    assert.equal(first.ok, true, first.message);
    assert.match(first.message, /upstream set to origin\/main/);
    assert.deepEqual(subjects(hub, "main"), ["memory: cache"]);
    assert.equal(run(repo, "rev-parse", "--abbrev-ref", "@{upstream}"), "origin/main");

    addLine(repo, "- [fact] second line");
    assert.equal(save(repo, "memory: second", [NOTE]).message, "pushed: memory: second");
  });

  it("keeps the commit and explains when the remote cannot be reached", () => {
    const base = tempDir("offline");
    const repo = freshRepo(join(base, "vault"));
    run(repo, "remote", "add", "origin", join(base, "gone.git"));
    writeNote(repo);

    const result = save(repo, "memory: cache", [NOTE]);

    assert.equal(result.ok, false);
    assert.match(result.message, /committed locally but not pushed: cannot reach origin/);
    assert.deepEqual(subjects(repo), ["memory: cache"]);
  });
});

describe("findVault", () => {
  it("uses CRAFT_VAULT first, then ~/ai-memory, else null", () => {
    const vault = sharedVault();
    assert.equal(findVault({ CRAFT_VAULT: vault.laptop }, "/does/not/exist"), vault.laptop);

    const home = tempDir("home");
    renameSync(vault.laptop, join(home, "ai-memory"));
    assert.equal(findVault({}, home), join(home, "ai-memory"));
    assert.equal(findVault({}, "/does/not/exist"), null);
  });
});

describe("SECRET_RULES", () => {
  const flagged = (line) => SECRET_RULES.some((rule) => rule.re.test(line));

  it("flags values shaped like real credentials", () => {
    const shaped = [
      glue("SERVICE_", "PASSWORD", "=Hunter2", "Hunter2!"),
      glue("AWS_SECRET_", "ACCESS_KEY", "=Zq8vLm3NpR7tXw2YbK5dHs9FgJ4cAe6UiO1oPqRs"),
      `"apiKey": "${glue("q9w8", "e7r6", "t5y4", "u3i2")}"`,
      glue("mysql", "://svc:", "Plum4Tree9", "@10.0.0.5:3306/app"),
      glue("Authorization: Bea", "rer ", "Qw3rTy7uIo", "P0aSdF9gHj"),
      glue("AK", "IA", "Z".repeat(16)),
      glue("gh", "p_", "Zx9Yw8Vu7Ts6Rq5Po4Nm3Lk2Jh1Gf0EdCbA9z8Y"),
      glue("github", "_pat_", "22ZYXWVUT9876543210_zyxwvutsrqponmlkjihgfe"),
      glue("xo", "xb-", "9876543210", "-zyxwvutsrq"),
      glue("sk", "-proj-", "Zx9Yw8Vu7Ts6Rq5Po4Nm3Lk2"),
      glue("AI", "za", "Sy", "B".repeat(33)),
      glue("eyJ", "hbGciOiJSUzI1NiJ9", ".", "eyJ1c2VyIjoiY3JhZnQifQ", ".", "Xk3pQ9vT2mR7wL5nB8cJ1h"),
      glue("-----BEGIN OPENSSH ", "PRIVATE KEY-----"),
    ];
    for (const line of shaped) assert.ok(flagged(line), line);
  });

  it("leaves prose that only names the concept alone", () => {
    const prose = [
      "- [fact] Token: the gateway mints it per request and never logs it #api",
      "- [trap] password: the reset form trims trailing spaces before hashing #accounts",
    ];
    for (const line of prose) assert.ok(!flagged(line), line);
  });
});
