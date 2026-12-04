import { beforeEach, describe, expect, it } from 'vitest'
import { __UI_PREFS_TEST_KEYS, useUiPrefsStore } from './uiPrefsStore'

describe('uiPrefsStore overlay state sync', () => {
  beforeEach(() => {
    localStorage.clear()
    useUiPrefsStore.setState({
      interviewOverlayEnabled: false,
      interviewOverlayOpacity: 0.88,
      interviewOverlayFontSize: 14,
      interviewOverlayFontColor: '#e2e8f0',
      interviewOverlayShowBg: true,
      interviewOverlayMode: 'glass',
      interviewOverlayFocusWidthPct: 96,
      interviewOverlayFocusHeightPct: 90,
      interviewOverlayMaxLines: 0,
    })
  })

  it('does not overwrite local style preferences from uninitialized main-process defaults', () => {
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayOpacity, '0.42')
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayEnabled, '1')
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayFontSize, '22')
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayFontColor, '#abcdef')
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayShowBg, '0')
    localStorage.removeItem(__UI_PREFS_TEST_KEYS.overlayMode)
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayMaxLines, '7')
    useUiPrefsStore.getState().syncInterviewOverlayPrefs()

    useUiPrefsStore.getState().applyInterviewOverlayState({
      initialized: false,
      enabled: false,
      opacity: 0.88,
      fontSize: 14,
      fontColor: '#e2e8f0',
      showBg: true,
      maxLines: 0,
    })

    const state = useUiPrefsStore.getState()
    expect(state.interviewOverlayEnabled).toBe(true)
    expect(state.interviewOverlayOpacity).toBe(0.42)
    expect(state.interviewOverlayFontSize).toBe(22)
    expect(state.interviewOverlayFontColor).toBe('#abcdef')
    expect(state.interviewOverlayShowBg).toBe(false)
    expect(state.interviewOverlayMode).toBe('prompt')
    expect(state.interviewOverlayMaxLines).toBe(7)
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayOpacity)).toBe('0.42')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayEnabled)).toBe('1')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFontSize)).toBe('22')
  })

  it('persists initialized main-process style after explicit sync', () => {
    localStorage.setItem(__UI_PREFS_TEST_KEYS.overlayOpacity, '0.42')
    useUiPrefsStore.getState().syncInterviewOverlayPrefs()

    useUiPrefsStore.getState().applyInterviewOverlayState({
      initialized: true,
      enabled: true,
      opacity: 0.7,
      fontSize: 18,
      fontColor: '#123456',
      mode: 'focus',
      focusWidthPct: 88,
      focusHeightPct: 76,
      showBg: true,
      maxLines: 4,
    })

    const state = useUiPrefsStore.getState()
    expect(state.interviewOverlayEnabled).toBe(true)
    expect(state.interviewOverlayOpacity).toBe(0.7)
    expect(state.interviewOverlayFontSize).toBe(18)
    expect(state.interviewOverlayFontColor).toBe('#123456')
    expect(state.interviewOverlayMode).toBe('focus')
    expect(state.interviewOverlayShowBg).toBe(true)
    expect(state.interviewOverlayFocusWidthPct).toBe(88)
    expect(state.interviewOverlayFocusHeightPct).toBe(76)
    expect(state.interviewOverlayMaxLines).toBe(4)
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayOpacity)).toBe('0.7')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFontColor)).toBe('#123456')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayMode)).toBe('focus')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayShowBg)).toBe('1')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFocusWidthPct)).toBe('88')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFocusHeightPct)).toBe('76')
  })

  it('setInterviewOverlayMode persists focus mode and compatibility showBg', () => {
    useUiPrefsStore.getState().setInterviewOverlayMode('focus')

    expect(useUiPrefsStore.getState()).toMatchObject({
      interviewOverlayMode: 'focus',
      interviewOverlayShowBg: true,
    })
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayMode)).toBe('focus')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayShowBg)).toBe('1')
  })

  it('persists custom focus panel dimensions', () => {
    useUiPrefsStore.getState().setInterviewOverlayFocusWidthPct(82)
    useUiPrefsStore.getState().setInterviewOverlayFocusHeightPct(64)

    expect(useUiPrefsStore.getState()).toMatchObject({
      interviewOverlayFocusWidthPct: 82,
      interviewOverlayFocusHeightPct: 64,
    })
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFocusWidthPct)).toBe('82')
    expect(localStorage.getItem(__UI_PREFS_TEST_KEYS.overlayFocusHeightPct)).toBe('64')
  })

  it('persists and clamps answer reading preferences', () => {
    useUiPrefsStore.getState().setAnswerFontSize(9)
    expect(useUiPrefsStore.getState().answerFontSize).toBe(11)
    useUiPrefsStore.getState().setAnswerFontSize(22)
    expect(useUiPrefsStore.getState().answerFontSize).toBe(16)
    useUiPrefsStore.getState().setAnswerFontSize(12)
    expect(useUiPrefsStore.getState().answerFontSize).toBe(12)
    expect(localStorage.getItem('ia_answer_font_size')).toBe('12')

    useUiPrefsStore.getState().setAnswerDensity('comfortable')
    expect(useUiPrefsStore.getState().answerDensity).toBe('comfortable')
    expect(localStorage.getItem('ia_answer_density')).toBe('comfortable')

    useUiPrefsStore.getState().setAnswerFocusOnRecord(false)
    expect(useUiPrefsStore.getState().answerFocusOnRecord).toBe(false)
    expect(localStorage.getItem('ia_answer_focus_on_record')).toBe('0')

    useUiPrefsStore.getState().setAnswerAutoCollapseHistory(false)
    expect(useUiPrefsStore.getState().answerAutoCollapseHistory).toBe(false)
    expect(localStorage.getItem('ia_answer_auto_collapse_history')).toBe('0')
  })
})
