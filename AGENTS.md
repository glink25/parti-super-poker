# 开发 Parti 房间

- 先读 .agents/skills/parti-room-dev/SKILL.md。根据玩法选择渲染和工程结构。首次实现时替换空房间和占位元数据。
- 打磨玩法交互时使用 game-interaction。仅在选择低多边形风格时使用 low-poly-art。不要默认添加大厅、游戏阶段或引擎。
- 公开协议在 docs/parti。只使用协议文档和用户指定的参考游戏，不探索 Parti 内部实现。协议不足时询问所需细节。
- 默认严格 TypeScript，保留 JS 混用能力。允许更换技术栈，保持 npm run dev、build、check、package 的交付约定。
- 运行中的房间锁定版本，只处理当前数据结构，不做跨版本迁移。
- 完成改动后运行 npm run package。测试限于有价值的纯逻辑。默认不使用浏览器验证游戏，说明静态检查结果和需要真人试玩的部分。
- 默认不提交 Git。用户明确要求对外发布时使用 parti-room-release。发布授权不代表允许代为提交、覆盖远端历史或重新上架已关闭的登记。
