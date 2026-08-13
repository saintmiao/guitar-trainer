# 极光白视觉改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将指板练习工具从深色主题替换为浅色"极光白"主题(年轻、太空、科技感),纯 CSS 改造。

**Architecture:** 只替换 `index.html` 的 `<style>` 块;DOM、JS、music.js、测试全部不动。顶部品牌光带用 `body::before` 实现,零 DOM 变更。

**Tech Stack:** 原生 CSS(渐变、backdrop-filter、box-shadow)。

**设计文档:** `docs/superpowers/specs/2026-08-13-aurora-light-theme-design.md`

**文件结构:**
- Modify: `index.html` — 仅 `<style>` 块整体替换

---

### Task 1: 替换主题为极光白

**Files:**
- Modify: `index.html`(仅 `<style>` 块,约第 7–44 行,即从 `<style>` 之后到 `</style>` 之前的全部内容)

- [ ] **Step 1: 整体替换 `<style>` 块内容**

把 `index.html` 中 `<style>` 与 `</style>` 之间的全部 CSS 替换为:

```css
  :root {
    --ink: #2b3452; --muted: #8a93b8; --panel: rgba(255,255,255,.72);
    --line: #e3e9fb; --accent: #4f7cff; --accent2: #8b5cf6;
    --green: #22b573; --red: #f0584a; --amber: #f5a623;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; color: var(--ink);
    font-family: -apple-system, "PingFang SC", sans-serif;
    background: linear-gradient(135deg, #f4f7ff 0%, #f8f5ff 50%, #f0f9ff 100%) fixed;
    min-height: 100vh;
  }
  body::before {
    content: ''; display: block; height: 3px;
    background: linear-gradient(90deg, #4f7cff, #8b5cf6, #38bdf8);
  }
  #controls {
    display: flex; flex-wrap: wrap; gap: 14px; align-items: center;
    margin: 14px 16px 0; padding: 12px 16px;
    background: var(--panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,.8); border-radius: 14px;
    box-shadow: 0 4px 24px rgba(80,100,200,.10);
  }
  .group { display: flex; gap: 6px; align-items: center; }
  .group > label { font-size: 12px; color: var(--muted); }
  .tab {
    padding: 6px 14px; border-radius: 999px; border: none; background: #fff; color: #55608c;
    cursor: pointer; font-size: 14px; box-shadow: 0 1px 4px rgba(80,100,200,.12);
  }
  .tab.active {
    background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #fff;
    box-shadow: 0 2px 10px rgba(99,102,241,.35);
  }
  select, input[type=number] {
    background: #fff; color: var(--ink); border: 1px solid #dbe4ff;
    border-radius: 6px; padding: 4px 6px; font-size: 13px;
  }
  input[type=number] { width: 52px; }
  .str-check { font-size: 12px; color: #55608c; display: flex; gap: 2px; align-items: center; }
  #question { padding: 20px 16px 8px; font-size: 22px; font-weight: 700; text-align: center; min-height: 40px; }
  #question .hint { font-size: 13px; color: var(--muted); margin-top: 6px; font-weight: 400; }
  #board-wrap {
    overflow-x: auto; margin: 6px 16px 0; padding: 14px 16px 16px;
    background: var(--panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,.8); border-radius: 14px;
    box-shadow: 0 4px 24px rgba(80,100,200,.10);
  }
  .fb-row { display: flex; align-items: center; height: 40px; }
  .fb-label { width: 30px; font-size: 12px; color: var(--muted); text-align: right; padding-right: 6px; flex: none; }
  .fb-cell {
    width: 56px; height: 34px; margin: 1px; background: #fff; border: 1px solid var(--line);
    border-radius: 6px; display: flex; align-items: center; justify-content: center;
    font-size: 15px; font-weight: 600; color: #3c4a75; cursor: pointer; user-select: none; flex: none;
    box-shadow: 0 1px 2px rgba(90,110,200,.08);
  }
  .fb-cell.open { background: #eef1f8; }
  .fb-cell.hl { outline: 3px solid var(--amber); outline-offset: -1px; }
  .fb-cell.correct { background: var(--green); border-color: var(--green); color: #fff; }
  .fb-cell.wrong { background: var(--red); border-color: var(--red); color: #fff; }
  .fb-cell.reveal { outline: 2px dashed var(--amber); outline-offset: -2px; }
  .fb-fretnums { display: flex; margin-left: 30px; }
  .fb-fretnums span { width: 58px; text-align: center; font-size: 11px; color: var(--muted); flex: none; }
  #answers { display: flex; gap: 8px; justify-content: center; padding: 14px 12px 6px; flex-wrap: wrap; }
  .ans-btn {
    padding: 10px 18px; font-size: 18px; font-weight: 700; border-radius: 10px;
    border: 1px solid #dbe4ff; background: #fff; color: var(--accent); cursor: pointer;
    box-shadow: 0 1px 4px rgba(80,100,200,.10);
  }
  .ans-btn:hover { border-color: var(--accent); box-shadow: 0 2px 10px rgba(79,124,255,.25); }
  .ans-btn:disabled { opacity: 0.4; cursor: default; }
  .ans-btn.primary {
    background: linear-gradient(90deg, var(--accent), var(--accent2));
    border: none; color: #fff;
    box-shadow: 0 2px 10px rgba(99,102,241,.35);
  }
  .ans-btn.primary:hover { box-shadow: 0 4px 16px rgba(99,102,241,.45); }
  #message { text-align: center; min-height: 24px; font-size: 16px; font-weight: 600; padding-bottom: 16px; }
  #message.ok { color: var(--green); }
  #message.bad { color: var(--red); }
```

