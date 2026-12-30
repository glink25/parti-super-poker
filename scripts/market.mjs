import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { gh, origin, room, tag, until } from './github.mjs'
import { verify } from './room.mjs'

const registry = 'glink25/Parti'
const endpoint = 'repos/' + registry + '/issues'

export async function register(repo) {
  verify(tag)
  const branch = 'parti-package'
  const remote = gh('api', 'repos/' + repo + '/contents/parti.room.json?ref=' + branch, '--jq', '.content')
  assert.deepEqual(JSON.parse(Buffer.from(remote, 'base64')), room, '市场分支与本地 manifest 不一致')
  const release = JSON.parse(gh('release', 'view', tag, '-R', repo, '--json', 'assets,isDraft,url'))
  assert(!release.isDraft && ['parti.room.zip', 'parti.room.json'].every(name =>
    release.assets.some(asset => asset.name === name)), '请先完成 Release')
  console.log(release.url)
  const title = '[parti-room] ' + repo + '@' + branch
  const user = gh('api', 'user', '--jq', '.login')
  const rows = gh('api', '--paginate', endpoint + '?state=all&per_page=100',
    '--jq', '.[] | select(.pull_request == null) | [.number,.title,.state,.user.login] | @base64')
  const matches = rows.split('\n').filter(Boolean)
    .map(row => JSON.parse(Buffer.from(row, 'base64')))
    .filter(([, name]) => name.trim().split('@')[0].toLowerCase() === title.split('@')[0].toLowerCase())
  assert(matches.length <= 1, '发现多个登记，请人工确认')
  const start = '<!-- room-template:start -->'
  const end = '<!-- room-template:end -->'
  const summary = [start, '### ' + room.name, 'https://github.com/' + repo,
    room.description, '玩家人数 ' + (room.room?.minPlayers ?? 1) + '–' + (room.room?.maxPlayers ?? '不限'),
    release.url, end].join('\n\n')
  let number
  if (matches.length) {
    const [id, name, state, author] = matches[0]
    assert(state === 'open' && author === user && name === title, '原登记已关闭、作者不同或 ref 不匹配，停止更新 #' + id)
    number = id
    const old = JSON.parse(gh('api', endpoint + '/' + id)).body ?? ''
    const left = old.indexOf(start)
    const right = old.indexOf(end)
    assert(left >= 0 && right > left, '已有手动登记，请保留原文并手动更新 #' + id)
    const body = old.slice(0, left) + summary + old.slice(right + end.length)
    if (body !== old) gh('api', '-X', 'PATCH', endpoint + '/' + id, '-f', 'body=' + body)
  } else {
    number = gh('api', endpoint, '-f', 'title=' + title, '-f', 'body=' + summary, '--jq', '.number')
  }
  console.log('https://github.com/' + registry + '/issues/' + number)
  await until(() => {
    const issue = JSON.parse(gh('api', endpoint + '/' + number))
    assert.equal(issue.state, 'open')
    const block = issue.body.split('<!-- parti-room:manifest -->')[1] ?? ''
    return issue.labels.some(label => label.name === 'parti-room') &&
      new RegExp('"version"\\s*:\\s*"' + room.version.replaceAll('.', '\\.') + '"').test(block)
  }, '未确认本版本上架，请查看 Issue 的审核评论')
  console.log('已确认市场登记 #/editor/market/' + number)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await register(origin())
