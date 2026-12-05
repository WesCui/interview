import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import PracticeMode from './PracticeMode'
import { useInterviewStore } from '@/stores/configStore'

const apiMock = vi.hoisted(() => ({
  practiceGenerate: vi.fn(),
  practiceStatus: vi.fn(),
  practiceSubmit: vi.fn(),
  practiceFinish: vi.fn(),
  practiceReset: vi.fn(),
  practiceRecord: vi.fn(),
  uploadResume: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: apiMock,
}))

vi.mock('@/lib/configSync', () => ({
  refreshConfig: vi.fn(),
  updateConfigAndRefresh: vi.fn(),
}))

vi.mock('react-markdown', () => ({
  default: ({ children }: { children: string }) => <div>{children}</div>,
}))

function createPracticeSession(overrides: Record<string, unknown> = {}) {
  return {
    status: 'awaiting_answer',
    context: {
      position: '后端开发',
      language: 'Python',
      audience: 'social',
      audience_label: '社招',
      resume_text: '做过交易系统',
      jd_text: '熟悉 SQL',
      interviewer_style: 'calm_pressing',
    },
    blueprint: {
      opening_script: '开始吧。',
      phases: [
        { phase_id: 'project', label: '项目深挖' },
        { phase_id: 'coding', label: '手撕代码' },
      ],
    },
    current_phase_index: 0,
    current_turn: {
      turn_id: 'turn-1',
      phase_id: 'project',
      phase_label: '项目深挖',
      category: 'project',
      answer_mode: 'voice',
      question: '讲讲你做过的高并发接口优化。',
      prompt_script: '讲讲你做过的高并发接口优化。',
      stage_prompt: '项目深挖：本轮重点盯判断、验证和取舍。',
      interviewer_signal: 'probe',
      transition_line: '现在我想往项目里压一层，重点听你的判断和验证。',
      asked_at: Date.now(),
      follow_up_of: null,
      transcript: '',
      code_text: '',
      duration_ms: 0,
    },
    turn_history: [],
    interviewer_persona: {},
    report_markdown: '',
    created_at: Date.now(),
    ...overrides,
  }
}

describe('PracticeMode', () => {
  beforeEach(() => {
    const storage = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
        clear: () => storage.clear(),
      },
    })
    window.localStorage.clear()
    sessionStorage.clear()
    vi.clearAllMocks()
    apiMock.practiceStatus.mockResolvedValue({ status: 'idle', current_turn: null })
    useInterviewStore.setState({
      config: {
        position: '后端开发',
        language: 'Python',
        practice_audience: 'social',
        has_resume: true,
        think_mode: false,
        think_effort: 'off',
      } as any,
      devices: [{ id: 1, name: 'MacBook Mic', channels: 1, is_loopback: false, host_api: 'coreaudio' }],
      sttLoaded: true,
      practiceStatus: 'idle',
      practiceSession: null,
      practiceRecording: false,
      practiceAnswerDraft: '',
      practiceCodeDraft: '',
      practiceTtsSpeaking: false,
      practiceElapsedMs: 0,
    })
  })

  it('renders pure-text Apple setup screen without TTS or 3D interviewer', () => {
    render(<PracticeMode />)

    expect(screen.getByText('模拟练习')).toBeInTheDocument()
    expect(screen.getByText('纯文字提问，专注表达结构与技术深度')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '快速 5 题' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '标准 10 题' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '压力' })).toBeInTheDocument()
    expect(screen.queryByText(/播报音色/)).not.toBeInTheDocument()
  })

  it('starts a practice session with selected question count and difficulty', async () => {
    apiMock.practiceGenerate.mockResolvedValue({ ok: true })
    render(<PracticeMode />)

    fireEvent.click(screen.getByRole('radio', { name: '快速 5 题' }))
    fireEvent.click(screen.getByRole('radio', { name: '压力' }))
    fireEvent.change(screen.getByPlaceholderText(/粘贴目标岗位的职责和要求/), {
      target: { value: '负责分布式缓存优化' },
    })

    fireEvent.click(screen.getByRole('button', { name: '开始练习' }))

    await waitFor(() => {
      expect(apiMock.practiceGenerate).toHaveBeenCalledWith({
        jd_text: '负责分布式缓存优化',
        interviewer_style: 'bar_raiser',
        question_count: 5,
        difficulty: 'pressure',
        focus_tags: undefined,
      })
    })
  })

  it('renders active question and submits text answer', async () => {
    apiMock.practiceSubmit.mockResolvedValue({ ok: true })
    useInterviewStore.setState({
      practiceStatus: 'awaiting_answer',
      practiceSession: createPracticeSession() as any,
    })

    render(<PracticeMode />)

    expect(screen.getByText('讲讲你做过的高并发接口优化。')).toBeInTheDocument()
    expect(screen.getByText('第 1 / 2 题')).toBeInTheDocument()

    const textarea = screen.getByPlaceholderText(/直接输入你的回答思路/)
    fireEvent.change(textarea, { target: { value: '通过多级缓存与异步化将 P99 降低 40%。' } })

    fireEvent.click(screen.getByRole('button', { name: /提交回答/ }))

    await waitFor(() => {
      expect(apiMock.practiceSubmit).toHaveBeenCalledWith({
        transcript: '通过多级缓存与异步化将 P99 降低 40%。',
        code_text: '',
        answer_mode: 'voice',
        duration_ms: 0,
      })
    })
  })

  it('toggles hint and code editor in active session', () => {
    useInterviewStore.setState({
      practiceStatus: 'awaiting_answer',
      practiceSession: createPracticeSession() as any,
    })

    render(<PracticeMode />)

    fireEvent.click(screen.getByText(/答题提示/))
    expect(screen.getByText(/先交代业务背景和目标/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '代码' }))
    expect(screen.getByPlaceholderText(/在此编写核心代码实现或 SQL/)).toBeInTheDocument()
  })

  it('renders Apple-style debrief view with scores and report', async () => {
    useInterviewStore.setState({
      practiceStatus: 'finished',
      practiceSession: createPracticeSession({
        status: 'finished',
        current_turn: null,
        turn_history: [
          {
            turn_id: 'turn-1',
            phase_id: 'project',
            phase_label: '项目深挖',
            category: 'project',
            answer_mode: 'voice',
            question: '讲讲你做过的高并发接口优化。',
            transcript: '用缓存和限流。',
            transition_line: '缺少具体压测数据。',
            scorecard: { 结构化: 8, 深度: 7 },
          },
        ],
        report_markdown: '## 总体评价\n表现不错\n\n## 可回填简历表达\n- 主导网关限流改造',
      }) as any,
    })

    render(<PracticeMode />)

    expect(screen.getByText('本场练习复盘')).toBeInTheDocument()
    expect(screen.getByText('7.5')).toBeInTheDocument()
    expect(screen.getByText('复制简历表达')).toBeInTheDocument()
    expect(screen.getByText(/表现不错/)).toBeInTheDocument()
  })
})
