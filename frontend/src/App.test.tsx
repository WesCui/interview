import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { useInterviewStore } from '@/stores/configStore'


const apiMock = vi.hoisted(() => ({
  getConfig: vi.fn(),
  getDevices: vi.fn(),
  getOptions: vi.fn(),
  checkModelsHealth: vi.fn(),
  kbStatus: vi.fn(),
  updateConfig: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: apiMock,
}))

vi.mock('@/hooks/useInterviewWS', () => ({
  useInterviewWS: () => undefined,
}))

vi.mock('@/components/TranscriptionPanel', () => ({ default: () => <div>transcript</div> }))
vi.mock('@/components/AnswerPanel', () => ({ default: () => <div>answer</div> }))
vi.mock('@/components/ControlBar', () => ({ default: () => <div>controls</div> }))
vi.mock('@/components/SettingsDrawer', () => ({ default: () => null }))
vi.mock('@/components/PracticeMode', () => ({ default: () => <div>practice</div> }))
vi.mock('@/components/KnowledgeMap', () => ({ default: () => <div>knowledge</div> }))
vi.mock('@/components/ResumeOptimizer', () => ({ default: () => <div>resume</div> }))
vi.mock('@/components/JobTracker', () => ({ default: () => <div>jobs</div> }))


describe('App bootstrap', () => {
  beforeEach(() => {
    useInterviewStore.setState({
      config: null,
      devices: [],
      options: null,
      sttLoaded: false,
      sttLoading: true,
      sttActiveProvider: '',
      sttFallbackLoaded: false,
      modelHealth: {},
      modelHealthDetail: {},
      modelHealthLatency: {},
      tokenUsage: { prompt: 0, completion: 0, total: 0, byModel: {} },
      fallbackToast: null,
      toastMessage: null,
      settingsOpen: false,
      qaPairs: [],
      streamingIds: [],
      currentStreamingId: null,
      transcriptions: [],
      isPaused: false,
      wsConnected: true,
    } as any)
    apiMock.getConfig.mockResolvedValue({
      models: [{ name: 'demo', supports_vision: false }],
      active_model: 0,
      api_key_set: true,
      think_mode: false,
      think_effort: 'off',
      stt_provider: 'whisper',
    })
    apiMock.getDevices.mockResolvedValue({ devices: [], platform: null })
    apiMock.getOptions.mockResolvedValue({ positions: [], languages: [] })
    apiMock.checkModelsHealth.mockResolvedValue(undefined)
    apiMock.updateConfig.mockResolvedValue({ ok: true })
    apiMock.kbStatus.mockResolvedValue({
      enabled: false,
      total_docs: 0,
      total_chunks: 0,
      deadline_ms: 150,
      asr_deadline_ms: 80,
      deps: { docx: false, pdf: false, ocr: false, vision: false },
    })
  })

  it('renders the init error view when config bootstrap fails', async () => {
    apiMock.getConfig.mockRejectedValue(new Error('backend down'))

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('连接后端失败')).toBeInTheDocument()
    })
    expect(screen.getByText('backend down')).toBeInTheDocument()
    expect(screen.getByText(/正在请求 \/api\/config/)).toBeInTheDocument()
    expect(screen.getByText(/确认后端服务已启动/)).toBeInTheDocument()
  })

  it('keeps rendering the app when non-critical bootstrap requests fail', async () => {
    apiMock.getDevices.mockRejectedValue(new Error('devices down'))
    apiMock.getOptions.mockRejectedValue(new Error('options down'))

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: '实时辅助' })).toBeInTheDocument()
    })

    expect(screen.queryByText('连接后端失败')).not.toBeInTheDocument()
  })

  it('does not allow disabled models to be picked as the priority answer model', async () => {
    apiMock.getConfig.mockResolvedValue({
      models: [
        { name: 'Enabled Model', supports_vision: false, enabled: true },
        { name: 'Disabled Model', supports_vision: true, enabled: false },
      ],
      active_model: 0,
      api_key_set: true,
      think_mode: false,
      think_effort: 'off',
      stt_provider: 'whisper',
    })

    render(<App />)

    const trigger = await screen.findByRole('button', { name: /优先答题模型 Enabled Model/ })
    fireEvent.click(trigger)

    const disabledOption = screen.getByRole('button', { name: /Disabled Model/ })
    expect(disabledOption).toBeDisabled()
    fireEvent.click(disabledOption)

    expect(apiMock.updateConfig).not.toHaveBeenCalled()
  })

  it('surfaces model health detail in the priority model tooltip', async () => {
    useInterviewStore.setState({
      modelHealth: { 0: 'error' },
      modelHealthDetail: { 0: '401 unauthorized' },
      modelHealthLatency: {},
    } as any)

    render(<App />)

    const trigger = await screen.findByRole('button', { name: /连接失败：401 unauthorized/ })
    expect(trigger).toHaveAttribute('title', expect.stringContaining('401 unauthorized'))
  })
})

