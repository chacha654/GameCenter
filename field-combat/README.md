# FIELD COMBAT: NEO 模块化版本

## 文件结构
- index.html：页面结构
- style.css：页面样式
- js/audio.js：Web Audio 音效与背景音乐引擎
- js/config.js：世界常量、兵种配置、关卡配置
- js/game.js：游戏状态、单位逻辑、更新/渲染、UI、输入事件与主循环

## 运行
这是原生 ES Module 项目，不能直接用 file:// 双击打开。
在项目目录启动本地静态服务器，例如 VS Code Live Server，或：
`python -m http.server 8000`
然后访问 `http://localhost:8000`。

## 说明
本次先把低耦合的音频引擎、配置数据、样式和页面拆出，核心游戏逻辑保留在 game.js，
以降低一次性拆分带来的变量作用域和运行风险。下一步可继续把 game.js 拆成
state.js、entities.js、combat.js、render.js、input.js、ui.js 等模块。
