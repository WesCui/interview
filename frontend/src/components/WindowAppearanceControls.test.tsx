import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WindowAppearanceControls } from './WindowAppearanceControls'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'

describe('WindowAppearanceControls', () => {
  const setAlwaysOnTop = vi.fn().mockResolvedValue(true)
  const setClickThrough = vi.fn().mockResolvedValue(true)
  const setWindowOpacity = vi.fn().mockResolvedValue(0.65)
  const hideWindow = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    ;(window as any).electronAPI = {
      setAlwaysOnTop,
      setClickThrough,
      setWindowOpacity,
      hideWindow,
    }
    useUiPrefsStore.setState({
      windowAlwaysOnTop: true,
      windowCloseToTray: false,
      windowClickThrough: false,
      windowTransparencyEnabled: false,
      windowOpacity: 0.78,
      answerCustomColorEnabled: false,
      answerFontColor: '#f8fafc',
      answerTextShadowEnabled: true,
    })
  })

  it('toggles always-on-top and click-through switches and calls electronAPI', () => {
    render(<WindowAppearanceControls />)

    const topSwitch = screen.getByRole('switch', { name: '切换窗口置顶' })
    expect(topSwitch).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(topSwitch)
    expect(useUiPrefsStore.getState().windowAlwaysOnTop).toBe(false)
    expect(setAlwaysOnTop).toHaveBeenCalledWith(false)

    const clickSwitch = screen.getByRole('switch', { name: '切换鼠标穿透模式' })
    expect(clickSwitch).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(clickSwitch)
    expect(useUiPrefsStore.getState().windowClickThrough).toBe(true)
    expect(setClickThrough).toHaveBeenCalledWith(true)
  })

  it('toggles transparency mode, updates opacity slider, and toggles high-contrast answer color', () => {
    render(<WindowAppearanceControls />)

    fireEvent.click(screen.getByRole('switch', { name: '切换界面半透明模式' }))
    expect(useUiPrefsStore.getState().windowTransparencyEnabled).toBe(true)
    expect(setWindowOpacity).toHaveBeenCalledWith(0.78)

    fireEvent.change(screen.getByLabelText('界面不透明度'), { target: { value: '0.64' } })
    expect(useUiPrefsStore.getState().windowOpacity).toBe(0.64)
    expect(setWindowOpacity).toHaveBeenCalledWith(0.64)

    fireEvent.click(screen.getByRole('switch', { name: '切换回答自定义文字颜色' }))
    expect(useUiPrefsStore.getState().answerCustomColorEnabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '选择暖黄高亮' }))
    expect(useUiPrefsStore.getState().answerFontColor).toBe('#fef08a')
  })

  it('supports close-to-tray switch and immediate hide-to-tray action', () => {
    render(<WindowAppearanceControls />)

    const closeToTraySwitch = screen.getByRole('switch', { name: '关闭按钮隐藏到托盘' })
    expect(closeToTraySwitch).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(closeToTraySwitch)
    expect(useUiPrefsStore.getState().windowCloseToTray).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /立即隐藏/ }))
    expect(hideWindow).toHaveBeenCalledTimes(1)
  })
})
