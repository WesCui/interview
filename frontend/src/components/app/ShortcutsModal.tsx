import { Sheet, ListGroup, ListRow, Kbd } from '@/components/ui'

interface ShortcutsModalProps {
  open: boolean
  onClose: () => void
}

const SHORTCUT_ITEMS: Array<{ title: string; subtitle: string; keys: string }> = [
  { title: '显示 / 隐藏主窗口', subtitle: '全局快捷键，随时呼出或隐藏', keys: 'Ctrl + B' },
  { title: '切换窗口置顶', subtitle: '保持窗口在面试软件上方', keys: 'Ctrl + Shift + T' },
  { title: '切换鼠标穿透模式', subtitle: '开启后鼠标点击直接穿透到底层窗口', keys: 'Ctrl + Shift + P' },
  { title: '穿透模式下滚动答案', subtitle: '不退出穿透即可上下阅读答案', keys: 'Ctrl + Alt + ↑ / ↓' },
  { title: '重新生成当前答案', subtitle: '对当前问题重新作答', keys: 'Ctrl + Shift + R' },
  { title: '显示 / 隐藏实时转录', subtitle: '实时辅助模式下专注答案区域', keys: 'Ctrl + Shift + J' },
  { title: '模拟练习提交 / 口述', subtitle: '练习答题页快捷操作', keys: 'Ctrl + Enter / Ctrl + M' },
]

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  return (
    <Sheet open={open} onClose={onClose} title="快捷键速查" subtitle="支持在「设置 → 通用」自定义全局快捷键">
      <div className="p-5">
        <ListGroup>
          {SHORTCUT_ITEMS.map((item) => (
            <ListRow
              key={item.title}
              title={item.title}
              subtitle={item.subtitle}
              trailing={<Kbd>{item.keys}</Kbd>}
            />
          ))}
        </ListGroup>
      </div>
    </Sheet>
  )
}
