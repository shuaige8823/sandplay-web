import { useEffect, useRef, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useRouter, getEnv, ENV_TYPE, useShareAppMessage } from '@tarojs/taro';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Trash2,
  Eraser,
  Save,
  Boxes,
  MessageCircle,
  Share2,
  UserRound,
  UserRoundPlus,
  X,
  RotateCcw,
  History,
  Hand,
} from 'lucide-react-taro';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import {
  StageObject,
  OBJECT_CATALOG,
  OBJECT_SHAPES,
  SHAPE_NAMES,
  ROLE_OPTIONS,
  objectDataUri,
} from '@/lib/stage-objects';

const isWeapp = getEnv() === ENV_TYPE.WEAPP || getEnv() === ENV_TYPE.TT;

type StageVersion = 'teen' | 'family'
type StageMode = 'alone' | 'waiting' | 'collab'
type Operator = 'counselor' | 'visitor'

interface ChatMsg {
  id: string
  from: Operator
  text: string
  time: string
}

export interface StageSnapshot {
  id: string
  version: StageVersion
  savedAt: string
  objects: StageObject[]
  chat?: ChatMsg[]
}

const STORAGE_KEY = 'object-stage-histories'
const MAX_HISTORIES = 20

const VERSION_NAMES: Record<StageVersion, string> = { teen: '青少年版', family: '家庭版' }

function loadHistories(): StageSnapshot[] {
  try {
    return (Taro.getStorageSync(STORAGE_KEY) as StageSnapshot[]) || []
  } catch {
    return []
  }
}

function saveHistories(list: StageSnapshot[]) {
  try {
    Taro.setStorageSync(STORAGE_KEY, list.slice(0, MAX_HISTORIES))
  } catch (err) {
    console.error('[stage] 保存历史失败', err)
  }
}

function nowTime() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function cloneObjects(list: StageObject[]): StageObject[] {
  return JSON.parse(JSON.stringify(list)) as StageObject[]
}

let instanceSeq = 0
const nextObjectId = () => `o${Date.now()}-${instanceSeq++}`

