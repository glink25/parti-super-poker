import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { parse } from 'acorn'
import { simple } from 'acorn-walk'
import { zipSync, unzipSync } from 'fflate'

function files(dir = '') {
  const result = Object.create(null)
  for (const item of readdirSync('dist/' + dir, { withFileTypes: true })) {
    const key = dir + item.name
    assert(!item.isSymbolicLink(), '不支持符号链接 ' + key)
    if (item.isDirectory()) Object.assign(result, files(key + '/'))
    else if (!['.gitkeep', '.DS_Store'].includes(item.name)) result[key] = readFileSync('dist/' + key)
  }
  return result
}

const nonempty = value => typeof value === 'string' && value.trim().length > 0

export function verify(tag) {
  const pack = files()
  const room = JSON.parse(pack['parti.room.json'])
  assert.deepEqual(room, JSON.parse(readFileSync('parti.room.json')), '请重新构建 manifest')
  for (const key of ['id', 'name', 'version', 'partiVersion']) assert(nonempty(room[key]), key)
  assert.equal(room.protocolVersion, 1)
  assert(['blob', 'filesystem'].includes(room.packageMode), 'packageMode')
  for (const values of [room.tags, room.permissions?.sensors]) {
    if (values !== undefined) assert(Array.isArray(values) && values.every(nonempty) &&
      values.length === new Set(values).size, '检查 tags 或 sensors')
  }
  for (const sensor of room.permissions?.sensors ?? []) {
    assert(['accelerometer', 'gyroscope', 'magnetometer'].includes(sensor), '未知传感器 ' + sensor)
  }
  const { minPlayers: min = 1, maxPlayers: max = Infinity } = room.room ?? {}
  assert(Number.isInteger(min) && min > 0 && (max === Infinity || Number.isInteger(max)) && max >= min, '玩家人数')
  function entry(path) {
    assert(nonempty(path) && !path.includes('\\') && pack[posix.normalize(path)]?.length, '缺失或空文件 ' + path)
    return pack[posix.normalize(path)].toString()
  }
  entry(room.entry.ui)
  const code = entry(room.entry.worker)
  for (const key of ['client', 'style']) if (key in room.entry) entry(room.entry[key])
  if (room.cover && !/^https?:\/\//i.test(room.cover)) entry(room.cover)
  const ast = parse(code, { sourceType: 'module', ecmaVersion: 'latest' })
  const imports = ast.body.filter(node => node.type === 'ImportDeclaration')
  assert(imports.length === 1 && /^import\s*\{\s*defineRoom\s*\}\s*from\s*['"]@parti\/worker-sdk['"];?$/.test(
    code.slice(imports[0].start, imports[0].end)), 'Worker 只允许标准 defineRoom 导入')
  assert(ast.body.some(node => node.type === 'ExportDefaultDeclaration'), '缺少 export default')
  simple(ast, {
    ImportExpression() { assert.fail('Worker 禁止动态导入') },
    ExportNamedDeclaration(node) { assert(!node.source, 'Worker 禁止外部重导出') },
    ExportAllDeclaration() { assert.fail('Worker 禁止外部重导出') },
    CallExpression(node) {
      assert(node.callee.name !== 'require', 'Worker 禁止 require')
      if (node.callee.name !== 'defineRoom' || node.arguments[0]?.type !== 'ObjectExpression') return
      const props = node.arguments[0].properties
      const init = props.find(p => p.key?.name === 'initialState' || p.key?.value === 'initialState')
      if (!props.some(p => p.type === 'SpreadElement')) assert(init, '缺少 initialState')
      assert(!['Literal', 'ObjectExpression', 'ArrayExpression'].includes(init?.value.type), 'initialState 必须是函数')
    },
  })
  if (tag) {
    assert.match(tag, /^v\d+\.\d+\.\d+$/)
    assert.equal(tag, 'v' + room.version)
    assert(room.id !== 'dev-room-template' && room.name !== '空白房间' &&
      nonempty(room.description) && room.description !== '验证玩家加入和房间同步。', '发布前请替换模板信息')
  }
  console.log('房间包检查通过', room.id, room.version, room.packageMode)
  return room
}

export function zipRoom() {
  const pack = files()
  const data = zipSync(pack)
  const restored = unzipSync(data)
  for (const key of Object.keys(pack)) assert(pack[key].equals(restored[key]), key)
  writeFileSync('parti.room.zip', data)
  console.log('已生成 parti.room.zip，可在 Parti 中导入', data.length, 'bytes')
}
