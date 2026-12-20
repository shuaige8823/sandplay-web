import { useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { Network } from '@/network';
import { openResource } from '@/lib/resource';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  ShieldCheck,
  LogIn,
  PackageSearch,
  Users,
  Calendar,
  Megaphone,
  Folder,
  Headset,
  DoorOpen,
  Link as LinkIcon,
  Layers,
  UserCheck,
  PenLine,
  Truck,
  Hash,
  Badge as LucideBadge,
  GraduationCap,
  Receipt,
  Bell,
  BookOpen,
  FileText,
  Download,
  ChevronRight,
  FolderOpen,
} from 'lucide-react-taro';
import type { IconProps } from 'lucide-react-taro';
import { getToken } from '@/lib/auth';

interface Feature {
  icon?: string;
  title: string;
  desc: string;
}

interface ModuleResource {
  id: string;
  title: string;
  kind: 'doc' | 'image' | 'qrcode' | 'text' | 'link';
  category?: string;
  content?: string;
  fileKey?: string;
  url?: string;
  updatedAt?: string;
  /** 上架状态：false = 下架（前台不展示） */
  enabled?: boolean;
}

interface FaqItem {
  q: string;
  a: string;
}

interface ModuleColumn {
  id: string;
  no: string;
  title: string;
  desc: string;
  updatedAt?: string;
  enabled?: boolean;
  body: string[];
  faq: FaqItem[];
  contact?: string;
  resources: ModuleResource[];
}

interface ModuleDetail {
  type: string;
  no: string;
  name: string;
  desc?: string;
  identity: string;
  intro: string[];
  features: Feature[];
  contents: string[];
  notice?: string;
  /** 跑马灯横幅条目（带督门户顶部通知） */
  marquee?: string[];
  /** 重要提醒弹窗内容（非空时进入弹一次） */
  popup?: string;
  cover?: string;
  resources?: ModuleResource[];
  columns?: ModuleColumn[];
  /** 模块最近更新时间（后台保存自动刷新） */
  updatedAt?: string;
}

/* 权益卡图标：icon 字符串 → lucide 组件 */
const FEATURE_ICONS: Record<string, ComponentType<IconProps>> = {
  users: Users,
  calendar: Calendar,
  megaphone: Megaphone,
  folder: Folder,
  headset: Headset,
  'door-open': DoorOpen,
  link: LinkIcon,
  layers: Layers,
  'user-check': UserCheck,
  'pen-line': PenLine,
  truck: Truck,
  hash: Hash,
  badge: LucideBadge,
  'graduation-cap': GraduationCap,
  receipt: Receipt,
  bell: Bell,
  'book-open': BookOpen,
};

const IDENTITY_LABELS: Record<string, string> = {
  sdd: '带督',
  sd: '三导',
  dz: '弟子',
  xy: '学员',
  ds: '导师',
  public: '公共',
};

