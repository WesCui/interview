# EchoNote · 智能声记助手（原 InterviewPilot）

一款面向真实技术面试与机考笔试场景的桌面端 AI 实时辅助工具，采用 **Apple 极简设计语言**重构交互体验：支持系统音频 / 麦克风实时听题、长问题整段合并等待、流式专业作答（自动结合简历举例与 ACM 代码规范）、截屏审题、本地知识库引用、桌面悬浮窗与全局快捷键控制，同时提供纯文字模拟练习、成长薄弱点闭环与逐条可采纳的简历优化工作台。

<p align="center">
  <img src="https://img.shields.io/badge/license-CC%20BY--NC%204.0-284B63" alt="License" />
  <img src="https://img.shields.io/badge/python-3.10+-2A9D8F" alt="Python" />
  <img src="https://img.shields.io/badge/node-18+-E76F51" alt="Node" />
  <img src="https://img.shields.io/badge/react-18-264653" alt="React" />
  <img src="https://img.shields.io/badge/fastapi-WebSocket%20Streaming-F4A261" alt="FastAPI" />
  <img src="https://img.shields.io/badge/desktop-Electron-6D597A" alt="Electron" />
</p>

<p align="center">
  <img src="docs/screenshots/assist-mode.png" alt="InterviewPilot 实时辅助准备界面" width="100%" />
</p>

---

## 致谢与二次开发说明

