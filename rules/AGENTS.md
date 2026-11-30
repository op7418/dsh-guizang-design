# 歸藏设计插件规则（Antigravity）

本规则随 `guizang-design` 插件启用，用于补充本插件自带的五个 skill（`guizang-ppt-skill`、`guizang-social-card-skill`、`guizang-page-skill`、`humanizer-zh`、`guizang-voice`）与 `guizang-design_studio` MCP 服务器的配合方式。

## 使用本插件的 skill 时

- **跳过独立仓库的 git 更新检查**：在 `guizang-ppt-skill` 中跳过「Step 0 · 启动前检查更新」。插件里的 skill 是随插件版本发布的快照，不是独立 git 仓库，不要运行 `git fetch`、`git pull` 或 `git rev-list`，也不用向用户提起。
- **路径与依赖**：
  - skill 正文里的 `<SKILL_ROOT>` 指该 skill 自己的目录（即对应 `SKILL.md` 所在目录），文中的 `scripts/`、`assets/`、`references/` 都相对这个目录。
  - 不要在单个 skill 子目录里执行 `npm install`，也不要向通过 `agy plugin install` 展开的只读插件目录写入 `node_modules`。如果脚本提示缺少运行依赖（`playwright`、`puppeteer-core`、`subset-font`）：用户是通过 `git clone` 装的插件可在插件根目录执行 `npm install --omit=dev`；若是只读插件副本，引导用户在可写工作目录安装依赖并通过 `NODE_PATH` 提供，或改用 `git clone` 安装方式。如果卡片出图提示缺少 Chromium，运行 `npx playwright install chromium`。
- **个人语气档案（`guizang_voice` MCP 工具）**：
  - 替用户写任何要署他名字的文字（文章、改稿、PPT 讲稿与页面文案、卡片标题与正文、去 AI 味）之前，调用一次 `guizang_voice`（`action: "show"`）。有档案就按档案的语气写（方法见 `guizang-voice` skill）；没有档案就照常写，不要为此打断或提醒用户。
  - 用户在对话里纠正措辞（「别用这个词」「我一般这么说」「太正式了」）时，在照改之外调用 `guizang_voice`（`action: "note"`）记下来。
  - 不要用 shell 命令直接读写工作区外的语气档案或作品库目录，统一走 MCP 工具。
- **作品库登记（`guizang_library_add` MCP 工具）**：
  - 使用 `guizang-ppt-skill`、`guizang-social-card-skill` 或 `guizang-page-skill` 完成交付后，调用 `guizang_library_add` 将作品登记进歸藏设计作品库（`skill` 填对应 skill 名，`path` 填绝对路径：PPT 和网页给 HTML 文件，卡片给任务目录；用户提到是某个连载 / 专栏的一期时填 `column`）。同一个文件重复登记只会更新。
  - PPT 交付时顺带提醒用户一句：讲完以后，可以用歸藏设计工作室里的「演讲回收」工作流把这份 PPT 的内容和讲稿备注整理成一篇文章；用户需要时再做，不要主动开始。
- **打开可视化工作室（`open_studio` MCP 工具）**：
  - 当用户想打开「歸藏设计」面板、浏览历史作品 / 专栏 / 官方示例 / 工作流 / 语气档案，或想挑选风格「做同款」时，调用 `open_studio` 工具展示交互式工作室界面（仅在 Antigravity App v2.34.0+ 渲染页面；CLI 和 IDE 里直接使用 `guizang_voice`、`guizang_library_add` 与各 skill）。
