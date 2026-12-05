import { useEffect, useMemo, useState } from 'react'
import { Check, Clipboard, EyeOff, Play, Smartphone, Wifi } from 'lucide-react'
import QRCode from 'qrcode'
import { api, getErrorMessage } from '@/lib/api'
import { buildApiUrl } from '@/lib/backendUrl'
import { useInterviewStore } from '@/stores/configStore'
import { Button, ListGroup, ListRow, Sheet } from '@/components/ui'

interface DualDeviceModalProps {
  open: boolean
  onClose: () => void
}

export function DualDeviceModal({ open, onClose }: DualDeviceModalProps) {
  const devices = useInterviewStore((s) => s.devices)
  const isRecording = useInterviewStore((s) => s.isRecording)
  const setToastMessage = useInterviewStore((s) => s.setToastMessage)

  const [qrSrc, setQrSrc] = useState<string | null>(null)
  const [networkUrl, setNetworkUrl] = useState<string | null>(null)
  const [lanIp, setLanIp] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loopbackDevices = useMemo(() => devices.filter((d) => d.is_loopback), [devices])
  const defaultDevice = loopbackDevices[0] ?? devices[0] ?? null

  useEffect(() => {
    if (!open) return
    let active = true
    setError(null)
    fetch(buildApiUrl('/api/network-info'))
      .then((r) => r.json())
      .then(async (data) => {
        if (!active || !data?.url) return
        setNetworkUrl(data.url)
        setLanIp(data.ip || null)
        const src = await QRCode.toDataURL(data.url, {
          width: 220,
          margin: 2,
          color: { dark: '#000000', light: '#ffffff' },
        })
        if (active) setQrSrc(src)
      })
      .catch(() => {
        if (active) setError('获取局域网地址失败，请确认后端服务已启动')
      })
    return () => {
      active = false
    }
  }, [open])

  const handleCopyUrl = async () => {
    if (!networkUrl || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(networkUrl)
      setCopied(true)
      setToastMessage('局域网访问链接已复制')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* ignore */
    }
  }

  const handleOneClickStart = async () => {
    setLaunching(true)
    setError(null)
    try {
      if (!isRecording) {
        await api.start(defaultDevice?.id ?? null, null)
      }
      if (window.electronAPI?.hideWindow) {
        await window.electronAPI.hideWindow()
      }
      setToastMessage('已开启双端隐身模式：音频持续在本机采集，请在手机或另一台设备查看答案')
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, '启动失败，请检查音频设备或模型配置'))
    } finally {
      setLaunching(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="局域网双端隐身模式"
      subtitle="物理隔离查看答案，面试电脑不留任何可见窗口"
      widthClass="w-full max-w-[560px]"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-text-muted">
            {window.electronAPI ? '隐藏后可按 Ctrl+B 或点击托盘图标恢复' : '请在另一台设备打开上方链接'}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="plain" size="sm" onClick={onClose}>
              关闭
            </Button>
            <Button
              variant="filled"
              size="sm"
              loading={launching}
              onClick={() => void handleOneClickStart()}
            >
              <Play className="w-3.5 h-3.5" />
              {window.electronAPI ? '一键启动监听并隐藏窗口' : '一键启动监听'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="p-5 space-y-4">
        {/* QR + URL Card */}
        <div className="apple-card p-5 flex flex-col sm:flex-row items-center gap-5">
          <div className="w-[148px] h-[148px] rounded-2xl bg-white p-2 flex items-center justify-center flex-shrink-0 border border-black/[0.06]">
            {qrSrc ? (
              <img src={qrSrc} alt="局域网访问二维码" className="w-full h-full object-contain" />
            ) : (
              <Smartphone className="w-8 h-8 text-text-muted/40" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent-blue">
              <Wifi className="w-3.5 h-3.5" />
              <span>手机 / 平板 / 备用电脑扫码或打开链接</span>
            </div>
            <p className="text-[12px] text-text-secondary leading-relaxed">
              两台设备连接同一 Wi-Fi 后，用另一台设备浏览器打开下方地址（已自动附带安全访问令牌）：
            </p>
            {networkUrl && (
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg bg-apple-fill px-2.5 py-1.5 text-[11px] font-mono text-text-primary select-all">
                  {networkUrl}
                </code>
                <Button variant="tinted" size="sm" onClick={() => void handleCopyUrl()}>
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
                  {copied ? '已复制' : '复制'}
                </Button>
              </div>
            )}
            {lanIp && (
              <p className="text-[11px] text-text-muted">
                当前本机局域网 IP：{lanIp} · 采集设备：{defaultDevice?.name || '默认音频'}
              </p>
            )}
          </div>
        </div>

        {/* 3-step instructions */}
        <ListGroup title="操作步骤">
          <ListRow
            leading={<span className="w-5 h-5 rounded-full bg-accent-blue/12 text-accent-blue text-[11px] font-bold flex items-center justify-center">1</span>}
            title="确保同一局域网"
            subtitle="手机 / 平板 / 备用电脑与当前面试电脑连接同一个 Wi-Fi 或热点（如无法访问，请检查 Windows 防火墙是否放行 18080 端口）。"
          />
          <ListRow
            leading={<span className="w-5 h-5 rounded-full bg-accent-blue/12 text-accent-blue text-[11px] font-bold flex items-center justify-center">2</span>}
            title="另一台设备打开界面"
            subtitle="扫码或复制链接到手机/平板浏览器打开（已适配触屏与安全区）；无需在手机端点击按钮，在电脑直接按 Ctrl + /（多图 Ctrl + Shift + /）即可静默截屏审题并把答案推送到手机。"
          />
          <ListRow
            leading={<EyeOff className="w-4 h-4 text-accent-blue" />}
            title="一键启动并隐藏本机窗口"
            subtitle="点击右下角「一键启动监听并隐藏窗口」，本机仅在后台采集会议声音并推送答案到备用设备，桌面上无任何可见窗口。"
          />
        </ListGroup>

        {error && (
          <div className="rounded-xl bg-accent-red/10 px-4 py-2.5 text-[12px] text-accent-red">
            {error}
          </div>
        )}
      </div>
    </Sheet>
  )
}
