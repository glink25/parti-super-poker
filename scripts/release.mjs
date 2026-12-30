import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { gh, git, origin, tag, until } from './github.mjs'
import { verify } from './room.mjs'
import { register } from './market.mjs'

execFileSync('npm', ['run', 'package'], { stdio: 'inherit' })
verify(tag)
const repo = origin()
const branch = git('branch', '--show-current')
assert(branch && branch !== 'parti-package', '请从源码分支发布')
assert(!git('status', '--porcelain'), '请先自行提交并推送源码')
const sha = git('rev-parse', 'HEAD')
const remote = git('remote', 'get-url', '--push', 'origin')
assert.equal(git('ls-remote', remote, 'refs/heads/' + branch).split(/\s/)[0], sha, '请先推送当前分支')
assert(!git('ls-remote', remote, 'refs/tags/' + tag), 'Tag 已存在，请检查 Actions，成功后执行 npm run market')
git('ls-files', '--error-unmatch', '.github/workflows/release.yml')
console.log('发布', repo, tag, sha)
git('push', 'origin', sha + ':refs/tags/' + tag)
const job = await until(() => {
  const runs = JSON.parse(gh('run', 'list', '-R', repo, '--workflow', 'release.yml',
    '--commit', sha, '--event', 'push', '--json', 'headBranch,databaseId,url'))
  return runs.find(run => run.headBranch === tag)
}, '未找到发布任务，请检查 Actions 是否已启用')
console.log(job.url)
await until(() => {
  const run = JSON.parse(gh('run', 'view', String(job.databaseId), '-R', repo, '--json', 'status,conclusion'))
  if (run.status !== 'completed') return false
  assert.equal(run.conclusion, 'success', job.url)
  return true
}, '发布仍未完成，成功后执行 npm run market', 150)
await register(repo)