/** 最近更新时间格式化：列名格式（2026-12）原样返回，ISO 时间转成可读时间 */
const fmtUpdated = (v?: string): string => {
  if (!v) return '';
  if (/^\d{4}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** 空位框架卡：内容未填时展示「待填结构」，杜绝「没有内容/栏目不存在」兜底空页 */
const SkeletonSlotCard = ({ icon, label, hint }: { icon: ReactNode; label: string; hint: string }) => (
  <Card className="bg-white border border-dashed border-[#D8D1C2] rounded-xl">
    <CardContent className="p-6 flex flex-col items-center">
      <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">{icon}</View>
      <Text className="block text-sm font-semibold text-[#57534E]">{label}</Text>
      <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">{hint}</Text>
      <Text className="block text-[11px] text-[#A17521] mt-2">骨架已就绪 · 内容由运营在后台维护</Text>
    </CardContent>
  </Card>
);

const ModulePage = () => {
  const router = useRouter();
  const miniEnv = Taro.getEnv();
  const isMiniApp = miniEnv === Taro.ENV_TYPE.WEAPP || miniEnv === Taro.ENV_TYPE.TT;
  const mType = (router.params?.type as string) || 'sdd';

  const [detail, setDetail] = useState<ModuleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    // 公共模块被直接带参数打开 → 重定向到对应聊天页
    if (mType === 'qa') {
      Taro.redirectTo({ url: '/pages/qa/index' });
      return;
    }
    if (mType === 'xl') {
      Taro.redirectTo({ url: '/pages/psych/index' });
      return;
    }

    const loadDetail = async () => {
      setLoading(true);
      setForbidden(false);
      try {
        const token = getToken();
        const res = await Network.request({
          url: `/api/course/modules/${mType}`,
          header: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        console.log('[module detail]', res.data);
        const data = (res.data as any)?.data;
        setDetail(data ?? null);
        if (data?.name) {
          Taro.setNavigationBarTitle({ title: data.name });
        }
      } catch (err) {
        console.error('[module detail] 加载失败', err);
        const status =
          (err as { statusCode?: number; status?: number })?.statusCode ??
          (err as { status?: number })?.status;
        if (status === 403) {
          setForbidden(true);
        } else {
          Taro.showToast({ title: '加载失败，请重试', icon: 'none' });
        }
      } finally {
        setLoading(false);
      }
    };
    loadDetail();
  }, [mType]);

  /* 重要提醒弹窗（按内容 hash 记忆：内容变化会再次提醒） */
  useEffect(() => {
    if (!detail?.popup) return;
    const hash = String(
      (detail.popup || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
    );
    const key = `module_popup_seen_${hash}`;
    if (Taro.getStorageSync(key)) return;
    Taro.showModal({
      title: '重要提醒',
      content: detail.popup,
      showCancel: false,
      confirmText: '知道了',
      success: () => Taro.setStorageSync(key, '1'),
    });
  }, [detail?.popup]);

  const gotoAuth = () => {
    Taro.navigateTo({ url: '/pages/auth/index' });
  };

  /** 进入栏目详情页（L3） */
  const goColumn = (col: ModuleColumn) => {
    const url = `/pages/column/index?type=${mType}&colId=${encodeURIComponent(col.id)}`;
    console.log('[module] 栏目跳转 ->', url);
    Taro.navigateTo({
      url,
      fail: (err) => {
        console.error('[module] 栏目跳转失败', err);
        Taro.showToast({ title: '栏目页打开失败，请重试', icon: 'none' });
      },
    });
  };

  /* ---------- 资料与物料：文档打开 / 图片预览 ---------- */
  // 文档打开统一走共享工具 openResource（小程序下载+openDocument / H5 新窗口）
  const previewImage = (r: ModuleResource) => {
    const urls = (detail?.resources ?? [])
      .filter((x) => x.kind === 'image' && x.url)
      .map((x) => x.url as string);
    Taro.previewImage({
      current: r.url,
      urls: urls.length ? urls : [r.url as string],
    });
  };

  if (loading) {
    return (
      <View className="min-h-screen bg-[#F7F4EE] px-5 py-6">
        <Skeleton className="h-24 rounded-2xl mb-4" />
        <Skeleton className="h-40 rounded-2xl mb-4" />
        <Skeleton className="h-40 rounded-2xl" />
      </View>
    );
  }

  if (!detail) {
    return (
      <View className="min-h-screen bg-[#F7F4EE] flex items-center justify-center px-5">
        {forbidden ? (
          <View className="flex flex-col items-center">
            <View className="w-16 h-16 rounded-full bg-[#E7E2D8] flex items-center justify-center mb-4">
              <ShieldCheck size={28} color="#78716C" />
            </View>
            <Text className="block text-base font-semibold text-[#1C1917] text-center">
              无权访问该模块
            </Text>
            <Text className="block text-sm text-[#78716C] mt-2 text-center leading-relaxed">
              该模块仅对对应身份开放，{'\n'}请先完成身份验证
            </Text>
            <View
              className="mt-5 rounded-lg bg-[#14532D] px-6 py-3"
              onClick={gotoAuth}
            >
              <View className="flex flex-row items-center">
                <LogIn size={16} color="#FFFFFF" />
                <Text className="block text-sm font-medium text-white ml-2">去验证身份</Text>
              </View>
            </View>
          </View>
        ) : (
          <Text className="block text-sm text-[#78716C]">未找到该模块内容</Text>
        )}
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-[#F7F4EE] pb-10">
      {/* 跑马灯横幅（带督门户顶部通知，后台可维护） */}
      {detail.marquee && detail.marquee.length > 0 && (
        <View className="bg-gradient-to-r from-[#14532D] to-[#166534] px-4 py-3">
          <View className="marquee-wrap">
            <View className="marquee-track">
              {[0, 1].map((dup) => (
                <View key={dup} className="flex flex-row items-center">
                  {(detail.marquee || []).map((txt, i) => (
                    <Text
                      key={i}
                      className="text-xs text-[#D9E3DA] whitespace-nowrap mr-12"
                    >
                      <Text className="text-[#E5C58E] mr-2">●</Text>
                      {txt}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
      {/* 头部：墨绿门廊 */}
      <View className="relative overflow-hidden bg-[#0F3D2E] px-6 pt-7 pb-7">
        <View className="absolute -right-16 -top-20 w-56 h-56 rounded-full border border-[rgba(229,197,142,0.16)]" />
        <View className="absolute -right-4 -top-6 w-32 h-32 rounded-full border border-[rgba(229,197,142,0.12)]" />
        <View className="flex flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-[#C8922B] flex items-center justify-center mr-3">
            <Text className="block font-mono text-lg font-bold text-white">{detail.no || '·'}</Text>
          </View>
          <View className="flex-1">
            <Text className="block text-2xl font-bold tracking-wide text-white">{detail.name}</Text>
            <Text className="block text-xs text-[#C8D6CC] mt-1">
              {IDENTITY_LABELS[detail.identity] || detail.identity}专属空间 · 专属门户
            </Text>
          </View>
        </View>
        {detail.desc ? (
          <Text className="block text-sm leading-relaxed text-[#DCE6DD] mt-4">{detail.desc}</Text>
        ) : null}
        {detail.updatedAt ? (
          <Text className="block text-[11px] text-[#9FB4A8] mt-3">
            最近更新：{fmtUpdated(detail.updatedAt)}
          </Text>
        ) : null}
      </View>

      {/* 介绍 */}
      <View className="px-5 pt-5">
        <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
          <CardContent className="p-5 space-y-3">
            {detail.intro.map((para, i) => (
              <Text key={i} className="block text-sm leading-relaxed text-[#57534E]">
                {para}
              </Text>
            ))}
          </CardContent>
        </Card>
      </View>

      {/* 专属权益 */}
      <View className="px-5 pt-6">
        <Text className="block text-lg font-semibold text-[#14532D] mb-3">专属权益</Text>
        <View className="space-y-3">
          {detail.features.map((f, i) => {
            const FI = (f.icon && FEATURE_ICONS[f.icon]) || BookOpen;
            return (
              <Card key={i} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                <CardContent className="p-4">
                  <View className="flex flex-row items-start">
                    <View className="w-9 h-9 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3 shrink-0">
                      <FI size={18} color="#14532D" />
                    </View>
                    <View className="flex-1">
                      <Text className="block text-sm font-semibold text-[#1C1917]">{f.title}</Text>
                      <Text className="block text-xs leading-relaxed text-[#78716C] mt-1">
                        {f.desc}
                      </Text>
                    </View>
                  </View>
                </CardContent>
              </Card>
            );
          })}
        </View>
      </View>

      {/* 专属内容（编号清单） */}
      <View className="px-5 pt-6">
        <Text className="block text-lg font-semibold text-[#14532D] mb-3">专属内容</Text>
        {detail.contents && detail.contents.length > 0 ? (
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              {detail.contents.map((c, i) => (
                <View key={i}>
                  {i > 0 && <Separator className="my-4 bg-[#E7E2D8]" />}
                  <View className="flex flex-row items-center">
                    <View className="w-6 h-6 rounded-full bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3 shrink-0">
                      <Text className="font-mono text-xs font-bold text-[#C8922B]">
                        {String(i + 1).padStart(2, '0')}
                      </Text>
                    </View>
                    <Text className="block flex-1 text-sm font-medium text-[#1C1917]">{c}</Text>
                  </View>
                </View>
              ))}
            </CardContent>
          </Card>
        ) : (
          <SkeletonSlotCard
            icon={<Layers size={22} color="#A17521" />}
            label="专属内容待添加"
            hint="后台维护后，编号清单将按顺序展示在此处"
          />
        )}
      </View>

      {/* 门户栏目（L3：栏目详情页入口，内容由后台随时更新） */}
      <View className="px-5 pt-6">
        <View className="flex flex-row items-center justify-between mb-1">
          <Text className="block text-lg font-semibold text-[#14532D]">
            {(detail.name || '模块')} · 栏目
          </Text>
          <Text className="block text-[11px] text-[#78716C]">随时更新</Text>
        </View>
        <Text className="block text-xs text-[#78716C] mb-3">
          点击下方栏目卡片进入具体内容（正文 / 问答 / 物料）
        </Text>
        {detail.columns && detail.columns.length > 0 ? (
          <View className="space-y-3">
            {detail.columns.map((col) => (
              <Card
                key={col.id}
                className="bg-white border-[#E7E2D8] rounded-xl shadow-sm"
                hoverClass="bg-[#FAFAFA]"
                onClick={() => goColumn(col)}
              >
                <CardContent className="p-4">
                  <View className="flex flex-row items-center">
                    <View className="w-10 h-10 rounded-xl bg-[#F7EDD8] border border-[#E3D2AC] flex items-center justify-center mr-3 shrink-0">
                      <Text className="block font-mono text-sm font-bold text-[#A17521]">{col.no}</Text>
                    </View>
                    <View className="flex-1">
                      <View className="flex flex-row items-center justify-between">
                        <Text className="block flex-1 text-sm font-semibold text-[#1C1917]">{col.title}</Text>
                        <View className="flex flex-row items-center shrink-0 ml-2">
                          <Text className="block text-xs font-medium text-[#C8922B]">进入</Text>
                          <ChevronRight size={14} color="#C8922B" />
                        </View>
                      </View>
                      <Text className="block text-xs leading-relaxed text-[#78716C] mt-1">{col.desc}</Text>
                      <View className="flex flex-row items-center gap-2 mt-2 flex-wrap">
                        {col.updatedAt && (
                          <Badge className="bg-[#F7F4EE] text-[#78716C] border border-[#E7E2D8]">更新于 {col.updatedAt}</Badge>
                        )}
                        {(col.faq?.length ?? 0) > 0 && (
                          <Badge className="bg-[#F7F4EE] text-[#57534E] border border-[#E7E2D8]">问答 {(col.faq ?? []).length}</Badge>
                        )}
                        {(col.resources?.length ?? 0) > 0 && (
                          <Badge className="bg-[#F7F4EE] text-[#57534E] border border-[#E7E2D8]">物料 {(col.resources ?? []).length}</Badge>
                        )}
                      </View>
                    </View>
                  </View>
                </CardContent>
              </Card>
            ))}
          </View>
        ) : (
          <SkeletonSlotCard
            icon={<Folder size={22} color="#A17521" />}
            label="门户栏目待添加"
            hint="每个栏目对应一个详情页，后台添加后即可进入查看正文 / 问答 / 物料"
          />
        )}
      </View>

      {/* 资料与物料（后台可随时更新；下架资源前台不展示） */}
      <View className="px-5 pt-6">
        <Text className="block text-lg font-semibold text-[#14532D] mb-3">资料与物料</Text>
        {(() => {
          const rOn = (detail.resources ?? []).filter((r) => r.enabled !== false);
          const qrImgs = rOn.filter((r) => r.kind === 'qrcode' && !!r.url);
          const docs = rOn.filter((r) => r.kind === 'doc');
          const imgs = rOn.filter((r) => r.kind === 'image' && !!r.url);
          const links = rOn.filter((r) => r.kind === 'link' && !!r.url);
          const texts = rOn.filter((r) => r.kind === 'text' && !!r.content);
          if (rOn.length === 0) {
            return (
              <SkeletonSlotCard
                icon={<FolderOpen size={22} color="#A17521" />}
                label="资料与物料待添加"
                hint="文档、图片、文字、链接、素材分类归档后将按后台顺序展示"
              />
            );
          }
          return (
            <>
              {qrImgs.length > 0 && (
                <Card className="bg-[#F1EBDD] border-[#E6D9C6] rounded-xl shadow-sm mb-4">
                  <CardContent className="p-4">
                    <Text className="block text-sm font-semibold text-[#1C1917] mb-3">联系方式 · 扫码添加</Text>
                    <View className="flex flex-row flex-wrap gap-3">
                      {qrImgs.map((r) => (
                        <View
                          key={r.id}
                          className="w-32 rounded-lg overflow-hidden bg-white border border-[#E7E2D8]"
                          onClick={() => previewImage(r)}
                        >
                          <Image src={r.url || ''} mode="aspectFill" className="w-full h-32" style={{ backgroundColor: '#fff' }} />
                          <Text className="block text-[11px] text-center text-[#57534E] py-1 truncate">{r.title}</Text>
                        </View>
                      ))}
                    </View>
                    <Text className="block text-[11px] text-[#78716C] mt-3">长按图片可识别二维码 · 图片由后台维护</Text>
                  </CardContent>
                </Card>
              )}
              {(docs.length > 0 || imgs.length > 0 || links.length > 0) && (
                <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-5">
                    {docs.map((r, i) => (
                      <View key={r.id}>
                        {i > 0 && <Separator className="my-3 bg-[#E7E2D8]" />}
                        <View className="flex flex-row items-center justify-between">
                          <View className="flex-1 flex flex-row items-center mr-3">
                            <View className="w-9 h-9 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3 shrink-0">
                              <FileText size={18} color="#14532D" />
                            </View>
                            <View className="flex-1">
                              <Text className="block text-sm font-medium text-[#1C1917]">{r.title}</Text>
                              <Text className="block text-[11px] text-[#78716C] mt-1">文档 · 点击打开查看</Text>
                            </View>
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            {isMiniApp ? (
                              <Button size="sm" className="bg-[#14532D]" onClick={() => openResource(r)}>
                                <Download size={13} color="#FFFFFF" className="mr-1" />
                                <Text className="text-xs text-white">打开</Text>
                              </Button>
                            ) : (
                              // H5：真实链接点击，避免 window.open 被浏览器拦截
                              <a
                                href={r.url ?? '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1"
                              >
                                <Download size={13} color="#FFFFFF" className="mr-1" />
                                <Text className="text-xs text-white">打开</Text>
                              </a>
                            )}
                          </View>
                        </View>
                      </View>
                    ))}
                    {links.length > 0 && (
                      <View className={docs.length ? 'mt-4' : ''}>
                        {docs.length > 0 && <Separator className="mb-4 bg-[#E7E2D8]" />}
                        {links.map((r, i) => (
                          <View key={r.id}>
                            {i > 0 && <Separator className="my-3 bg-[#E7E2D8]" />}
                            <View className="flex flex-row items-center justify-between">
                              <View className="flex-1 flex flex-row items-center mr-3">
                                <View className="w-9 h-9 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3 shrink-0">
                                  <LinkIcon size={18} color="#14532D" />
                                </View>
                                <View className="flex-1">
                                  <Text className="block text-sm font-medium text-[#1C1917]">{r.title}</Text>
                                  <Text className="block text-[11px] text-[#78716C] mt-1 truncate">{r.url}</Text>
                                </View>
                              </View>
                              <View style={{ flexShrink: 0 }}>
                                {isMiniApp ? (
                                  <Button size="sm" className="bg-[#14532D]" onClick={() => openResource(r)}>
                                    <Text className="text-xs text-white">打开链接</Text>
                                  </Button>
                                ) : (
                                  <a
                                    href={r.url ?? '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1"
                                  >
                                    <Text className="text-xs text-white">打开链接</Text>
                                  </a>
                                )}
                              </View>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                    {imgs.length > 0 && (
                      <View className={docs.length || links.length ? 'mt-4' : ''}>
                        {(docs.length > 0 || links.length > 0) && <Separator className="mb-4 bg-[#E7E2D8]" />}
                        <View className="grid grid-cols-2 gap-3">
                          {imgs.map((r) => (
                            <View key={r.id} className="rounded-xl overflow-hidden border border-[#E7E2D8]" onClick={() => previewImage(r)}>
                              <Image
                                src={r.url || ''}
                                mode="aspectFill"
                                className="w-full h-24"
                                style={{ backgroundColor: '#F7F4EE' }}
                              />
                              <View className="bg-white px-2 py-2">
                                <Text className="block text-[11px] text-[#57534E] truncate">{r.title}</Text>
                              </View>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}
                  </CardContent>
                </Card>
              )}
              {texts.length > 0 && (
                <Card className="bg-[#F1EBDD] border-[#E6D9C6] rounded-xl shadow-sm mt-4">
                  <CardContent className="p-4 space-y-3">
                    {texts.map((r) => (
                      <View key={r.id} className="bg-white rounded-lg border border-[#E7E2D8] p-3">
                        {r.title && <Text className="block text-sm font-semibold text-[#1C1917] mb-1">{r.title}</Text>}
                        <Text className="block text-xs leading-relaxed text-[#57534E] whitespace-pre-wrap">{r.content}</Text>
                        {r.updatedAt && (
                          <Text className="block text-[11px] text-[#78716C] mt-2">更新于 {r.updatedAt}</Text>
                        )}
                      </View>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          );
        })()}
      </View>

      {/* 学员 / 弟子专属：快递查询入口（规格 5.3） */}
      {(mType === 'xy' || mType === 'dz') && (
        <View className="px-5 pt-6">
          <Text className="block text-lg font-semibold text-[#14532D] mb-3">快捷服务</Text>
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              <View className="flex flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="block text-sm font-semibold text-[#1C1917]">查询我的快递</Text>
                  <Text className="block text-xs leading-relaxed text-[#78716C] mt-1">
                    输入收件人姓名或快递单号，查看教材、证书等物流进度
                  </Text>
                </View>
                <View className="ml-4 flex-shrink-0">
                  <Button size="sm" className="bg-[#14532D]" onClick={() => Taro.navigateTo({ url: '/pages/express/index' })}>
                    <PackageSearch size={14} color="#FFFFFF" />
                    <Text className="text-white">去查询</Text>
                  </Button>
                </View>
              </View>
            </CardContent>
          </Card>
        </View>
      )}

      {/* 提示 */}
      {detail.notice && (
        <View className="px-5 pt-6">
          <View className="rounded-xl bg-orange-50 border border-orange-200 px-4 py-3">
            <Text className="block text-xs leading-relaxed text-orange-800">{detail.notice}</Text>
          </View>
        </View>
      )}
    </View>
  );
};

export default ModulePage;
