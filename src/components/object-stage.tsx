import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Sparkles, House, History, Trash2, Maximize2, ClipboardList } from 'lucide-react-taro'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { StageObject } from '@/lib/stage-objects'

/** 摆台版本：青少年版 / 家庭版 */
type StageVersion = 'teen' | 'family'

interface Snapshot {
  id: string
  version: StageVersion
  savedAt: string
  objects?: StageObject[]
}

const STORAGE_KEY = 'object-stage-histories'

function loadHistories(): Snapshot[] {
  try {
    return (Taro.getStorageSync(STORAGE_KEY) as Snapshot[]) || []
  } catch {
    return []
  }
}

function saveHistories(list: Snapshot[]) {
  try {
    Taro.setStorageSync(STORAGE_KEY, list)
  } catch (err) {
    console.error('[object-stage] 保存历史失败', err)
  }
}

function formatTime(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const VERSION_META: Record<StageVersion, { name: string; desc: string; hint: string }> = {
  teen: {
    name: '青少年版',
    desc: '面向青少年个案',
    hint: '轻松的表达练习，引导青少年借小物件说出当下的感受，不评判、不催促。',
  },
  family: {
    name: '家庭版',
    desc: '面向家庭与成人个案',
    hint: '借小物件表达关系与情绪，适合家庭会谈与成人个案，温和展开对话。',
  },
}

const ObjectStage = () => {
  const [histories, setHistories] = useState<Snapshot[]>(() =>
    loadHistories().filter((h) => Array.isArray(h.objects) && h.objects.length > 0),
  )

  const enterStage = (version: StageVersion) => {
    Taro.navigateTo({ url: `/pages/stage/index?version=${version}` })
  }

  const chooseVersionAndEnter = () => {
    Taro.showActionSheet({
      itemList: ['青少年版', '家庭版'],
      success: (r) => enterStage(r.tapIndex === 1 ? 'family' : 'teen'),
    })
  }

  const openHistory = (h: Snapshot) => {
    Taro.navigateTo({ url: `/pages/stage/index?version=${h.version}&load=${h.id}` })
  }

  const deleteHistory = (id: string) => {
    const next = histories.filter((h) => h.id !== id)
    saveHistories(next)
    setHistories(next)
  }

  return (
    <View className="flex flex-col" style={{ gap: '12px' }}>
      <Card className="bg-white border-[#E7E2D8] rounded-3xl shadow-sm">
        <CardContent className="p-4" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <View className="flex flex-row items-center">
            <ClipboardList size={16} color="#14532D" className="mr-1" />
            <Text className="block text-sm font-semibold text-[#1C1917]">全屏 3D 桌面摆台</Text>
            <Badge className="ml-2 bg-[#C8922B] text-white border-0">NEW</Badge>
          </View>
          <Text className="block text-[12px] leading-relaxed text-[#78716C]">
            木质桌面 · 物件库摆件 · 拖动摆放 · 角色标签与备注 · 撤销重做 · 设置姿态 · 可邀请来访者同屏协同对话
          </Text>
          <Button className="bg-[#C8922B]" onClick={chooseVersionAndEnter}>
            <Maximize2 size={14} color="#FFFFFF" className="mr-1" />
            <Text className="text-xs text-white">直接进入摆台</Text>
          </Button>
        </CardContent>
      </Card>

      {(Object.keys(VERSION_META) as StageVersion[]).map((v) => (
        <Card key={v} className="bg-white border-[#E7E2D8] rounded-3xl shadow-sm">
          <CardContent className="p-4 flex flex-row items-center">
            <View className="w-12 h-12 rounded-2xl bg-[#14532D] flex items-center justify-center" style={{ flexShrink: 0 }}>
              {v === 'teen' ? <Sparkles size={20} color="#E8C84A" /> : <House size={20} color="#E8C84A" />}
            </View>
            <View className="ml-3 flex-1">
              <View className="flex flex-row items-center">
                <Text className="block text-sm font-semibold text-[#1C1917]">{VERSION_META[v].name}</Text>
                <Badge className="ml-2 bg-[#EAF0F7] text-[#4A7BD6] border-0">{VERSION_META[v].desc}</Badge>
              </View>
              <Text className="block text-[11px] leading-relaxed text-[#78716C] mt-1">{VERSION_META[v].hint}</Text>
            </View>
            <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D] ml-2" onClick={() => enterStage(v)}>
              <Text className="text-xs">进入</Text>
            </Button>
          </CardContent>
        </Card>
      ))}

      {/* 历史记录 */}
      <Card className="bg-white border-[#E7E2D8] rounded-3xl shadow-sm">
        <CardContent className="p-4">
          <View className="flex flex-row items-center mb-2">
            <History size={14} color="#14532D" className="mr-1" />
            <Text className="block text-sm font-semibold text-[#1C1917]">历史记录</Text>
            <Text className="ml-2 text-[10px] text-[#78716C]">本机保存，最多 20 条</Text>
          </View>
          {histories.length === 0 ? (
            <View className="py-6 flex flex-col items-center">
              <ClipboardList size={26} color="#CBD5E1" />
              <Text className="block text-xs text-[#78716C] mt-2">还没有已保存的摆放，进入摆台后点「保存」即可回看</Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '8px' }}>
              {histories.map((h) => (
                <View
                  key={h.id}
                  className="rounded-2xl border border-[#E7E2D8] bg-[#FBF8F2] px-3 py-2 flex flex-row items-center"
                >
                  <View className="flex-1" onClick={() => openHistory(h)}>
                    <Text className="block text-xs font-medium text-[#1C1917]">
                      {VERSION_META[h.version]?.name || h.version} · {formatTime(h.savedAt)}
                    </Text>
                    <Text className="block text-[10px] text-[#78716C] mt-1">{h.objects?.length || 0} 个物件 · 点击回看</Text>
                  </View>
                  <Button size="sm" variant="ghost" onClick={() => deleteHistory(h.id)}>
                    <Trash2 size={14} color="#A33B3B" />
                  </Button>
                </View>
              ))}
            </View>
          )}
        </CardContent>
      </Card>
    </View>
  )
}

export default ObjectStage