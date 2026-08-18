# AGENTS.md — 吉他音乐教室

## 项目是什么

零依赖、零构建的吉他学习单页应用,中文 UI。直接双击 `index.html` 或部署到 GitHub Pages 即可用,没有任何打包/框架/npm 依赖,**不要引入构建工具或第三方库**。

线上地址: https://saintmiao.github.io/guitar-trainer/(push 到 main 自动部署)

## 文件结构

| 文件 | 职责 |
|---|---|
| `index.html` | 全部 UI + 交互逻辑(CSS、HTML、一个 `<script>` 块),约 1400 行 |
| `music.js` | 乐理数据与纯函数(音名/和弦/音阶/五度圈/布鲁斯),浏览器与 Node 双端可用 |
| `tests/music.test.js` | music.js 的单元测试,`node` 直接跑,无测试框架 |
| `tests/smoke.test.js` | index.html 的 UI 冒烟测试,vm 沙箱 + 自制 DOM shim |

## 常用命令

```bash
# 提交前必跑(三连)
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js
node tests/music.test.js    # 35 个单元测试
node tests/smoke.test.js    # 28 个冒烟测试

open index.html             # 本地预览
git push origin main        # 部署(Pages 自动构建)
```

## 架构约定

**模式注册表**:每个功能是一个模式,挂在 `modes[id]` 上,契约字段:
`{ name, group, board?, controls?, start(), questionHTML()/questionEl(el), label(s,f), cellClass(s,f), onCellClick(s,f), answerPad(container), content(el) }`
- `board: false` → 不渲染指板,由 `content(el)` 自建页面(乐理类页面都这样)
- `controls: false` → 隐藏顶部控制条

**三个分组**(顶部页签):
- `quiz` 记忆练习:对照表、猜音、找位置、和弦构成音
- `tools` 实战工具:和弦字典、音阶指型、模进练习
- `theory` 乐理百科:音程表、调式和弦、五度圈、十二小节布鲁斯

归组约定:有测验-统计闭环的归 quiz,纯辅助工具归 tools;对照表是用户指定的例外(quiz 组第一位)。

**统计**:`state.stats` 按模式分桶(guess/find/ctone),`recordResult` 记录,只有 best streak 持久化到 localStorage。

## 改代码的硬约束

1. **新乐理数据先进 `music.js` 并配单元测试**,UI 只消费数据不放逻辑。
2. **新增和弦指型**必须过 music.test.js 的两个不变量:「发音 ⊆ 构成音且含根音(除纯五度外构成音齐全)」和「按法窗口:非空按品相对 base 落在 1~4」。
3. 音名一律用升号体系(`NOTE_NAMES` = C C# D ...),降号只做显示层别名(`KEY_ALIAS`)。
4. 用户是首调思维:涉及音的展示默认**音名 + 简谱级数双显示、可选调**。
5. 冒烟测试 shim 的两个坑:
   - vm 沙箱里创建的数组过不了 `deepStrictEqual`,断言前 `[...arr]` 展开;
   - `innerHTML` 赋值不产生子元素,对这类节点断言用 `innerHTML.includes()` / `textContent`,别断 children。

## UI 风格

- 配色:奶油底(`--cream`)+ 墨黑(`--ink`)+ 金色点缀(`--gold`),克制,少用大底色卡片。
- **任何颜色/符号编码都要配图例**(用户看不懂无标注的颜色)。
- 区块间距 ≥18px;控制元素合并到一行,不要整行空白。
- 宽屏左右分栏 + `flex-wrap` 窄屏自动堆叠(参考 `.iv-cols`)。

## Git 工作流

- 提交信息:中文,`feat: / style: / fix:` 前缀,末尾带 `Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>`。
- push 已恢复正常:测试全绿 → commit → 可直接 push origin main(Pages 自动部署)。
