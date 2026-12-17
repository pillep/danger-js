import { execFileSync } from "child_process"

const fieldMap = {
  hash: "%H",
  treeHash: "%T",
  abbrevParentHashes: "%P",
  authorName: "%an",
  authorEmail: "%ae",
  authorDate: "%ai",
  committerName: "%cn",
  committerEmail: "%ce",
  committerDate: "%cd",
  subject: "%s",
  message: "%B",
}

type GitLogField = keyof typeof fieldMap

export type GitLogOptions<F extends GitLogField> = {
  number: number
  branch: string
  fields: readonly [F, ...F[]]
}

const createCommandArguments = (options: GitLogOptions<GitLogField>) => {
  // Use NUL to separate fields and terminate each commit record.
  const format = options.fields.map((field) => fieldMap[field]).join("%x00")
  const command = ["log", "-l0", `-n ${options.number}`, "-z", `--pretty=tformat:${format}`]

  if (options.branch) {
    command.push(options.branch)
  }

  return command
}

export const logGitCommits = <F extends GitLogField>(options: GitLogOptions<F>) => {
  const commandArguments = createCommandArguments(options)
  const stdout = execFileSync("git", commandArguments).toString()
  const values = stdout.split("\0").slice(0, -1)
  const commits: Record<F, string>[] = []
  for (let offset = 0; offset < values.length; offset += options.fields.length) {
    const commit = {} as Record<F, string>
    options.fields.forEach((field, index) => {
      commit[field] = values[offset + index]
    })
    commits.push(commit)
  }

  return commits
}
