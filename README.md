# InterviewPilot · 智能面试实时助手

一款面向真实技术面试与机考笔试场景的桌面端 AI 实时辅助工具。支持系统音频/麦克风实时听题、长问题整段合并等待、流式专业作答（自动结合简历举例与 ACM 代码规范）、截屏审题、局部笔记知识库引用、桌面悬浮窗与全局快捷键控制，帮助候选人在高压面试现场更从容地组织表达与验证思路。

<p align="center">
  <img src="https://img.shields.io/badge/license-CC%20BY--NC%204.0-284B63" alt="License" />
  <img src="https://img.shields.io/badge/python-3.10+-2A9D8F" alt="Python" />
  <img src="https://img.shields.io/badge/node-18+-E76F51" alt="Node" />
  <img src="https://img.shields.io/badge/react-18-264653" alt="React" />
  <img src="https://img.shields.io/badge/fastapi-WebSocket%20Streaming-F4A261" alt="FastAPI" />
  <img src="https://img.shields.io/badge/desktop-Electron-6D597A" alt="Electron" />
</p>

<p align="center">
  <img src="docs/screenshots/assist-demo.gif" alt="InterviewPilot 实时面试辅助演示" width="100%" />
</p>

---

## 致谢与二次开发说明

> 本项目基于开源项目 **[powAu3/interview-assistant](https://github.com/powAu3/interview-assistant)**（采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 协议开源）进行二次开发与增强定制。感谢原作者及贡献者打下的优秀架构基础（实时 ASR/VAD 流水线、多模型调度、知识库检索、专注悬浮窗、模拟练习与求职管理模块）。

在原项目基础上，**InterviewPilot** 重点针对实际 Windows 桌面面试场景做了以下体验与稳定性强化：

1. **长问题整段听完再送入大模型（防拆句断答）**
   - 修复流式语音识别在短停顿处触发 `force_flush_tail` 抢跑拆分的问题，启用 `assist_wait_full_turn` 完整等待策略，并将流式句末窗口提升至 `850ms`。
   - 对方连续讲话或短停顿期间持续合并语音分片、保持实时字幕预览，杜绝「一句话讲到一半被拆成两次提问、后半句又取消前半句回答」的现象。
2. **全局一键重新生成答案 & 穿透模式滚动**
   - 新增 **重新生成答案（`Ctrl + Shift + R`）**，支持在任意聚焦或鼠标穿透状态下直接重答上一题，并在回答工具栏和专注悬浮窗中提供快捷按钮。
   - 新增穿透模式下 **全局上下滚动答案（`Ctrl + Alt + ↑ / ↓`）**，无需退出穿透即可流畅查阅长答案。
3. **默认置顶与状态防震荡优化**
   - 窗口启动默认置顶，切断前端 `useEffect` 与 Electron 主进程 IPC 的双向回写循环，解决 `Ctrl + Shift + T` 置顶状态来回闪烁问题。
   - 默认支持隐蔽收纳至 Windows 系统托盘（隐藏任务栏图标）与屏幕共享内容保护（`WDA_EXCLUDEFROMCAPTURE`）。
4. **Prompt 增强与准备阶段可视化定制**
   - 强化专业深度与简历结合举例能力，编程题默认采用完整的 **ACM 模式（标准输入输出）**。
   - 在「面试准备阶段」内置 **自定义大模型提示词（Prompt）编辑器**，默认保留系统专业 Prompt，可按目标岗位自由修改或一键恢复默认。
5. **开箱即用预设、轻量化与安装包打包**
   - 优化预设模型配置（支持 DeepSeek 等 OpenAI 兼容接口开箱填 Key 即用）、修正前端异常健康检查导致的反复刷新与高 CPU 占用，并提供 Windows 一键 NSIS 安装包构建脚本。

---

## 核心功能概览

| 模块 | 能力亮点 |
| --- | --- |
| **实时辅助** | 耳机/系统音频内录 + 麦克风识别、长提问整段合并、多模型流式作答、知识库角标引用、截图审题 |
| **笔试与编程** | 支持一键切换笔试极简模式；非 SQL 算法题默认提供完整可提交的 ACM 标准输入输出代码 |
| **桌面隐身与悬浮** | 默认置顶、Boss Key 一键隐藏、系统托盘控制、鼠标穿透、可调透明度、专注半透明悬浮窗 |
| **准备阶段集成配置** | API 快速填表与连通测速、豆包/Whisper 语音识别测试、自定义 Prompt 编辑、全链路自检 |
| **练习与求职管理** | AI 模拟面试官（支持语音播报）、问答能力分析、简历对比 JD 优化、求职 Kanban 看板与 Offer 对比 |

<p align="center">
  <img src="docs/screenshots/assist-mode.png" alt="实时辅助主界面" width="100%" />
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/practice-mode.png" alt="模拟练习" /></td>
    <td width="50%"><img src="docs/screenshots/knowledge-map.png" alt="能力分析" /></td>
  </tr>
  <tr>
    <td align="center"><strong>模拟练习</strong><br /><sub>AI 面试官逐题追问、评分与复盘建议</sub></td>
    <td align="center"><strong>能力分析</strong><br /><sub>历史问答沉淀与薄弱知识点追踪</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/resume-optimizer.png" alt="简历优化" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><strong>简历优化</strong><br /><sub>结合目标 JD 逐段剖析简历亮点与改进策略</sub></td>
  </tr>
</table>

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

启动后在首页 **「面试准备阶段」** 依次填写大模型 API Key、语音识别配置（可选豆包流式 ASR 或本地 Whisper），按需调整系统 Prompt 与语音停顿等待时长，点击底部 **「开始面试」** 即可使用。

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
└── docs/                    # 配置指南、热词表与界面截图素材
```

---

## 开源协议与免责声明

- **协议**：延续原项目协议 **[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)**，禁止将本项目及其派生程序用于任何商业盈利或违规用途；二次分发须保留原作者（[powAu3/interview-assistant](https://github.com/powAu3/interview-assistant)）及本项目署名说明。
- **免责声明**：本项目仅限技术交流、面试复盘与个人辅助学习使用，请严格遵守目标平台、企业招聘及考试规范，切勿用于学术不端、违规代考或其他违反规章的场景，一切使用后果由使用者自行承担。

---

## 赞赏支持

如果这个二次增强版本对你的面试准备或工程学习有所帮助，欢迎请作者喝杯咖啡 ☕：

<p align="center">
  <img src="docs/skm.png" width="260" alt="微信赞赏码" />
</p>
