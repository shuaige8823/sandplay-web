import { useEffect, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { Network } from '@/network';
import { openResource } from '@/lib/resource';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { getToken } from '@/lib/auth';
import {
  ArrowLeft,
  FileText,
  Download,
  Link as LinkIcon,
  CircleQuestionMark,
  UserRound,
  Calendar,
  FolderOpen,
} from 'lucide-react-taro';

interface ResourceItem {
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

interface UsageRules {
  copyright?: string;
  editable?: string;
  needReview?: boolean;
}

interface FaqItem {
  q: string;
  a: string;
}

interface ColumnItem {
  id: string;
  no: string;
  title: string;
  desc: string;
  updatedAt?: string;
  enabled?: boolean;
  body: string[];
  faq: FaqItem[];
  contact?: string;
  resources: ResourceItem[];
  usageRules?: UsageRules;
}

interface ColumnDetail {
  type: string;
  name: string;
  columns: ColumnItem[];
}

const ColumnPage = () => {
  const router = useRouter();
  const miniEnv = Taro.getEnv();
  const isMiniApp = miniEnv === Taro.ENV_TYPE.WEAPP || miniEnv === Taro.ENV_TYPE.TT;
  const mType = String(router.params?.type ?? '');
  const colId = String(router.params?.colId ?? '');
  const [loading, setLoading] = useState(true);
  const [column, setColumn] = useState<ColumnItem | null>(null);
  const [moduleName, setModuleName] = useState('');

  useEffect(() => {
    if (!mType || !colId) {
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const token = getToken();
        const res = await Network.request({
          url: `/api/course/modules/${mType}`,
          header: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        console.log('[column] detail res.data =', res.data);
        const data = (res.data as { data?: ColumnDetail })?.data;
        const target = data?.columns?.find((c) => c.id === decodeURIComponent(colId));
        setModuleName(data?.name ?? '');
        setColumn(target ?? null);
      } catch (err) {
        console.error('[column] 加载栏目失败', err);
        const status =
          (err as { statusCode?: number; status?: number })?.statusCode ??
          (err as { status?: number })?.status;
        if (status !== 403) {
          Taro.showToast({ title: '加载失败，请重试', icon: 'none' });
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [mType, colId]);

  const goBack = () => {
    if (Taro.getCurrentPages().length > 1) {
      Taro.navigateBack();
    } else {
      Taro.navigateTo({ url: `/pages/module/index?type=${mType}` });
    }
  };

  /* ---------- 物料：文档打开 / 图片预览 ---------- */
  // 文档打开统一走共享工具 openResource（小程序下载+openDocument / H5 新窗口）
  const previewImage = (r: ResourceItem) => {
    const urls = (column?.resources ?? [])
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

  if (!column) {
    // 栏目骨架空位页：即使内容未填写也展示待填结构，杜绝「栏目不存在」兜底空页
    return (
      <View className="min-h-screen bg-[#F7F4EE] pb-10">
        <View className="bg-[#14532D] px-4 pt-7 pb-6">
          <View className="flex flex-row items-center mb-4">
            <View
              className="w-8 h-8 rounded-lg bg-[#0F3D2E] flex items-center justify-center"
              onClick={goBack}
            >
              <ArrowLeft size={16} color="#FFFFFF" />
            </View>
            <Text className="block text-sm text-[#C8D6CC] ml-3 flex-1">{moduleName || '栏目详情'}</Text>
          </View>
          <View className="flex flex-row items-center mb-2">
            <View className="w-10 h-10 rounded-xl bg-[#C8922B] flex items-center justify-center mr-3 shrink-0">
              <FolderOpen size={18} color="#FFFFFF" />
            </View>
            <Text className="block flex-1 text-xl font-bold text-white leading-snug">栏目骨架已就绪</Text>
          </View>
          <Text className="block text-xs text-[#DCE6DD] leading-relaxed">
            本栏目结构已预留，正文 / 问答 / 物料由运营在后台逐步填写
          </Text>
        </View>

        {/* 待填结构骨架：正文 / 问答 / 物料三个空位区块 */}
        <View className="px-5 pt-5 space-y-4">
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <FileText size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">正文待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              标题与正文内容将在此处按后台填写顺序展示
            </Text>
          </View>
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <FolderOpen size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">物料待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              文档 / 图片 / 文字 / 链接素材将按分类归档展示，可查看、下载、复制取用
            </Text>
          </View>
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <CircleQuestionMark size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">问答待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              高频问答将在此处逐条展示，方便学员快速自助解答
            </Text>
          </View>
          <View className="mt-2"><Button className="bg-[#14532D] w-full" onClick={goBack}>返回模块页</Button></View>
        </View>
      </View>
    );
  }

  // 下架资源前台不展示（后台 enabled=false）
  const rOn = column.resources.filter((r) => r.enabled !== false);
  const docs = rOn.filter((r) => r.kind === 'doc' && !!r.url);
  const imgs = rOn.filter((r) => r.kind === 'image' && !!r.url);
  const qrImgs = rOn.filter((r) => r.kind === 'qrcode' && !!r.url);
  const textLines = rOn.filter((r) => r.kind === 'text' && !!r.content);
  const links = rOn.filter((r) => r.kind === 'link' && !!r.url);
  const CATEGORY_LIST = ['海报', '文案', '话术', '其他素材'];
  // 营销物资库：按分类归档（有分类的资源），无分类的按类型兜底展示
  const byCategory = CATEGORY_LIST.map((cat) => ({
    cat,
    items: rOn.filter(
      (r) => (r.category ?? '其他素材') === cat && r.kind !== 'qrcode',
    ),
  })).filter((g) => g.items.length > 0);
  const hasTyped = docs.length > 0 || imgs.length > 0 || qrImgs.length > 0 || textLines.length > 0 || links.length > 0;
  const copyText = (r: ResourceItem) => {
    Taro.setClipboardData({
      data: r.content || '',
      success: () => Taro.showToast({ title: '文案已复制，可直接粘贴使用', icon: 'success' }),
      fail: () => Taro.showToast({ title: '复制失败，请手动选择文案', icon: 'none' }),
    });
  };

  return (
    <View className="min-h-screen bg-[#F7F4EE] pb-10">
      {/* 头部 */}
      <View className="bg-[#14532D] px-4 pt-7 pb-6">
        <View className="flex flex-row items-center mb-4">
          <View
            className="w-8 h-8 rounded-lg bg-[#0F3D2E] flex items-center justify-center"
            onClick={goBack}
          >
            <ArrowLeft size={16} color="#FFFFFF" />
          </View>
          <Text className="block text-sm text-[#C8D6CC] ml-3 flex-1">{moduleName || '栏目详情'}</Text>
        </View>
        <View className="flex flex-row items-center mb-2">
          <View className="w-10 h-10 rounded-xl bg-[#C8922B] flex items-center justify-center mr-3 shrink-0">
            <Text className="block font-mono text-base font-bold text-white">{column.no}</Text>
          </View>
          <Text className="block flex-1 text-xl font-bold text-white leading-snug">{column.title}</Text>
        </View>
        <Text className="block text-xs text-[#DCE6DD] leading-relaxed">{column.desc}</Text>
        {column.updatedAt && (
          <View className="flex flex-row items-center mt-3">
            <Calendar size={12} color="#C8D6CC" />
            <Text className="block text-[11px] text-[#C8D6CC] ml-1">更新于 {column.updatedAt}</Text>
          </View>
        )}
      </View>

      {/* 正文 */}
      <View className="px-5 pt-5">
        {column.body.filter((p) => String(p ?? '').trim()).length > 0 ? (
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              {column.body
                .map((p) => p.trim())
                .filter(Boolean)
                .map((para, i) =>
                  para.startsWith('## ') ? (
                    <Text key={i} className="block text-base font-bold text-[#1C1917] mt-3 mb-1 first:mt-0">
                      {para.replace(/^##\s*/, '')}
                    </Text>
                  ) : para.startsWith('- ') ? (
                    <View key={i} className="flex flex-row items-start mt-2 first:mt-0">
                      <View className="w-2 h-2 rounded-full bg-[#C8922B] mt-2 mr-2 shrink-0" />
                      <Text className="block flex-1 text-sm leading-relaxed text-[#57534E]">
                        {para.replace(/^-\s*/, '')}
                      </Text>
                    </View>
                  ) : (
                    <Text key={i} className="block text-sm leading-relaxed text-[#57534E] mt-2 first:mt-0">
                      {para}
                    </Text>
                  ),
                )}
            </CardContent>
          </Card>
        ) : (
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <FileText size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">正文待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              正文内容由运营在后台维护，骨架已就绪
            </Text>
          </View>
        )}
      </View>

      {/* 物料：二维码联系方式位 + 分类归档（营销物资库风格） */}
      <View className="px-5 pt-6">
        <View className="flex flex-row items-center mb-3">
          <FileText size={15} color="#14532D" />
          <Text className="block text-lg font-semibold text-[#14532D] ml-2">物料</Text>
        </View>
        {!hasTyped && (
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <FolderOpen size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">物料待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              文档 / 图片 / 文字 / 链接素材将分类归档展示
            </Text>
          </View>
        )}
        {hasTyped && (
          <>

          {/* 二维码联系方式位 */}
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

          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              {/* 有分类：按分类归档展示（海报 / 文案 / 话术 / 其他素材） */}
              {byCategory.length > 0 ? (
                byCategory.map((g) => (
                  <View key={g.cat} className={g.cat !== byCategory[0].cat ? 'mt-5' : ''}>
                    <View className="flex flex-row items-center mb-3">
                      <View className="w-6 h-6 rounded-md bg-[rgba(200,146,43,0.15)] flex items-center justify-center mr-2">
                        <Text className="block text-[11px] font-bold text-[#9C7225]">{g.cat.slice(0, 1)}</Text>
                      </View>
                      <Text className="block text-sm font-semibold text-[#1C1917]">{g.cat}</Text>
                    </View>
                    {g.items.map((r, i) => (
                      <View key={r.id}>
                        {i > 0 && <Separator className="my-3 bg-[#E7E2D8]" />}
                        {r.kind === 'text' ? (
                          <View className="rounded-xl bg-[#F7F4EE] border border-[#E7E2D8] p-4">
                            <View className="flex flex-row items-center justify-between mb-2">
                              <Text className="block text-sm font-semibold text-[#1C1917] flex-1 mr-3">{r.title}</Text>
                              {r.updatedAt && <Text className="block text-[11px] text-[#78716C] shrink-0">{r.updatedAt}</Text>}
                            </View>
                            <Text className="block text-[13px] leading-relaxed text-[#57534E]">{r.content}</Text>
                            <Button size="sm" className="mt-3 bg-[#14532D]" onClick={() => copyText(r)}>
                              <Text className="text-xs text-white">复制文案取用</Text>
                            </Button>
                          </View>
                        ) : r.kind === 'doc' ? (
                          <View className="flex flex-row items-center justify-between">
                            <View className="flex-1 flex flex-row items-center mr-3">
                              <View className="w-9 h-9 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3 shrink-0">
                                <FileText size={18} color="#14532D" />
                              </View>
                              <View className="flex-1">
                                <Text className="block text-sm font-medium text-[#1C1917]">{r.title}</Text>
                                <Text className="block text-[11px] text-[#78716C] mt-1">
                                  文档 · 点击打开{r.updatedAt ? ` · ${r.updatedAt}` : ''}
                                </Text>
                              </View>
                            </View>
                            <View style={{ flexShrink: 0 }}>
                              {isMiniApp ? (
                                <Button size="sm" className="bg-[#14532D]" onClick={() => openResource(r)}>
                                  <Download size={13} color="#FFFFFF" className="mr-1" />
                                  <Text className="text-xs text-white">打开</Text>
                                </Button>
                              ) : (
                                <a href={r.url ?? '#'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1">
                                  <Download size={13} color="#FFFFFF" className="mr-1" />
                                  <Text className="text-xs text-white">打开</Text>
                                </a>
                              )}
                            </View>
                          </View>
                        ) : r.kind === 'link' ? (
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
                                <a href={r.url ?? '#'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1">
                                  <Text className="text-xs text-white">打开链接</Text>
                                </a>
                              )}
                            </View>
                          </View>
                        ) : (
                          <View className="rounded-lg overflow-hidden border border-[#E7E2D8]" onClick={() => previewImage(r)}>
                            <Image src={r.url || ''} mode="aspectFill" className="w-full h-40" style={{ backgroundColor: '#F7F4EE' }} />
                            <View className="bg-white px-3 py-2 flex flex-row items-center justify-between">
                              <Text className="block text-[12px] text-[#57534E] truncate flex-1 mr-2">{r.title}</Text>
                              {r.updatedAt && <Text className="block text-[11px] text-[#78716C] shrink-0">{r.updatedAt}</Text>}
                            </View>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                ))
              ) : (
                <>
                  {textLines.map((r) => (
                    <View key={r.id} className="rounded-xl bg-[#F7F4EE] border border-[#E7E2D8] p-4 mb-3">
                      <Text className="block text-sm font-semibold text-[#1C1917] mb-1">{r.title}</Text>
                      <Text className="block text-[13px] leading-relaxed text-[#57534E]">{r.content}</Text>
                      <Button size="sm" className="mt-3 bg-[#14532D]" onClick={() => copyText(r)}>
                        <Text className="text-xs text-white">复制文案取用</Text>
                      </Button>
                    </View>
                  ))}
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
                            <a href={r.url ?? '#'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1">
                              <Download size={13} color="#FFFFFF" className="mr-1" />
                              <Text className="text-xs text-white">打开</Text>
                            </a>
                          )}
                        </View>
                      </View>
                    </View>
                  ))}
                  {links.length > 0 && (
                    <View className={docs.length || textLines.length ? 'mt-4' : ''}>
                      {(docs.length > 0 || textLines.length > 0) && <Separator className="mb-4 bg-[#E7E2D8]" />}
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
                                <a href={r.url ?? '#'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md bg-[#14532D] px-3 py-1">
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
                    <View className={docs.length || textLines.length || links.length ? 'mt-4' : ''}>
                      {(docs.length > 0 || textLines.length > 0 || links.length > 0) && <Separator className="mb-4 bg-[#E7E2D8]" />}
                      <View className="space-y-3">
                        {imgs.map((r) => (
                          <View key={r.id} className="rounded-xl overflow-hidden border border-[#E7E2D8]" onClick={() => previewImage(r)}>
                            <Image src={r.url || ''} mode="widthFix" className="block w-full" style={{ backgroundColor: '#F7F4EE' }} />
                            <View className="bg-white px-3 py-2">
                              <Text className="block text-xs text-[#57534E]">{r.title}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </>
              )}
            </CardContent>
          </Card>
          </>
        )}
      </View>

      {/* 使用规范（素材版权与使用约定，后台可维护） */}
      {column.usageRules && (column.usageRules.copyright || column.usageRules.editable || column.usageRules.needReview) && (
        <View className="px-5 pt-6">
          <View className="flex flex-row items-center mb-3">
            <FolderOpen size={15} color="#14532D" />
            <Text className="block text-lg font-semibold text-[#14532D] ml-2">使用规范</Text>
          </View>
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              <View className="rounded-xl bg-[#FDF6EC] border border-[#F0DFC0] p-4">
                <Text className="block text-sm font-semibold text-[#8A5A1D] mb-2">素材使用须知</Text>
                {column.usageRules.copyright && (
                  <Text className="block text-[13px] leading-relaxed text-[#6B4B16] mb-2">
                    <Text className="font-semibold">版权与使用范围：</Text>
                    {column.usageRules.copyright}
                  </Text>
                )}
                {column.usageRules.editable && (
                  <Text className="block text-[13px] leading-relaxed text-[#6B4B16] mb-2">
                    <Text className="font-semibold">可改动范围：</Text>
                    {column.usageRules.editable}
                  </Text>
                )}
                {column.usageRules.needReview && (
                  <Text className="block text-[13px] leading-relaxed text-[#6B4B16]">
                    <Text className="font-semibold">发布前审核：</Text>
                    对外发布前需经后台审核确认
                  </Text>
                )}
              </View>
            </CardContent>
          </Card>
        </View>
      )}

      {/* 高频 FAQ */}
      <View className="px-5 pt-6">
        <View className="flex flex-row items-center mb-3">
          <CircleQuestionMark size={15} color="#14532D" />
          <Text className="block text-lg font-semibold text-[#14532D] ml-2">常见问题</Text>
        </View>
        {column.faq.length > 0 ? (
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              {column.faq.map((f, i) => (
                <View key={i}>
                  {i > 0 && <Separator className="my-4 bg-[#E7E2D8]" />}
                  <View className="rounded-xl bg-[#F7F4EE] border border-[#E7E2D8] p-4">
                    <Text className="block text-sm font-semibold text-[#1C1917]">Q：{f.q}</Text>
                    <Text className="block text-sm leading-relaxed text-[#57534E] mt-2">A：{f.a}</Text>
                  </View>
                </View>
              ))}
            </CardContent>
          </Card>
        ) : (
          <View className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <CircleQuestionMark size={20} color="#A17521" />
            </View>
            <Text className="block text-sm font-semibold text-[#57534E]">问答待添加</Text>
            <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 text-center">
              高频问答由运营在后台维护，骨架已就绪
            </Text>
          </View>
        )}
      </View>

      {/* 兜底对接人 */}
      {column.contact && (
        <View className="px-5 pt-6">
          <View className="rounded-xl bg-[#14532D] px-4 py-4 flex flex-row items-center">
            <View className="w-9 h-9 rounded-lg bg-[#0F3D2E] flex items-center justify-center mr-3 shrink-0">
              <UserRound size={17} color="#C8922B" />
            </View>
            <View className="flex-1">
              <Text className="block text-[11px] text-[#C8D6CC]">如有疑问，请联系</Text>
              <Text className="block text-sm font-semibold text-white mt-1">{column.contact}</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

export default ColumnPage;
