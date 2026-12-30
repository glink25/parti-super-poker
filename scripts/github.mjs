import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

export const run = (cmd, ...args) => execFileSync(cmd, args, {
  encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
}).trim()
export const gh = (...args) => run('gh', ...args)
export const git = (...args) => run('git', ...args)
export const room = JSON.parse(readFileSync('parti.room.json'))
export const tag = 'v' + room.version

export function origin() {
  const url = git('remote', 'get-url', '--push', 'origin')
  const match = url.match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i)
  assert(match, 'origin 必须指向 GitHub 仓库')
  const repo = match[1]
  const info = JSON.parse(gh('repo', 'view', repo, '--json', 'visibility,nameWithOwner'))
  assert.equal(info.visibility, 'PUBLIC', '市场要求公开仓库')
  assert.equal(info.nameWithOwner.toLowerCase(), repo.toLowerCase())
  return info.nameWithOwner
}

export async function until(read, message, attempts = 30) {
  for (let i = 0; i < attempts; i++) {
    const value = await read()
    if (value) return value
    await wait(4000)
  }
  throw Error(message)
}