const StagePage = () => {
  const router = useRouter()
  const [version, setVersion] = useState<StageVersion>(
    router.params?.version === 'family' ? 'family' : 'teen',
  )
  const [mode, setMode] = useState<StageMode>('alone')
  const [operator, setOperator] = useState<Operator>('counselor')
  const [objects, setObjects] = useState<StageObject[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [undoStack, setUndoStack] = useState<StageObject[][]>([])
  const [redoStack, setRedoStack] = useState<StageObject[][]>([])
  const [showLibrary, setShowLibrary] = useState(true)
  const [editing, setEditing] = useState(false) // 编辑/设置面板
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([])
  const [chatInput, setChatInput] = useState('')
  const deskRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null)

  const selected = objects.find((o) => o.id === selectedId) || null

  /* 分享给来访者（小程序：开启转发；H5：复制链接） */
  useShareAppMessage(() => ({
    title: `来和我一起摆摆小物件吧（${VERSION_NAMES[version]}）`,
    path: `/pages/stage/index?version=${version}`,
  }))

  useEffect(() => {
    Taro.createSelectorQuery()
      .select('#stage-desk')
      .boundingClientRect((rect) => {
        const r = Array.isArray(rect) ? rect[0] : rect
        if (r && (r as { width?: number }).width) {
          deskRef.current = { left: r.left, top: r.top, width: r.width, height: r.height }
        }
      })
      .exec()
    // 历史回看：load=历史id → 载入该次摆放
    const loadId = router.params?.load
    if (loadId) {
      const snap = loadHistories().find((h) => h.id === loadId)
      if (snap) {
        setObjects(cloneObjects(snap.objects || []))
        setVersion(snap.version || version)
        setChatMsgs(snap.chat || [])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pushHistory = (next: StageObject[]) => {
    setUndoStack((u) => [...u.slice(-49), cloneObjects(objects)])
    setRedoStack([])
    setObjects(next)
  }

  const undo = () => {
    if (undoStack.length === 0) return
    const prev = undoStack[undoStack.length - 1]
    setRedoStack((r) => [...r.slice(-49), cloneObjects(objects)])
    setUndoStack((u) => u.slice(0, -1))
    setObjects(prev)
  }

  const redo = () => {
    if (redoStack.length === 0) return
    const next = redoStack[redoStack.length - 1]
    setUndoStack((u) => [...u.slice(-49), cloneObjects(objects)])
    setRedoStack((r) => r.slice(0, -1))
    setObjects(next)
  }

  const addObject = (catalogId: string, x: number, y: number) => {
    const obj: StageObject = {
      id: nextObjectId(),
      catalogId,
      x,
      y,
      tilt: 0,
      rotate: 0,
      scale: 1,
      width: 1,
      depth: 1,
    }
    pushHistory([...objects, obj])
    setSelectedId(obj.id)
  }

  const removeObject = (id: string) => {
    pushHistory(objects.filter((o) => o.id !== id))
    setSelectedId(null)
    setEditing(false)
  }

  const clearDesk = () => {
    if (objects.length === 0) return
    Taro.showModal({
      title: '清空桌面',
      content: '将移除桌面上所有物件，确认继续？',
      confirmColor: '#A33B3B',
      success: (r) => {
        if (!r.confirm) return
        pushHistory([])
        setSelectedId(null)
        setEditing(false)
      },
    })
  }

  /* ---------- 拖动（选中物件 / 添加新物件） ---------- */
  const dragStart = useRef<{ id: string; startX: number; startY: number; ox: number; oy: number; moved: boolean } | null>(null)

  const locateDesk = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const rect = deskRef.current
    if (!rect || rect.width <= 0 || rect.height <= 0) return null
    const x = Math.min(98, Math.max(2, ((clientX - rect.left) / rect.width) * 100))
    const y = Math.min(96, Math.max(4, ((clientY - rect.top) / rect.height) * 100))
    return { x, y }
  }

  const onObjectTouchStart = (e: any, id: string) => {
    if (mode === 'collab' && operator === 'visitor') {
      Taro.showToast({ title: '当前为来访者操作', icon: 'none' })
      return
    }
    const t = e.touches?.[0]
    if (!t) return
    const obj = objects.find((o) => o.id === id)
    if (!obj) return
    setSelectedId(id)
    dragStart.current = { id, startX: t.clientX, startY: t.clientY, ox: obj.x, oy: obj.y, moved: false }
  }

  const onDeskTouchMove = (e: any) => {
    const ds = dragStart.current
    if (!ds) return
    const t = e.touches?.[0]
    if (!t) return
    const pos = locateDesk(t.clientX, t.clientY)
    if (!pos) return
    if (Math.abs(t.clientX - ds.startX) + Math.abs(t.clientY - ds.startY) > 3) ds.moved = true
    setObjects((prev) => prev.map((o) => (o.id === ds.id ? { ...o, x: pos.x, y: pos.y } : o)))
  }

  const onDeskTouchEnd = () => {
    const ds = dragStart.current
    if (!ds) return
    dragStart.current = null
    if (ds.moved) {
      setUndoStack((u) => [...u.slice(-49), cloneObjects(objects)])
      setRedoStack([])
    }
  }

  /* 物件库存货区点击 → 放入桌面中央附近 */
  const addFromLibrary = (catalogId: string) => {
    if (mode === 'collab' && operator === 'visitor') {
      Taro.showToast({ title: '当前为来访者操作', icon: 'none' })
      return
    }
    addObject(catalogId, 50 + Math.round(Math.random() * 20 - 10), 50 + Math.round(Math.random() * 16 - 8))
  }

  /* ---------- 编辑/设置：角色 · 备注 · 姿态参数 ---------- */
  const patchSelected = (patch: Partial<StageObject>) => {
    setObjects((prev) => prev.map((o) => (o.id === selectedId ? { ...o, ...patch } : o)))
  }

  const applySettings = () => {
    if (!selected) return
    pushHistory(objects)
    setEditing(false)
  }

  const restoreDefaults = () => {
    if (!selected) return
    const rest: StageObject = { ...selected, tilt: 0, rotate: 0, scale: 1, width: 1, depth: 1 }
    setObjects((prev) => prev.map((o) => (o.id === selected?.id ? rest : o)))
  }

  /* ---------- 保存 / 历史 ---------- */
  const saveSnapshot = () => {
    const snap: StageSnapshot = {
      id: `hs-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      version,
      savedAt: new Date().toISOString(),
      objects: cloneObjects(objects),
      chat: chatMsgs.length ? chatMsgs : undefined,
    }
    saveHistories([snap, ...loadHistories()])
    Taro.showToast({ title: '摆放已保存，可在历史记录回看', icon: 'success' })
  }

  /* ---------- 协同：邀请 / 操作方 / 对话 ---------- */
  const inviteVisitor = () => {
    if (isWeapp) {
      Taro.showShareMenu({ withShareTicket: true })
    }
    setMode('waiting')
    Taro.showToast({
      title: isWeapp ? '已开启转发，邀请来访者点开进入' : '请把链接发给来访者（H5 演示）',
      icon: 'none',
      duration: 2400,
    })
  }

  const finishStage = () => {
    setMode('alone')
    setOperator('counselor')
    Taro.showToast({ title: '已结束本次协同', icon: 'none' })
  }

  const sendChat = () => {
    const text = chatInput.trim()
    if (!text) return
    setChatMsgs((m) => [...m, { id: `m-${Date.now()}-${Math.random()}`, from: operator, text, time: nowTime() }])
    setChatInput('')
  }

  const copyShare = () => {
    try {
      Taro.setClipboardData({ data: `${(globalThis as any).location?.href || ''}` })
    } catch {
      Taro.showToast({ title: '请使用右上角转发', icon: 'none' })
    }
  }

  const safeBottom = (Taro.getSystemInfoSync() as any).safeArea?.bottom ? 16 : 40

  return (
    <View className="min-h-screen bg-[#EFE7DA] flex flex-col">
      {/* 顶栏（全屏自绘） */}
      <View
        className="bg-[#14532D] px-3 flex flex-row items-center"
        style={{ paddingTop: `${(Taro.getSystemInfoSync() as any).statusBarHeight || 20}px`, paddingBottom: '10px' }}
      >
        <Button size="sm" variant="ghost" onClick={() => Taro.navigateBack()}>
          <ArrowLeft size={18} color="#FFFFFF" />
        </Button>
        <View className="flex-1 flex flex-row items-center justify-center">
          <Hand size={14} color="#C8922B" className="mr-1" />
          <Text className="block text-sm font-semibold text-white">小物件摆台 · {VERSION_NAMES[version]}</Text>
        </View>
        <Button size="sm" variant="ghost" onClick={() => setChatOpen(true)}>
          <MessageCircle size={16} color="#FFFFFF" />
        </Button>
      </View>

      {/* 协同模式栏 */}
      <View className="mx-3 mt-3 rounded-xl bg-white border border-[#E7E2D8] px-3 py-2">
        {mode === 'alone' && (
          <View className="flex flex-row items-center justify-between">
            <View className="flex flex-row items-center">
              <UserRound size={13} color="#14532D" className="mr-1" />
              <Text className="block text-xs text-[#57534E]">咨询师单独使用中</Text>
            </View>
            <View className="flex flex-row items-center" style={{ gap: '8px' }}>
              {!isWeapp && (
                <Button size="sm" variant="ghost" onClick={copyShare}>
                  <Share2 size={13} color="#14532D" className="mr-1" />
                  <Text className="text-xs">复制链接</Text>
                </Button>
              )}
              <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={inviteVisitor}>
                <UserRoundPlus size={13} color="#14532D" className="mr-1" />
                <Text className="text-xs">邀请来访者</Text>
              </Button>
            </View>
          </View>
        )}
        {mode === 'waiting' && (
          <View className="flex flex-row items-center justify-between">
            <View className="flex flex-row items-center">
              <View className="w-2 h-2 rounded-full bg-[#C8922B] mr-2" style={{ animation: 'pulse 1.6s infinite' }} />
              <Text className="block text-xs text-[#57534E]">等待来访者进入（已开启转发）…</Text>
            </View>
            <Button size="sm" className="bg-[#14532D]" onClick={() => setMode('collab')}>
              <Text className="text-xs text-white">来访者已加入</Text>
            </Button>
          </View>
        )}
        {mode === 'collab' && (
          <View className="flex flex-row items-center justify-between">
            <View className="flex flex-row items-center">
              <Share2 size={13} color="#5E9B62" className="mr-1" />
              <Text className="block text-xs text-[#57534E]">共享屏幕 · 可对话沟通</Text>
            </View>
            <View className="flex flex-row items-center" style={{ gap: '6px' }}>
              <Button
                size="sm"
                variant="outline"
                className={operator === 'counselor' ? 'border-[#C8922B] text-[#9C7225]' : 'border-[#14532D] text-[#14532D]'}
                onClick={() => setOperator('counselor')}
              >
                <Text className="text-xs">{operator === 'counselor' ? '咨询师操作中' : '咨询师操作'}</Text>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className={operator === 'visitor' ? 'border-[#C8922B] text-[#9C7225]' : 'border-[#14532D] text-[#14532D]'}
                onClick={() => setOperator('visitor')}
              >
                <Text className="text-xs">{operator === 'visitor' ? '来访者操作中' : '来访者操作'}</Text>
              </Button>
              <Button size="sm" variant="ghost" onClick={finishStage}>
                <X size={14} color="#A33B3B" />
              </Button>
            </View>
          </View>
        )}
      </View>

      {/* 3D 木质桌面 */}
      <View className="mx-3 mt-3" style={{ perspective: '1200px' }}>
        <View
          id="stage-desk"
          className="relative"
          style={{
            height: '58vh',
            minHeight: '330px',
            transformStyle: 'preserve-3d',
            transform: 'rotateX(54deg)',
            background: 'linear-gradient(160deg, #6B5238 0%, #5A4939 55%, #463526 100%)',
            boxShadow: 'inset 0 0 70px rgba(20,12,4,0.35), 0 18px 32px rgba(40,25,10,0.35)',
            backgroundImage:
              'repeating-linear-gradient(88deg, rgba(255,235,200,0.03) 0 2px, transparent 2px 40px), radial-gradient(ellipse at 50% 35%, rgba(255,235,200,0.16), transparent 65%), linear-gradient(160deg, #6B5238 0%, #5A4939 55%, #463526 100%)',
            borderRadius: '20px',
            border: '10px solid #35261A',
            overflow: 'hidden',
          }}
          onTouchMove={onDeskTouchMove}
          onTouchEnd={onDeskTouchEnd}
          onClick={() => {
            setSelectedId(null)
            setEditing(false)
          }}
        >
          {/* 桌面木纹高光 */}
          <View className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 38%, rgba(255,235,200,0.22), transparent 62%)' }} />

          {/* 台面物件 */}
          {objects.map((o) => {
            const uri = objectDataUri(o.catalogId)
            const isSel = selectedId === o.id
            const sx = o.scale * o.width
            const sy = o.scale * o.depth
            return (
              <View
                key={o.id}
                className="absolute"
                style={{
                  left: `${o.x}%`,
                  top: `${o.y}%`,
                  width: '84px',
                  height: '96px',
                  transform: `translate(-50%, -50%) rotateX(-54deg) rotateZ(${o.rotate}deg) rotateX(${o.tilt}deg) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`,
                  transformStyle: 'preserve-3d',
                  filter: isSel ? 'drop-shadow(0 0 8px rgba(13,42,71,0.75))' : undefined,
                }}
                onTouchStart={(e) => onObjectTouchStart(e, o.id)}
                onTouchMove={(e) => {
                  if (isWeapp) return
                  onDeskTouchMove(e)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedId(o.id)
                  setEditing(false)
                }}
              >
                {/* 角色标签 */}
                {o.role && (
                  <View
                    className="absolute left-1/2 rounded-full px-2 py-1"
                    style={{ top: '-22px', transform: 'translateX(-50%)', backgroundColor: '#14532D', zIndex: 5 }}
                  >
                    <Text className="block text-[10px] text-white whitespace-nowrap">{o.role}</Text>
                  </View>
                )}
                {/* 物件本体 */}
                <View className="w-full h-full" style={{ transform: 'rotateZ(0deg)' }}>
                  <Image src={uri} mode="widthFix" className="block w-full" style={{ boxShadow: '0 22px 16px -12px rgba(40,22,6,0.5)' }} />
                </View>
                {/* 选中框 */}
                {isSel && (
                  <View
                    className="absolute rounded-full border-2 border-white"
                    style={{ left: '6%', right: '6%', bottom: '-10px', height: '16px', opacity: 0.9 }}
                  />
                )}
              </View>
            )
          })}

          {/* 空态 */}
          {objects.length === 0 && (
            <View className="absolute inset-0 flex items-center justify-center">
              <View className="bg-[rgba(0,0,0,0.15)] rounded-2xl px-5 py-3">
                <Text className="block text-sm text-white">从下方物件库点选，摆放到桌面上</Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* 操作栏（撤销/重做/编辑/删除/清空/保存） */}
      <View className="mx-3 mt-3">
        <View className="rounded-xl bg-white border border-[#E7E2D8] px-2 py-2 flex flex-row items-center" style={{ gap: '6px' }}>
          <Button size="sm" variant="ghost" onClick={undo} disabled={undoStack.length === 0}>
            <Undo2 size={15} color="#14532D" />
          </Button>
          <Button size="sm" variant="ghost" onClick={redo} disabled={redoStack.length === 0}>
            <Redo2 size={15} color="#14532D" />
          </Button>
          <Separator className="h-5 bg-[#E7E2D8]" orientation="vertical" />
          <Button
            size="sm"
            variant={selected ? 'outline' : 'ghost'}
            className={selected ? 'border-[#14532D] text-[#14532D]' : ''}
            disabled={!selected}
            onClick={() => setEditing(!editing)}
          >
            <RotateCcw size={14} color="#14532D" className="mr-1" />
            <Text className="text-xs">编辑</Text>
          </Button>
          <Button size="sm" variant="ghost" disabled={!selected} onClick={() => selected && removeObject(selected.id)}>
            <Trash2 size={14} color="#A33B3B" />
          </Button>
          <Button size="sm" variant="ghost" onClick={clearDesk} disabled={objects.length === 0}>
            <Eraser size={14} color="#A33B3B" />
          </Button>
          <View className="flex-1" />
          <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D] px-2" onClick={() => setShowLibrary(!showLibrary)}>
            <Boxes size={15} color="#14532D" />
          </Button>
          <Button size="sm" className="bg-[#C8922B] px-2" onClick={saveSnapshot}>
            <Save size={15} color="#FFFFFF" />
          </Button>
        </View>
      </View>

      {/* 编辑/设置面板 */}
      <Dialog open={editing} onOpenChange={(v) => setEditing(v)}>
        {selected && (
          <DialogContent
            className="rounded-3xl border-0 p-0 bg-[#FDF9F3]"
            closeClassName="hidden"
            style={{ maxHeight: '86vh', overflowY: 'auto' }}
          >
          <View className="p-5" style={{ paddingBottom: safeBottom }}>
            <View className="flex flex-row items-center justify-between mb-3">
              <View className="flex flex-row items-center">
                <Image src={objectDataUri(selected.catalogId)} mode="widthFix" className="block w-10" />
                <View className="ml-3">
                  <Text className="block text-sm font-semibold text-[#1C1917]">{selected.catalogId} · 编辑与设置</Text>
                  <Text className="block text-[11px] text-[#78716C] mt-1">拖动桌面上物件调整位置</Text>
                </View>
              </View>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                <X size={16} color="#78716C" />
              </Button>
            </View>

            {/* 角色标签 */}
            <View>
              <Text className="block text-xs font-medium text-[#1C1917] mb-2">角色标签（可切换）</Text>
              <View className="flex flex-row flex-wrap" style={{ gap: '8px' }}>
                {ROLE_OPTIONS.map((r) => (
                  <Badge
                    key={r}
                    className={`border ${selected.role === r ? 'bg-[#C8922B] text-white border-[#C8922B]' : 'bg-white text-[#57534E] border-[#E7E2D8]'}`}
                    onClick={() => patchSelected({ role: selected.role === r ? undefined : r })}
                  >
                    {r}
                  </Badge>
                ))}
                {selected.role && !ROLE_OPTIONS.includes(selected.role) && (
                  <Badge className="bg-[#C8922B] text-white border-[#C8922B]" onClick={() => patchSelected({ role: undefined })}>
                    {selected.role} ×
                  </Badge>
                )}
              </View>
              {!selected.role && (
                <View className="mt-2">
                  <Input
                    placeholder="或输入自定义角色（如：我）"
                    value={selected.role ?? ''}
                    onInput={(e) => patchSelected({ role: e.detail.value })}
                  />
                </View>
              )}
            </View>

            <Separator className="my-4 bg-[#E9E0D0]" />

            {/* 备注 */}
            <View>
              <Text className="block text-xs font-medium text-[#1C1917] mb-2">备注（它是什么？）</Text>
              <View className="bg-white rounded-xl border border-[#E7E2D8] px-3 py-2">
                <Textarea
                  className="w-full bg-transparent border-0 shadow-none text-[13px] leading-relaxed text-[#1C1917] h-auto"
                  style={{ width: '100%', minHeight: '52px', backgroundColor: 'transparent' }}
                  placeholder="如：另一半 / 孩子成绩 / 长辈……"
                  value={selected.note ?? ''}
                  onInput={(e) => patchSelected({ note: e.detail.value })}
                />
              </View>
            </View>

            <Separator className="my-4 bg-[#E9E0D0]" />

            {/* 姿态参数 */}
            <Text className="block text-xs font-medium text-[#1C1917] mb-1">姿态设置</Text>
            <SliderRow label="俯仰角" value={selected.tilt} min={-60} max={60} step={1} format={(v) => `${v}°`} onChange={(v) => patchSelected({ tilt: v })} />
            <SliderRow label="旋转" value={selected.rotate} min={0} max={360} step={5} format={(v) => `${v}°`} onChange={(v) => patchSelected({ rotate: v })} />
            <SliderRow label="缩放" value={selected.scale} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => patchSelected({ scale: v })} />
            <SliderRow label="宽度" value={selected.width} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => patchSelected({ width: v })} />
            <SliderRow label="深度" value={selected.depth} min={0.5} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => patchSelected({ depth: v })} />

            <View className="flex flex-row items-center justify-between mt-4" style={{ gap: '10px' }}>
              <Button size="sm" variant="outline" className="border-[#78716C] text-[#78716C]" onClick={restoreDefaults}>
                <RotateCcw size={13} color="#78716C" className="mr-1" />
                <Text className="text-xs">恢复默认</Text>
              </Button>
              <View className="flex flex-row items-center" style={{ gap: '10px' }}>
                <Button size="sm" variant="ghost" onClick={() => selected && removeObject(selected.id)}>
                  <Trash2 size={14} color="#A33B3B" />
                  <Text className="ml-1 text-xs text-[#A33B3B]">删除</Text>
                </Button>
                <Button size="sm" className="bg-[#14532D]" onClick={applySettings}>
                  <Text className="text-xs text-white">保存设置</Text>
                </Button>
              </View>
            </View>
          </View>
          </DialogContent>
        )}
      </Dialog>

      {/* 协同会话（对话沟通） */}
      <Dialog open={chatOpen} onOpenChange={(v) => setChatOpen(v)}>
        <DialogContent
          className="rounded-3xl border-0 p-0 bg-white"
          closeClassName="hidden"
          style={{ height: '62vh', maxHeight: '62vh', overflowY: 'auto' }}
        >
        <View className="bg-white flex flex-col" style={{ height: '100%', paddingBottom: safeBottom }}>
          <View className="px-5 py-4 flex flex-row items-center justify-between border-b border-[#E7E2D8]">
            <View className="flex flex-row items-center">
              <MessageCircle size={15} color="#14532D" className="mr-2" />
              <Text className="block text-sm font-semibold text-[#1C1917]">双人会话</Text>
            </View>
            <Button size="sm" variant="ghost" onClick={() => setChatOpen(false)}>
              <X size={16} color="#78716C" />
            </Button>
          </View>

          <View className="flex-1 px-4 py-3 overflow-hidden" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {chatMsgs.length === 0 && (
              <Text className="block text-center text-xs text-[#78716C] py-8">
                摆放过程中随时对话沟通（同屏会话，本机保存）
              </Text>
            )}
            {chatMsgs.map((m) => (
              <View
                key={m.id}
                className={`max-w-[78%] rounded-2xl px-3 py-2 ${m.from === 'counselor' ? 'self-start bg-[#EAF0F7]' : 'self-end bg-[#F6E8D8]'}`}
                style={{ alignSelf: m.from === 'counselor' ? 'flex-start' : 'flex-end' }}
              >
                <Text className={`block text-[10px] mb-1 ${m.from === 'counselor' ? 'text-[#4A7BD6]' : 'text-[#9C7225]'}`}>
                  {m.from === 'counselor' ? '咨询师' : '来访者'} · {m.time}
                </Text>
                <Text className="block text-[13px] leading-relaxed text-[#1C1917]">{m.text}</Text>
              </View>
            ))}
          </View>

          <View className="px-3 pb-3 flex flex-row items-center" style={{ gap: '8px' }}>
            <View className="flex-1 bg-[#F7F4EE] rounded-2xl px-3 py-2">
              <Input
                style={{ width: '100%', fontSize: '14px', backgroundColor: 'transparent' }}
                placeholder="说点什么…"
                value={chatInput}
                onInput={(e) => setChatInput(e.detail.value)}
                onConfirm={sendChat}
              />
            </View>
            <View style={{ flexShrink: 0 }}>
              <Button size="sm" className="bg-[#C8922B]" onClick={sendChat}>
                <Text className="text-xs text-white">发送</Text>
              </Button>
            </View>
          </View>
        </View>
        </DialogContent>
      </Dialog>

      {/* 物件库抽屉 */}
      {showLibrary && (
        <View className="flex-1 mt-3 mx-3 mb-2 overflow-hidden rounded-t-2xl bg-[#FFFDF8] border border-[#E7E2D8]">
          <View className="px-4 py-2 flex flex-row items-center justify-between bg-[#F7F2E9]">
            <View className="flex flex-row items-center">
              <Boxes size={14} color="#14532D" className="mr-1" />
              <Text className="block text-xs font-semibold text-[#14532D]">物件库（点选摆放 · 编号即颜色）</Text>
            </View>
            <Button size="sm" variant="ghost" onClick={() => setShowLibrary(false)}>
              <Text className="text-xs text-[#78716C]">收起</Text>
            </Button>
          </View>
          <View className="px-3 py-2" style={{ maxHeight: '30vh', overflowY: 'auto' }}>
            {OBJECT_SHAPES.map((shape) => (
              <View key={shape}>
                <Text className="block text-[10px] text-[#78716C] mb-1 mt-1">{SHAPE_NAMES[shape]}</Text>
                <View className="flex flex-row" style={{ gap: '6px' }}>
                  {OBJECT_CATALOG.filter((c) => c.shape === shape).map((item) => (
                    <View
                      key={item.id}
                      className="flex-1 rounded-xl border border-[#E7E2D8] bg-white py-1 flex flex-col items-center"
                      onClick={() => addFromLibrary(item.id)}
                    >
                      <Image src={objectDataUri(item.id)} mode="widthFix" className="block w-8" />
                      <Text className="block text-[9px] text-[#78716C] mt-1">{item.id}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
      {!showLibrary && (
        <View className="mx-3 mt-3">
          <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => setShowLibrary(true)}>
            <Boxes size={14} color="#14532D" className="mr-1" />
            <Text className="text-xs">打开物件库</Text>
          </Button>
        </View>
      )}

      {/* 历史入口提示 */}
      <View className="mx-3 pb-4 flex flex-row items-center justify-center">
        <History size={12} color="#78716C" className="mr-1" />
        <Text className="block text-[11px] text-[#78716C]">保存后可从摆台首页「历史记录」回看</Text>
      </View>
    </View>
  )
}

/** 设置面板滑杆行 */
function SliderRow({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format?: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <View className="flex flex-row items-center py-2">
      <Text className="block w-14 shrink-0 text-xs text-[#78716C]">{label}</Text>
      <View className="flex-1">
        <Slider value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0] ?? min)} />
      </View>
      <Text className="block w-12 shrink-0 text-right text-xs font-medium text-[#1C1917]">{format ? format(value) : value}</Text>
    </View>
  )
}

export default StagePage