注意:
- 现有类名一个不改(JS 依赖 `.fb-cell`、`.hl`、`.correct`、`.wrong`、`.reveal`、`.ans-btn`、`.tab.active` 等),新 CSS 必须全部覆盖到
- `--cell`、`--cell-border`、`--bg`、`--panel`(旧义)、`--text`、`--accent`(旧值)、`--gold` 等旧变量随整块替换消失,这是预期行为

- [ ] **Step 1.5: 「下一题」按钮加 primary class(唯一的 JS 改动,一行)**

在 `modes.find.answerPad` 中,把:

```js
      b.className = 'ans-btn';
      b.textContent = '下一题 →';
```

改为:

```js
      b.className = 'ans-btn primary';
      b.textContent = '下一题 →';
```

- [ ] **Step 2: 验证无回归**

```bash
node tests/music.test.js          # 预期 16 tests passed
awk '/^  <script>$/,/^  <\/script>$/' index.html | sed '1d;$d' > /tmp/app.js && node --check /tmp/app.js   # 预期无输出错误
git diff --stat                   # 预期只有 index.html 一个文件
```

确认 diff 只触及 `<style>` 块 + `answerPad` 里 className 那一行:`git diff index.html` 人工过目。

- [ ] **Step 3: 浏览器手动验证**

Run: `open index.html`

检查:
- 页面为浅极光渐变底,顶部 3px 蓝紫青光带;控制栏与指板是白色玻璃卡片
- 对照表:格子白底浅蓝描边,0 品格冷灰区分,点击发音正常
- 猜音:高亮格为琥珀色描边;答对消息翠绿、答错珊瑚红;答对后按钮变灰(disabled)
- 找位置:找对格翠绿白字;完成后揭示格为琥珀虚线框;「下一题 →」按钮为蓝紫渐变白字
- 激活 tab 为蓝紫渐变胶囊;select/input 白底浅蓝描边
- 品数切到 22,横向滚动正常,卡片阴影/圆角无错位

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: aurora light theme restyle"
```

---

## 完成标准

- `node tests/music.test.js` → 16 tests passed
- 浏览器中三模式视觉符合设计文档,功能行为与改造前完全一致
