import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AnswerPanel from './AnswerPanel'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'

vi.mock('@/lib/configSync', () => ({
  updateConfigAndRefresh: vi.fn().mockResolvedValue({ ok: true }),
}))

describe('AnswerPanel focus reading controls', () => {
  beforeEach(() => {
    localStorage.clear()
    Element.prototype.scrollIntoView = vi.fn()
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as any
    useUiPrefsStore.setState({
      answerPanelLayout: 'stream',
      answerFontSize: 13,
      answerDensity: 'compact',
      answerAutoCollapseHistory: true,
      assistTranscriptCollapsed: true,
      colorScheme: 'vscode-dark-plus',
    })
    useInterviewStore.setState({
      config: {
        models: [{ name: 'DeepSeek', supports_think: false, supports_vision: false, enabled: true }],
        active_model: 0,
        api_key_set: true,
        assist_high_churn_short_answer: false,
      },
      qaPairs: [
        { id: 'qa-1', question: '什么是 B+ 树？', answer: '旧回答内容', status: 'done' },
        { id: 'qa-2', question: 'Redis 持久化方式有哪些？', answer: 'RDB 和 AOF', status: 'done' },
      ],
      streamingIds: [],
      transcriptions: ['Redis 持久化方式有哪些？'],
      isRecording: true,
    } as any)
  })

  it('adjusts answer font size and density from the reading toolbar', () => {
    render(<AnswerPanel />)

    expect(screen.getByText('13px')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '减小回答字体' }))
    expect(screen.getByText('12px')).toBeInTheDocument()
    expect(useUiPrefsStore.getState().answerFontSize).toBe(12)

    fireEvent.click(screen.getByRole('button', { name: '增大回答字体' }))
    expect(screen.getByText('13px')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '紧凑' }))
    expect(useUiPrefsStore.getState().answerDensity).toBe('comfortable')
    expect(screen.getByRole('button', { name: '舒适' })).toBeInTheDocument()
  })

  it('collapses older history answers by default while keeping the latest answer expanded', () => {
    render(<AnswerPanel />)

    expect(screen.queryByText('旧回答内容')).not.toBeInTheDocument()
    expect(screen.getByText('什么是 B+ 树？')).toBeInTheDocument()

    fireEvent.click(screen.getByTitle(/展开历史回答：什么是 B\+ 树？/))
    expect(screen.getByText('旧回答内容')).toBeInTheDocument()
  })

  it('displays live partial transcription in the top reading bar before finalization', () => {
    useInterviewStore.setState({
      partialTranscription: '请问分布式锁怎么',
    } as any)

    render(<AnswerPanel />)

    expect(screen.getByText('请问分布式锁怎么')).toBeInTheDocument()
  })

  it('scrolls the answer container when global scroll shortcut command arrives', () => {
    let handler: ((dir: 'up' | 'down') => void) | undefined
    ;(window as any).electronAPI = {
      onAnswerScrollCommand: (cb: (dir: 'up' | 'down') => void) => {
        handler = cb
        return () => {}
      },
    }

    const { container } = render(<AnswerPanel />)
    const scroller = container.querySelector('.overflow-y-auto') as HTMLElement
    expect(scroller).toBeTruthy()
    const scrollToSpy = vi.fn()
    scroller.scrollTo = scrollToSpy

    handler?.('down')
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ top: expect.any(Number), behavior: 'smooth' }))
    expect(scrollToSpy.mock.calls[0][0].top).toBeGreaterThan(0)

    delete (window as any).electronAPI
  })
})
