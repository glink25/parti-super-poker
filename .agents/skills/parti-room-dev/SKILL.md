---
name: parti-room-dev
description: 在独立 Parti 模板中创建或迭代多人游戏，处理 UI、Worker、状态同步、重连、资源和打包。市场发布使用 parti-room-release。
---

从仓库根目录读取 README.md 和 parti.room.json。先确定玩家目标、操作和需要同步的信息，再选择技术。已有实现优先遵循现有结构。

- 对照 docs/parti/manifest.md 设置唯一 id、名称、描述、版本、人数和权限。房主计入容量。同步更新 index.html 标题。移除占位内容。
- 按 docs/parti/worker-api.md 在 game/worker.ts 实现权威逻辑。game/shared.ts 定义公共快照与操作参数。每个 action 同步校验 event.player、阶段、权限、payload 类型和范围。用 ctx.now、ctx.random 和具名计时器。区分加入、重连和恢复。
- state 会广播。秘密只保留在 Worker 私有数据中，用 ctx.send 定向传递，考虑重连如何重发及房主恢复时私有信息能否重建。
- 按 docs/parti/client-api.md 先订阅再 ready，在 onState 读取 playerId。UI 提交意图，连续运动可本地插值。不要每帧发送完整场景或在快照回调替换交互节点。处理指针取消、失焦和释放，避开右上角胶囊。
- 小型应用默认 blob，资源由 Vite 导入内联。分文件资源使用 filesystem，相对路径引用。Worker 单文件规则见 docs/parti/room-dev-harness.md；其中 monorepo 命令不适用于本仓库。
- npm run dev 自动重打包。交付前运行 npm run package，报告类型和产物检查，并说明需真人在 Parti 中验证的设备、玩家与重连场景。