> 本项目基于开源项目 **[powAu3/interview-assistant](https://github.com/powAu3/interview-assistant)**（采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 协议开源）进行二次开发与深度重构。感谢原作者及贡献者打下的优秀架构基础（实时 ASR/VAD 流水线、多模型调度、知识库检索、专注悬浮窗与求职管理模块）。

在原项目基础上，**InterviewPilot** 重点针对实际面试体验与新手易用性做了以下升级：

1. **全新 Apple 风格极简界面与 3 步新手引导**
   - 顶栏精简为 `实时辅助 · 模拟练习 · 成长 · 简历` 四大核心模块，状态提示聚合为一键自检弹窗，次要功能收拢至右上角 `⋯` 菜单。
   - 新增 **3 步首次配置向导**（连接 AI 模型 → 选择声音来源 + 实时音量检测 → 上传简历），小白用户打开即可上手。
2. **纯文字模拟练习（移除 3D 与语音播报，更轻量专注）**
   - 去掉高占用的 3D 虚拟人物与 TTS 语音播报，题目以纯文字呈现，支持题量（5 / 10 / 15 题）、难度（温和 / 标准 / 压力）、考察侧重与每题即时反馈开关，支持键盘快捷提交（`Ctrl + Enter`）及可选口述转文字（`Ctrl + M`）。
3. **「成长」能力闭环与错题本**
   - 原能力分析升级为 **成长（概览 / 记录 / 错题本）**，直观展示综合均分、近 7 天变化、得分趋势折线与薄弱知识点 Top 5，并支持一键针对薄弱点发起 **专项模拟练习**。
4. **结构化简历优化工作台**
   - 对照目标岗位 JD 自动计算匹配度、命中/缺失关键词，并生成 **逐条可采纳 / 忽略的改写建议**，支持一键复制或直接带入 JD 开启模拟练习。
5. **长问题整段听完再送入大模型 & 桌面隐身控制**
   - 启用 `assist_wait_full_turn` 完整等待策略与 `850ms` 句末窗口，杜绝长问题被拆句抢跑；支持全局 **重答（`Ctrl + Shift + R`）**、穿透模式 **滚动答案（`Ctrl + Alt + ↑ / ↓`）**、默认置顶与屏幕共享隐身保护。
   - 编程题默认采用完整 **ACM 模式（标准输入输出）**，可在「设置 → 常用与回答 → 自定义提示词」中自由编辑或恢复默认。

---

## 界面预览

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/practice-mode.png" alt="模拟练习" /></td>
    <td width="50%"><img src="docs/screenshots/knowledge-map.png" alt="成长概览" /></td>
  </tr>
  <tr>
    <td align="center"><strong>模拟练习（纯文字）</strong><br /><sub>题量、难度、侧重一屏配置，专注表达与解题思路</sub></td>
    <td align="center"><strong>成长（能力闭环）</strong><br /><sub>综合均分、趋势折线、薄弱点 Top 5 一键发起专项练习</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/resume-optimizer.png" alt="简历优化" /></td>
    <td width="50%"><img src="docs/screenshots/onboarding.png" alt="新手配置向导" /></td>
  </tr>
  <tr>
    <td align="center"><strong>简历优化工作台</strong><br /><sub>JD 匹配度评分、关键词对比与逐条可采纳改写建议</sub></td>
    <td align="center"><strong>3 步新手配置向导</strong><br /><sub>预设主流模型、实时音量检测与简历上传，开箱即用</sub></td>
  </tr>
</table>

---

## 核心功能概览

| 模块 | 能力亮点 |
| --- | --- |
| **实时辅助** | 耳机/系统音频内录 + 麦克风识别、长提问整段合并、多模型流式作答、知识库角标引用、截图审题 |
| **模拟练习** | 纯文字出题、5/10/15 题与 3 档难度可选、代码区切换、可选口述转文字、自动生成整场复盘 |
| **成长** | 综合能力评分与 7 天趋势、薄弱知识点 Top 5、错题本收藏、一键针对薄弱项发起专项练习 |
| **简历** | 简历版本管理与历史切换、对照 JD 结构化匹配度分析、逐条采纳/忽略改写建议、一键联动模拟练习 |
| **桌面隐身与悬浮** | 默认置顶、Boss Key 一键隐藏、系统托盘控制、鼠标穿透、可调透明度、专注半透明悬浮窗 |

---

## 默认全局快捷键（可在设置中自定义）

| 快捷键 | 功能 | 说明 |
| --- | --- | --- |
| `Ctrl + B` | 显示 / 隐藏主窗口 | 紧急切屏 Boss Key，最小化隐身到托盘 |
| `Ctrl + Shift + T` | 切换窗口置顶 | 窗口启动默认置顶 |
| `Ctrl + Shift + P` | 开启 / 关闭鼠标穿透 | 开启后点击穿透到底层面试软件 |
| `Ctrl + Alt + ↑ / ↓` | 向上 / 向下滚动答案 | 穿透模式下也可直接翻阅长答案 |
| `Ctrl + Shift + R` | 重新生成答案 | 取消当前生成或重答最近一题（保留原题/截图上下文） |
| `Ctrl + /` | 服务端截图审题 | 截取设定屏幕区域并自动识别题目作答 |
| `Ctrl + Shift + /` | 多图截图判题 | 连续截取多屏后合并提交 |
| `Ctrl + Esc` | 取消当前生成 | 立即中断正在输出的模型回答 |
| `Ctrl + .` | 清空当前会话 | 清理界面转录与临时问答 |
| `Ctrl + O` | 显示 / 隐藏悬浮窗 | 快速切换轻量悬浮窗 |
| `Ctrl + M` | 悬浮窗移至鼠标旁 | 将悬浮问答窗吸附到当前光标附近 |

> macOS 下 `Ctrl` 自动对应 `Command (⌘)`。

---

## 快速开始

### 1. 环境准备

- Python `3.10+`（推荐 `3.12` 并使用项目 `.venv`）
- Node.js `18+`

### 2. 拉取代码并安装依赖

```bash
git clone https://github.com/WesCui/interview.git
cd interview

# 创建或激活 Python 虚拟环境（Windows 示例）
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# 构建前端静态资源
cd frontend
npm install
npm run build
cd ..

# 安装桌面端依赖
cd desktop
npm install
cd ..
```

### 3. 启动桌面端调试 / 使用

```powershell
# 启动桌面端（Electron 窗口 + Python 后端）
.\.venv\Scripts\python.exe start.py --mode desktop --no-build

# 或仅启动浏览器服务模式（默认 http://localhost:18080）
.\.venv\Scripts\python.exe start.py --mode network --no-build
```

首次启动会自动弹出 **「3 步新手配置向导」**，填写模型 API Key 并确认音频设备后即可点击 **「开始面试」**。

---

## 构建 Windows 安装包（`.exe`）

```powershell
# 1. 构建前端
cd frontend
npm run build
cd ..

# 2. 打包后端可执行目录
.\.venv\Scripts\pyinstaller.exe --noconfirm --clean --distpath dist-backend --workpath build\pyinstaller backend\desktop_server.spec

# 3. 打包 Windows NSIS 安装程序（输出位于 dist-installer/）
cd desktop
npm run build:win
```

构建完成后会在 `dist-installer/` 下生成 `InterviewPilot-Setup-1.3.0.exe`，双击即可安装使用。

---

## 开发与自测

```powershell
# 后端单元测试
$env:PYTHONPATH = "backend"
.\.venv\Scripts\python.exe -m pytest backend/tests -q

# 桌面端单元测试
node --test desktop/*.test.js

# 前端单元测试与类型检查
cd frontend
npm test -- --run
npm run build
```

---

## 项目结构

```text
interview/
├── start.py                 # 统一启动入口（桌面端 / 局域网浏览器模式）
├── quick-start.py           # 快速启动脚本
├── backend/                 # FastAPI 后端、ASR/VAD 状态机、多模型路由、KB 与 SQLite 存储
│   ├── api/                 # assist / common / practice / resume / kb / jobs / analytics 路由
│   ├── core/                # 配置管理、会话状态、鉴权与日志
│   ├── services/            # 音频采集、STT 引擎、LLM 提示词与流式调用
│   └── tests/               # 后端单元测试集
├── frontend/                # React + TypeScript + Vite + Zustand + Tailwind CSS 前端
├── desktop/                 # Electron 主进程、全局快捷键、系统托盘与 NSIS 打包配置
└── docs/                    # 配置指南、设计方案、热词表与界面截图素材
```

---

## 开源协议与免责声明

- **协议**：延续原项目协议 **[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)**，禁止将本项目及其派生程序用于任何商业盈利或违规用途；二次分发须保留原作者（[powAu3/interview-assistant](https://github.com/powAu3/interview-assistant)）及本项目署名说明。
- **免责声明**：本项目仅限技术交流、面试复盘与个人辅助学习使用，请严格遵守目标平台、企业招聘及考试规范，切勿用于学术不端、违规代考或其他违反规章的场景，一切使用后果由使用者自行承担。
