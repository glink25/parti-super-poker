---
name: parti-room-release
description: 为独立 Parti 游戏检查发布条件、生成导入 ZIP、发布 GitHub 版本或登记更新房间市场。只有明确要求对外发布才推送标签或写入 Issue。
---

先读 README.md 和 docs/parti/room-market.md。区分本地打包、发布 Release、市场上架范围。

1. 核对 origin 是作者的公开游戏仓库、当前分支、工作树、版本、玩家人数、封面、名称和简介。根 manifest 是版本来源。运行 npm run package 和 npm run check -- vX.Y.Z。只需 ZIP 时到此停止。
2. 发布前确保作者已提交并推送目标源码。不要自行提交或覆盖同名标签。检查 gh auth status 和 Actions 是否启用。
3. 用户授权发布并登记时运行 npm run release。它会推送新版本标签并等待 Actions，然后用本机 gh 在 glink25/Parti 登记。仅授权 Release 时只推送目标版本标签并观察工作流，跳过登记。
4. 出错先检查远端标签、Actions 日志、parti-package 分支和 Release 资产。若只是登记失败，修复后运行 npm run market。不要重发标签、重复发帖、覆盖人工登记、删除 triage 区块或重开已关闭的 Issue。
5. 确认 open Issue 带 parti-room 标签、版本正确且 source 指向目标分支。区分仅 ZIP 和一键安装。给出 Release、登记链接和市场路径，未确认的审核明确标注待处理。
