#!/usr/bin/env node
// Saves notes into the personal memory vault: one git repository of Markdown notes that every
// project and machine of the same person reads and writes.
//
//   node vault.cjs path
//   node vault.cjs push "<message>" <file>...
//
// The vault is $CRAFT_VAULT, or else ~/ai-memory; either must be a git repository.
// A save stages only the files it names, refuses added lines that look like credentials, commits,
// then publishes when the vault has a remote. A vault without a remote is complete as it is.

"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

// Rules are a backstop. Skills read a note back before saving it, which catches the rest.
const SECRET_RULES = [
  { name: "aws-key-id", re: /AKIA[0-9A-Z]{16}/ },
  { name: "forge-token", re: /gh[pousr]_\w{30,}/ },
  { name: "forge-fine-grained-token", re: /github_pat_\w{30,}/ },
  { name: "slack-token", re: /xox[abprs]-[\w-]{10,}/ },
  { name: "llm-api-key", re: /sk-(?:proj-|live-|ant-)?[A-Za-z0-9]{20,}/ },
  { name: "google-api-key", re: /AIza[\w-]{35}/ },
  { name: "jwt", re: /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/ },
  { name: "pem-block", re: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/ },
  { name: "bearer", re: /Bearer\s+[\w.~+/-]{16,}/ },
  { name: "url-userinfo", re: /:\/\/[^\s/:@]+:[^\s@]+@/ },
  {
    name: "keyed-value",
    // a credential-like key, then a value that holds a digit: prose such as "password: no digits here" passes
    re: /(?:^|[^a-z])(?:pass(?:word|wd)?|secret|token|api[_-]?key)\w*["']?\s*[:=]\s*["']?(?=[^\s"'`]*\d)[^\s"'`]{8,}/i,
  },
];

const GIT_TIMEOUT_MS = 60_000;

const ok = (message) => ({ ok: true, message });
const refused = (message) => ({ ok: false, message });

function attempt(fn) {
  try {
    return { ok: true, value: fn() };
  } catch (err) {
    return { ok: false, error: String(err.stderr || err.message).trim() };
  }
}

function gitIn(vault, args) {
  return execFileSync("git", ["-C", vault, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: GIT_TIMEOUT_MS,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  }).trim();
}

/** git output, or null when git exits non-zero (used for queries that may legitimately fail). */
const gitOrNull = (vault, args) => attempt(() => gitIn(vault, args)).value ?? null;

function findVault(env = process.env, home = os.homedir()) {
  const options = [env.CRAFT_VAULT, path.join(home, "ai-memory")];
  return options.find((dir) => dir && fs.existsSync(path.join(dir, ".git"))) ?? null;
}

function isInsideVault(vault, file) {
  return path.resolve(vault, file).startsWith(path.resolve(vault) + path.sep);
}

/**
 * Where a save is published. The branch's upstream when it has one. Otherwise, a vault that was
 * never pushed (git init, then git remote add) publishes to origin, or to its only remote, on the
 * current branch. Null means no remote at all.
 * @returns {{remote: string, branch: string, tracked: boolean} | null}
 */
function destinationOf(vault) {
  const upstream = gitOrNull(vault, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  if (upstream && upstream.includes("/")) {
    const cut = upstream.indexOf("/");
    return { remote: upstream.slice(0, cut), branch: upstream.slice(cut + 1), tracked: true };
  }
  const names = (gitOrNull(vault, ["remote"]) ?? "").split("\n").filter(Boolean);
  const remote = names.includes("origin") ? "origin" : names.length === 1 ? names[0] : null;
  if (!remote) return null;
  return { remote, branch: gitIn(vault, ["symbolic-ref", "--short", "HEAD"]), tracked: false };
}

const hasHead = (vault) => gitOrNull(vault, ["rev-parse", "--verify", "-q", "HEAD"]) !== null;

function commitsAhead(vault) {
  return Number(gitOrNull(vault, ["rev-list", "--count", "@{u}..HEAD"]) ?? 0);
}

/** The first added line in the staged diff that a rule matches, or null. */
function credentialLineIn(vault, files) {
  const diff = gitIn(vault, ["diff", "--cached", "-U0", "--", ...files]);
  for (const line of diff.split("\n")) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    if (SECRET_RULES.some((rule) => rule.re.test(line))) return line;
  }
  return null;
}

/**
 * Brings the remote's history under the new commit, then pushes. A first push onto a remote branch
 * that already exists rebases first. Failures keep the commit local and say why.
 */
function publish(vault, { remote, branch, tracked }, message) {
  let remoteHasBranch = tracked;
  if (!tracked) {
    const probe = attempt(() => gitIn(vault, ["ls-remote", "--heads", remote, branch]));
    if (!probe.ok) return refused(`committed locally but not pushed: cannot reach ${remote}.\n${probe.error}`);
    remoteHasBranch = probe.value !== "";
  }
  if (remoteHasBranch) {
    const rebase = attempt(() => gitIn(vault, ["pull", "-q", "--rebase", "--autostash", remote, branch]));
    if (!rebase.ok) {
      gitOrNull(vault, ["rebase", "--abort"]);
      return refused(
        `committed locally but not pushed: rebase onto ${remote}/${branch} failed (another machine edited the same note). Resolve it in ${vault}.\n${rebase.error}`,
      );
    }
  }
  gitIn(vault, ["push", "-q", ...(tracked ? [] : ["-u"]), remote, `HEAD:${branch}`]);
  return ok(tracked ? `pushed: ${message}` : `pushed: ${message} (upstream set to ${remote}/${branch})`);
}

/** @returns {{ok: boolean, message: string}} */
function save(vault, message, files) {
  if (files.length === 0) return refused("no files given");
  const stray = files.find((f) => !isInsideVault(vault, f));
  if (stray) return refused(`${stray} is outside the vault`);

  gitIn(vault, ["add", "--", ...files]);
  const credential = credentialLineIn(vault, files);
  if (credential) {
    gitOrNull(vault, ["reset", "-q", "--", ...files]);
    return refused(`not saved: a line looks like a secret — redact it and run again:\n${credential.slice(0, 120)}`);
  }

  const committed = gitIn(vault, ["diff", "--cached", "--name-only", "--", ...files]) !== "";
  if (committed) gitIn(vault, ["commit", "-q", "-m", message, "--", ...files]);

  const dest = destinationOf(vault);
  if (!dest) return ok(committed ? `committed (local-only vault, no remote): ${message}` : "nothing to save");
  if (!hasHead(vault)) return ok("nothing to save");
  if (dest.tracked && !committed && commitsAhead(vault) === 0) return ok("nothing to push");
  return publish(vault, dest, message);
}

module.exports = { findVault, save, destinationOf, SECRET_RULES };

function main(argv) {
  const [command, message, ...files] = argv;
  const vault = findVault();
  if (!vault) {
    console.error(
      "No memory vault found ($CRAFT_VAULT, ~/ai-memory). Create one with `git init ~/ai-memory` (add a remote to sync it across machines).",
    );
    return 2;
  }
  if (command === "path") {
    console.log(vault);
    return 0;
  }
  if (command === "push") {
    let result;
    try {
      result = save(vault, message, files);
    } catch (err) {
      result = refused(String(err.stderr || err.message).trim());
    }
    (result.ok ? console.log : console.error)(result.message);
    return result.ok ? 0 : 1;
  }
  console.error('usage: vault.cjs path | push "<message>" <file>...');
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
