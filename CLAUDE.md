# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PyRunner AI 是一个在浏览器中运行 Python 代码的 Web 应用，集成 AI 辅助功能：
- **Gemini API** 分析代码依赖并自动修复错误
- **Pyodide (WebAssembly)** 在浏览器中执行 Python 代码
- 支持 Matplotlib 图表渲染和文件下载

## Commands

```bash
npm install          # 安装依赖
npm run dev          # 启动开发服务器
npm run build        # 构建生产版本
npm run preview      # 预览构建结果
```

**环境配置**: 在 `.env.local` 中设置 `GEMINI_API_KEY` 或 `API_KEY`。

## Architecture

```
App.tsx              # 主组件，协调: 分析 → 加载 Pyodide → 安装依赖 → 运行代码
├── services/
│   ├── geminiService.ts    # 调用 Gemini API (代码分析 + 错误修复)
│   └── pyodideService.ts   # 管理 Pyodide 实例、依赖安装、代码执行
├── components/
│   ├── CodeEditor.tsx      # 代码编辑区 (textarea)
│   ├── Console.tsx         # 日志输出面板
│   └── DependencyBadge.tsx # 依赖库标签
└── types.ts                # TypeScript 类型定义
```

### 执行流程

1. 用户粘贴 Python 代码并点击"运行"
2. `geminiService.analyzeCodeDependencies()` 分析代码，提取依赖库
3. `pyodideService.loadPyodideEnvironment()` 初始化 Pyodide 运行时
4. `pyodideService.installDependencies()` 安装检测到的 pip 依赖
5. `pyodideService.runPythonCode()` 执行代码 (包含 matplotlib 预配置)
6. 支持 AI 智能修复: 错误时调用 `fixCodeError()` 生成修复代码

### 关键技术点

- Pyodide 通过 CDN (`https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js`) 加载
- 使用 `micropip` 安装 Python 包
- Matplotlib 配置使用 `matplotlib_pyodide.html5_canvas_backend` 渲染到 `#plot-output` div
- 生成的文件通过 `pyodideInstance.FS.readFile()` 读取并触发下载

## 启动脚本注意事项 (start.bat)

**经验教训**: 不要尝试自己实现"等待服务器启动后打开浏览器"的功能。

**错误做法**:
- 使用 `npm run dev | findstr` 管道检测输出 - 管道会等待两边命令结束，但 Vite 是持续运行的
- 使用 `start /b` 后台启动 + 轮询检测端口 - Windows CMD 中 `start /b` 行为不可靠
- 手动调用 `start "" "http://localhost:5173"` 打开浏览器 - 可能因各种原因失败

**正确做法**: 使用 Vite 内置的 `--open` 参数
```bash
npm run dev -- --open
```

Vite 会自己检测服务器就绪后自动打开浏览器，这比任何自定义脚本都可靠。

**Windows 批处理技巧**:
- `%~dp0` 获取当前脚本所在目录的路径
- `cmd /c "cd /d %~dp0 && command"` 确保在正确目录执行命令
