import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Trash2, Save, Lightbulb } from 'lucide-react-taro';
import { Network } from '@/network';
import { getAdminToken } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

/** 课程资讯知识库条目 */
interface QaKbEntry {
  id: string;
  category: string;
  question: string;
  answer: string;
  updatedAt?: string;
}

const authHeader = () => ({ Authorization: `Bearer ${getAdminToken() || ''}` });

/**
 * 课程资讯知识库管理：
 * FAQ 条目（问题 / 答案 / 分类）维护，问答接口会优先命中的知识库回答。
 */
export default function QaKbEditor() {
  const [entries, setEntries] = useState<QaKbEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ category: '', question: '', answer: '' });

  const load = async () => {
    setLoading(true);
    try {
      const res = await Network.request({ url: '/api/admin/qa-kb', header: authHeader() });
      console.log('[qa-kb] res.data =', res.data);
      const raw = ((res.data as { data?: { groups?: { category: string; items: QaKbEntry[] }[] } })?.data?.groups ?? [])
        .flatMap((g) => g.items ?? []);
      setEntries(raw);
    } catch (err: any) {
      console.error('[qa-kb] 加载失败', err);
      Taro.showToast({ title: err?.message || '加载失败', icon: 'none' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!draft.question.trim() || !draft.answer.trim() || !draft.category.trim()) {
      Taro.showToast({ title: '分类、问题、答案均不能为空', icon: 'none' });
      return;
    }
    setSaving(true);
    try {
      const body = {
        category: draft.category.trim(),
        question: draft.question.trim(),
        answer: draft.answer.trim(),
      };
      const res = editingId
        ? await Network.request({
            url: `/api/admin/qa-kb/${editingId}`,
            method: 'PUT',
            header: authHeader(),
            data: body,
          })
        : await Network.request({ url: '/api/admin/qa-kb', method: 'POST', header: authHeader(), data: body });
      console.log('[qa-kb] save res.data =', res.data);
      setEditingId(null);
      setDraft({ category: '', question: '', answer: '' });
      await load();
      Taro.showToast({ title: '已保存', icon: 'success' });
    } catch (err: any) {
      console.error('[qa-kb] 保存失败', err);
      Taro.showToast({ title: err?.message || '保存失败', icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const res = await Network.request({
        url: `/api/admin/qa-kb/${id}`,
        method: 'DELETE',
        header: authHeader(),
      });
      console.log('[qa-kb] delete res.data =', res.data);
      if (editingId === id) {
        setEditingId(null);
        setDraft({ category: '', question: '', answer: '' });
      }
      await load();
      Taro.showToast({ title: '已删除', icon: 'success' });
    } catch (err: any) {
      console.error('[qa-kb] 删除失败', err);
      Taro.showToast({ title: err?.message || '删除失败', icon: 'none' });
    }
  };

  const startEdit = (e: QaKbEntry) => {
    setEditingId(e.id);
    setDraft({ category: e.category, question: e.question, answer: e.answer });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft({ category: '', question: '', answer: '' });
  };

  const groups = entries.reduce<Record<string, QaKbEntry[]>>((acc, e) => {
    (acc[e.category || '未分类'] = acc[e.category || '未分类'] || []).push(e);
    return acc;
  }, {});

  return (
    <View className="mt-4">
      <View className="rounded-xl bg-[#14532D] px-4 py-3 flex flex-row items-start">
        <Lightbulb size={14} color="#E5C58E" className="mt-1 mr-2" />
        <Text className="block flex-1 text-xs leading-relaxed text-[#D7E3EF]">
          课程资讯·智能体问答知识库：学员提问时优先匹配「问题」关键词，命中直接返回对应答案；未命中则由智能体结合本知识库作答，复杂问题转班主任 / 教务顾问人工对接。文档类资料请在「模块内容 → 课程资讯」中上传。
        </Text>
      </View>

      <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
        <CardContent className="p-4">
          <Text className="block text-sm font-semibold text-[#14532D] mb-1">
            {editingId ? '编辑知识库条目' : '新增知识库条目'}
          </Text>
          <Text className="block text-[11px] text-[#78716C] mb-3">
            分类建议：课程路径 / 报名费用 / 证书与快递 / 学习安排…
          </Text>

          <View className="mb-2">
            <Text className="block text-xs text-[#78716C] mb-1">分类</Text>
            <Input
              placeholder="如：课程路径"
              value={draft.category}
              onInput={(e) => setDraft({ ...draft, category: e.detail.value })}
            />
          </View>
          <View className="mb-2">
            <Text className="block text-xs text-[#78716C] mb-1">问题（命中关键词，越具体越准）</Text>
            <Input
              placeholder="如：怎么报名晓悟见课程"
              value={draft.question}
              onInput={(e) => setDraft({ ...draft, question: e.detail.value })}
            />
          </View>
          <View className="mb-3">
            <Text className="block text-xs text-[#78716C] mb-1">答案（学员看到的回复）</Text>
            <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
              <Textarea
                className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                style={{ width: '100%', minHeight: '70px', backgroundColor: 'transparent' }}
                placeholder="回答内容…"
                value={draft.answer}
                onInput={(e) => setDraft({ ...draft, answer: e.detail.value })}
              />
            </View>
          </View>

          <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
            <View style={{ flex: 1 }}>
              <Button className="w-full bg-[#14532D] text-white rounded-lg" disabled={saving} onClick={submit}>
                <Save size={14} color="#fff" className="mr-1" />
                <Text className="text-xs text-white">{editingId ? '保存修改' : '新增条目'}</Text>
              </Button>
            </View>
            {editingId && (
              <View style={{ flexShrink: 0 }}>
                <Button variant="outline" size="sm" className="border-[#78716C] text-[#57534E]" onClick={cancelEdit}>
                  <Text className="text-xs">取消</Text>
                </Button>
              </View>
            )}
          </View>
        </CardContent>
      </Card>

      <Text className="block text-sm font-semibold text-[#1C1917] mt-4 mb-2">
        已有条目（{entries.length}）
      </Text>

      {loading && <Text className="block text-xs text-[#78716C] py-4 text-center">加载中…</Text>}
      {!loading && entries.length === 0 && (
        <View className="rounded-xl border border-dashed border-[#D8CCB8] bg-[#FDF8F0] px-4 py-6">
          <Text className="block text-xs text-[#8A6D3B] text-center">暂无知识库条目，先新增一条 FAQ 吧。</Text>
        </View>
      )}

      {Object.keys(groups).map((cat) => (
        <View key={cat} className="mb-4">
          <View className="flex flex-row items-center mb-2">
            <Text className="block text-xs font-semibold text-[#C8922B] mr-2">{cat}</Text>
            <View className="flex-1 h-px bg-[#E7E2D8]" />
          </View>
          {groups[cat].map((e) => (
            <Card key={e.id} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm mb-2">
              <CardContent className="p-3">
                <View className="flex flex-row items-center justify-between mb-1">
                  <Text className="block flex-1 text-sm font-medium text-[#1C1917]">{e.question}</Text>
                  <View className="flex flex-row items-center">
                    <Badge
                      className="mr-1 bg-[rgba(20,83,45,0.1)] text-[#14532D] border-0 text-[10px]"
                      onClick={() => startEdit(e)}
                    >
                      编辑
                    </Badge>
                    <Badge
                      className="bg-[rgba(163,59,59,0.1)] text-[#A33B3B] border-0 text-[10px]"
                      onClick={() => remove(e.id)}
                    >
                      <Trash2 size={10} color="#A33B3B" className="mr-1" />
                      删除
                    </Badge>
                  </View>
                </View>
                <Text className="block text-xs leading-relaxed text-[#57534E]">{e.answer}</Text>
                <Text className="block text-[10px] text-[#B6BEC9] mt-1">
                  {e.category} · 更新于 {e.updatedAt ? e.updatedAt.replace('T', ' ').slice(0, 16) : '—'}
                </Text>
              </CardContent>
            </Card>
          ))}
        </View>
      ))}
    </View>
  );
}