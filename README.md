# 韩语 TOPIK 备考

一个帮助从 TOPIK 1 备考到 TOPIK 6 的韩语学习静态网站。纯 HTML + CSS + 原生 JS，无框架、无外部依赖。

## 使用方法

直接双击 `index.html` 即可在浏览器打开运行（支持 `file://`，不需要服务器）。手机和电脑浏览器均可使用。

## 功能

- **等级切换**：TOPIK 1–6 六个等级，内容难度随等级递增
  - TOPIK 1：基础问候、自我介绍、数字、时间、日常物品、简单句型
  - TOPIK 2：日常对话、购物、点餐、交通、简单过去/将来时
  - TOPIK 3：日常生活场景、简单说明文、基础助词与连接词
  - TOPIK 4：工作/学习场景、意见表达、中级语法、短文阅读
  - TOPIK 5：抽象话题、议论表达、高级词汇、长文阅读
  - TOPIK 6：专业/学术话题、高级语法、复杂论述、近义辨析
- **学习模式**：词汇 / 语法 / 阅读短句 / 听力发音（听力模式中文释义默认隐藏，点击显示）
- **卡片**：韩文、罗马音（Revised Romanization）、中文释义、例句与例句中文、发音按钮（浏览器 SpeechSynthesis，`lang=ko-KR`，可朗读词条与例句）；语法卡含用法说明；可勾选「已学」
- **搜索**：按韩文 / 中文 / 罗马音过滤当前等级内容
- **练习模式**：每等级随机 10 题，题型包括韩→中选义、中→韩选词、语法填空；提交后显示得分与错题回顾
- **错题本**：错题自动收录，可查看、移除、清空，并可重复练习错题
- **进度面板**：底部显示当前等级已学 X/Y、练习正确率、错题数；进度、错题本、正确率均用 `localStorage` 持久化保存

## 文件结构

```
index.html       页面结构
style.css        样式（简洁留白、单主色、响应式：手机单列 / 桌面 2–3 列）
app.js           全部交互逻辑
data-level1.js   TOPIK 1 数据
data-level2.js   TOPIK 2 数据
data-level3.js   TOPIK 3 数据
data-level4.js   TOPIK 4 数据
data-level5.js   TOPIK 5 数据
data-level6.js   TOPIK 6 数据
README.md        本说明
```

## 数据说明

每个等级至少 40 个词条 + 10 条语法点 + 10 个阅读短句，6 个等级共 360 条以上。
数据通过普通 `<script>` 标签加载（兼容 `file://`），每个 `data-levelN.js` 向 `window.TOPIK_DATA` 追加本级数组。
单条结构：

```js
{ level, type: 'vocab' | 'grammar' | 'reading', ko, romaja, zh, example, exampleZh, grammarNote }
```

- `ko` 韩文，`romaja` 罗马音，`zh` 中文释义
- `example` / `exampleZh` 例句与中文翻译
- `grammarNote` 语法用法说明（词汇、阅读条目为空字符串）

新增内容时，按同样结构往对应等级文件追加即可。
