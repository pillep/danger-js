import { execFileSync } from "child_process"
import { mkdtempSync, rmSync } from "fs"
import { devNull, tmpdir } from "os"
import { join } from "path"

import { localGetCommits } from "../localGetCommits"
import { logGitCommits } from "../localLogGitCommits"

const COMMAND_OUTPUT = ""

jest.mock("child_process", () => ({
  __esModule: true,
  execFileSync: jest.fn(() => COMMAND_OUTPUT),
}))

it("get git commits from the 'git log' command", () => {
  const options = {
    number: 10,
    branch: "test_branch",
    fields: ["hash", "subject"] as const,
  }

  const result = logGitCommits(options)

  expect(execFileSync).toHaveBeenCalledWith("git", [
    "log",
    "-l0",
    `-n ${options.number}`,
    "-z",
    "--pretty=tformat:%H%x00%s",
    options.branch,
  ])

  expect(result).toEqual([])
})

it("preserves multiline messages from multiple local commits", () => {
  const repo = mkdtempSync(join(tmpdir(), "danger-commits-"))
  const realExecFileSync = jest.requireActual<typeof import("child_process")>("child_process").execFileSync
  // Ignore the developer's global and system git config (hooks, templates, signing).
  const env = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: "1" }
  const git = (...args: string[]) => realExecFileSync("git", args, { cwd: repo, encoding: "utf8", env }).trim()

  try {
    git("init", "--quiet")
    git("config", "user.name", "Danger Test")
    git("config", "user.email", "danger-test@example.com")
    git("commit", "--allow-empty", "-m", "Base")
    const base = git("rev-parse", "HEAD")

    git("commit", "--allow-empty", "-m", "Earlier commit")
    const earlierSHA = git("rev-parse", "HEAD")
    const subject = "feat!: update the API"
    const body = "Keep tabs\tand literal @begin@ and @end@ markers.\n\nBREAKING CHANGE: update API callers."
    git("commit", "--allow-empty", "-m", subject, "-m", body)
    const latestSHA = git("rev-parse", "HEAD")

    jest.mocked(execFileSync).mockImplementationOnce((file, args) => realExecFileSync(file, args, { cwd: repo }))
    expect(localGetCommits(base, "HEAD").map(({ sha, message }) => ({ sha, message }))).toEqual([
      { sha: latestSHA, message: subject + "\n\n" + body },
      { sha: earlierSHA, message: "Earlier commit" },
    ])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
