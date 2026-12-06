#!/usr/bin/env python3
"""Checks for images and the files that build them. Standard: infra:docker.

    check-image.py lint                          Dockerfiles, compose and bake files in this directory
    check-image.py inspect IMAGE                 a built image: user, health check, history, writable code
    check-image.py run IMAGE [--cmd CMD] [--health PATH --port N] [--env-file F]

Exits 1 when a check fails. A check whose tool is missing is reported as skipped, never as passed.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

HADOLINT_IMAGE = "hadolint/hadolint:v2.14.0"
SKIP_DIRS = {".git", "node_modules", ".venv", "target", "dist"}

# Strings that look like credentials, for image history and environment. A backstop, not a scanner.
CREDENTIAL = re.compile(
    r"AKIA[0-9A-Z]{16}"
    r"|gh[pousr]_[A-Za-z0-9]{30,}"
    r"|github_pat_[A-Za-z0-9_]{30,}"
    r"|x-access-token:(?!\$)[^@\s]{8,}@"
    r"|-----BEGIN [A-Z ]*PRIVATE KEY-----"
)
SECRET_NAME = re.compile(r"(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY)", re.IGNORECASE)


class Report:
    def __init__(self) -> None:
        self.failed = 0

    def ok(self, what: str) -> None:
        print(f"  ok    {what}")

    def fail(self, what: str, detail: str = "") -> None:
        self.failed += 1
        print(f"  FAIL  {what}" + (f"\n        {detail}" if detail else ""))

    def skip(self, what: str, why: str) -> None:
        print(f"  skip  {what} ({why})")

    def check(self, what: str, passed: bool, detail: str = "") -> None:
        self.ok(what) if passed else self.fail(what, detail)


def sh(*cmd: str, stdin: bytes | None = None, timeout: int = 600) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, input=stdin, capture_output=True, timeout=timeout)


def tail(proc: subprocess.CompletedProcess, lines: int = 15) -> str:
    out = (proc.stdout + proc.stderr).decode(errors="replace").strip().splitlines()
    return "\n        ".join(out[-lines:])


def docker_available() -> bool:
    return shutil.which("docker") is not None and sh("docker", "info").returncode == 0


def dockerfiles(root: Path) -> list[Path]:
    found = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in filenames:
            if name == "Dockerfile" or name.startswith("Dockerfile.") or name.endswith(".Dockerfile"):
                found.append(Path(dirpath) / name)
    return sorted(found)


def lint(report: Report) -> None:
    root = Path.cwd()
    files = dockerfiles(root)
    have_docker = docker_available()
    if not files:
        report.skip("Dockerfiles", "none found")
    for path in files:
        rel = path.relative_to(root)
        text = path.read_bytes()
        if shutil.which("hadolint"):
            proc = sh("hadolint", str(path))
        elif have_docker:
            mount = ["-v", f"{root / '.hadolint.yaml'}:/.config/hadolint.yaml:ro"] if (root / ".hadolint.yaml").exists() else []
            proc = sh("docker", "run", "--rm", "-i", *mount, HADOLINT_IMAGE, "hadolint", "-", stdin=text)
        else:
            report.skip(f"hadolint {rel}", "no hadolint and no docker")
            proc = None
        if proc is not None:
            report.check(f"hadolint {rel}", proc.returncode == 0, tail(proc))
        global_git = [n for n, line in enumerate(text.decode(errors="replace").splitlines(), 1) if "git config --global" in line]
        report.check(f"no global git config in {rel}", not global_git, f"lines {global_git}: use GIT_CONFIG_* env in the RUN instead")
        if have_docker:
            proc = sh("docker", "buildx", "build", "--check", "-f", str(path), str(root))
            report.check(f"build checks {rel}", proc.returncode == 0, tail(proc))
        else:
            report.skip(f"build checks {rel}", "docker is not running")

    for name in ("compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml"):
        if not (root / name).exists():
            continue
        if not have_docker:
            report.skip(f"compose config {name}", "docker is not running")
            continue
        env = [p for p in (".env", ".env.example", "env.example") if (root / p).exists()]
        args = ["--env-file", env[0]] if env else []
        proc = sh("docker", "compose", *args, "-f", name, "config", "-q")
        report.check(f"compose config {name}" + (f" with {env[0]}" if env else ""), proc.returncode == 0, tail(proc))

    if (root / "docker-bake.hcl").exists():
        if have_docker:
            proc = sh("docker", "buildx", "bake", "-f", "docker-bake.hcl", "--print")
            report.check("bake --print", proc.returncode == 0, tail(proc))
        else:
            report.skip("bake --print", "docker is not running")


def image_config(image: str) -> dict:
    proc = sh("docker", "image", "inspect", image)
    if proc.returncode != 0:
        sys.exit(f"image {image} not found; build it first")
    return json.loads(proc.stdout)[0]["Config"]


def has_shell(image: str) -> bool:
    return sh("docker", "run", "--rm", "--entrypoint", "sh", image, "-c", "true", timeout=60).returncode == 0


def inspect(report: Report, image: str) -> None:
    config = image_config(image)
    user = (config.get("User") or "").strip()
    report.check(f"runs as a non-root user ({user or 'unset'})", user not in ("", "root", "0") and not user.startswith(("0:", "root:")))
    report.check("no HEALTHCHECK in the image (the runtime owns health)", not (config.get("Healthcheck") or {}).get("Test"))

    leaked_env = [e.split("=", 1)[0] for e in config.get("Env") or [] if "=" in e and SECRET_NAME.search(e.split("=", 1)[0]) and e.split("=", 1)[1]]
    report.check("no secret-named variable with a value in ENV", not leaked_env, ", ".join(leaked_env))
    history = sh("docker", "history", "--no-trunc", "--format", "{{.CreatedBy}}", image).stdout.decode(errors="replace")
    hits = sorted({m.group(0)[:12] + "…" for m in CREDENTIAL.finditer(history)})
    report.check("no credential-like string in the layer history", not hits, ", ".join(hits))

    workdir = config.get("WorkingDir") or ""
    if not workdir:
        report.skip("code is read-only to the app", "no WORKDIR")
    elif not has_shell(image):
        report.skip("code is read-only to the app", "no shell in the image")
    else:
        writable = sh("docker", "run", "--rm", "--entrypoint", "sh", image, "-c", f'test -w "{workdir}"', timeout=60).returncode == 0
        report.check(f"{workdir} is not writable by the app user", not writable)


def run(report: Report, image: str, cmd: str | None, health: str | None, port: int, env_file: str | None, timeout: int) -> None:
    env = ["--env-file", env_file] if env_file else []
    if cmd:
        shell = has_shell(image)
        argv = ["--entrypoint", "sh", image, "-c", cmd] if shell else [image, *cmd.split()]
        proc = sh("docker", "run", "--rm", *env, *argv, timeout=300)
        report.check(f"command: {cmd}", proc.returncode == 0, tail(proc))
    if not health:
        return
    name = f"check-image-{os.getpid()}"
    started = sh("docker", "run", "-d", "--name", name, "-p", f"127.0.0.1::{port}", *env, image)
    if started.returncode != 0:
        report.fail("container starts", tail(started))
        return
    try:
        mapped = sh("docker", "port", name, f"{port}/tcp").stdout.decode().split()[0].rsplit(":", 1)[1]
        url = f"http://127.0.0.1:{mapped}{health}"
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            running = sh("docker", "inspect", "-f", "{{.State.Running}}", name).stdout.decode().strip()
            if running != "true":
                break
            try:
                with urllib.request.urlopen(url, timeout=2) as resp:  # noqa: S310 - local container
                    if 200 <= resp.status < 300:
                        report.ok(f"GET {health} answered {resp.status}")
                        return
            except OSError:
                pass
            time.sleep(1)
        report.fail(f"GET {health} answered 2xx within {timeout}s", tail(sh("docker", "logs", "--tail", "30", name)))
    finally:
        sh("docker", "rm", "-f", name)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("lint")
    p_inspect = sub.add_parser("inspect")
    p_inspect.add_argument("image")
    p_run = sub.add_parser("run")
    p_run.add_argument("image")
    p_run.add_argument("--cmd", help="run inside the image, e.g. \"python -c 'import app'\"")
    p_run.add_argument("--health", help="path to poll, e.g. /health")
    p_run.add_argument("--port", type=int, default=8000)
    p_run.add_argument("--env-file")
    p_run.add_argument("--timeout", type=int, default=60)
    args = parser.parse_args()

    report = Report()
    if args.command == "lint":
        lint(report)
    else:
        if not docker_available():
            print("docker is not running: nothing to inspect or run", file=sys.stderr)
            return 2
        if args.command == "inspect":
            inspect(report, args.image)
        else:
            run(report, args.image, args.cmd, args.health, args.port, args.env_file, args.timeout)
    print(f"\n{report.failed} failed" if report.failed else "\nall checks passed")
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