describe('Window control buttons', () => {
  const minimizeSpy = vi.fn()
  const quitSpy = vi.fn()
  const originalElectronAPI = window.electronAPI

  beforeEach(() => {
    useInterviewStore.setState({
      config: null,
      devices: [],
      options: null,
      sttLoaded: false,
      sttLoading: true,
      sttActiveProvider: '',
      sttFallbackLoaded: false,
      modelHealth: {},
      modelHealthDetail: {},
      modelHealthLatency: {},
      tokenUsage: { prompt: 0, completion: 0, total: 0, byModel: {} },
      fallbackToast: null,
      toastMessage: null,
      settingsOpen: false,
      qaPairs: [],
      streamingIds: [],
      currentStreamingId: null,
      transcriptions: [],
      isPaused: false,
      wsConnected: true,
    } as any)
    apiMock.getConfig.mockResolvedValue({
      models: [{ name: 'demo', supports_vision: false }],
      active_model: 0,
      api_key_set: true,
      think_mode: false,
      think_effort: 'off',
      stt_provider: 'whisper',
    })
    apiMock.getDevices.mockResolvedValue({ devices: [], platform: null })
    apiMock.getOptions.mockResolvedValue({ positions: [], languages: [] })
    apiMock.checkModelsHealth.mockResolvedValue(undefined)
    apiMock.updateConfig.mockResolvedValue({ ok: true })
    apiMock.kbStatus.mockResolvedValue({
      enabled: false,
      total_docs: 0,
      total_chunks: 0,
      deadline_ms: 150,
      asr_deadline_ms: 80,
      deps: { docx: false, pdf: false, ocr: false, vision: false },
    })
    minimizeSpy.mockReset()
    quitSpy.mockReset()
  })

  afterEach(() => {
    window.electronAPI = originalElectronAPI
  })

  it('does not show window control buttons when electronAPI is absent', async () => {
    delete (window as any).electronAPI

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: '实时辅助' })).toBeInTheDocument()
    })

    expect(screen.queryByRole('button', { name: '最小化窗口' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '退出应用' })).not.toBeInTheDocument()
  })

  it('shows minimize and quit buttons when electronAPI is present', async () => {
    window.electronAPI = {
      minimizeWindow: minimizeSpy,
      quitApp: quitSpy,
    } as any

    render(<App />)

    expect(await screen.findByRole('button', { name: '最小化窗口' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '退出应用' })).toBeInTheDocument()
  })

  it('calls electronAPI.minimizeWindow when minimize button is clicked', async () => {
    window.electronAPI = {
      minimizeWindow: minimizeSpy,
      quitApp: quitSpy,
    } as any

    render(<App />)

    const btn = await screen.findByRole('button', { name: '最小化窗口' })
    fireEvent.click(btn)

    expect(minimizeSpy).toHaveBeenCalledTimes(1)
    expect(quitSpy).not.toHaveBeenCalled()
  })

  it('calls electronAPI.quitApp when quit button is clicked', async () => {
    window.electronAPI = {
      minimizeWindow: minimizeSpy,
      quitApp: quitSpy,
    } as any

    render(<App />)

    const btn = await screen.findByRole('button', { name: '退出应用' })
    fireEvent.click(btn)

    expect(quitSpy).toHaveBeenCalledTimes(1)
    expect(minimizeSpy).not.toHaveBeenCalled()
  })

  it('shows pin and click-through toggles and syncs electron window state', async () => {
    const setAlwaysOnTop = vi.fn().mockResolvedValue(false)
    const setClickThrough = vi.fn().mockResolvedValue(true)
    window.electronAPI = {
      minimizeWindow: minimizeSpy,
      quitApp: quitSpy,
      setAlwaysOnTop,
      setClickThrough,
      setWindowOpacity: vi.fn().mockResolvedValue(1),
    } as any

    render(<App />)

    fireEvent.click(await screen.findByRole('button', { name: '更多操作' }))
    const pinBtn = await screen.findByRole('button', { name: /取消窗口置顶/ })
    fireEvent.click(pinBtn)
    expect(setAlwaysOnTop).toHaveBeenCalledWith(false)

    fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    const clickBtn = screen.getByRole('button', { name: /鼠标穿透模式/ })
    fireEvent.click(clickBtn)
    expect(setClickThrough).toHaveBeenCalledWith(true)
    expect(await screen.findByText(/鼠标穿透模式已开启/)).toBeInTheDocument()
  })

  it('does not echo setAlwaysOnTop back to Electron when window-state arrives', async () => {
    const setAlwaysOnTop = vi.fn().mockResolvedValue(false)
    type WindowStatePayload = { alwaysOnTop: boolean; contentProtection: boolean; visible: boolean; clickThrough: boolean; opacity: number }
    const stateListeners: Array<(state: WindowStatePayload) => void> = []
    window.electronAPI = {
      minimizeWindow: minimizeSpy,
      quitApp: quitSpy,
      setAlwaysOnTop,
      setWindowOpacity: vi.fn().mockResolvedValue(1),
      getWindowState: vi.fn().mockResolvedValue({ alwaysOnTop: true, contentProtection: true, visible: true, clickThrough: false, opacity: 1 }),
      onWindowState: (cb: (state: WindowStatePayload) => void) => {
        stateListeners.push(cb)
        return () => {
          const idx = stateListeners.indexOf(cb)
          if (idx >= 0) stateListeners.splice(idx, 1)
        }
      },
    } as any

    render(<App />)
    await screen.findByRole('button', { name: '更多操作' })
    expect(setAlwaysOnTop).not.toHaveBeenCalled()

    stateListeners.forEach((fn) => fn({ alwaysOnTop: false, contentProtection: true, visible: true, clickThrough: false, opacity: 1 }))
    fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    await screen.findByRole('button', { name: /窗口置顶/ })
    expect(setAlwaysOnTop).not.toHaveBeenCalled()

    stateListeners.forEach((fn) => fn({ alwaysOnTop: true, contentProtection: true, visible: true, clickThrough: false, opacity: 1 }))
    await screen.findByRole('button', { name: /取消窗口置顶/ })
    expect(setAlwaysOnTop).not.toHaveBeenCalled()
  })
})
