import { useCallback, useState } from 'react';
import type { ComponentType } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { Network } from '@/network';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Crown,
  Compass,
  Users,
  GraduationCap,
  Award,
  Brain,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  LogIn,
  MessageCircle,
  Heart,
  Sparkles,
  Boxes,
} from 'lucide-react-taro';
import type { IconProps } from 'lucide-react-taro';
import { getToken, getStoredIdentity, clearAuth, type StoredIdentity } from '@/lib/auth';
import { IS_H5_ENV } from '@/presets/env';

/* 模块图标映射 */
const MODULE_ICONS: Record<string, ComponentType<IconProps>> = {
  sdd: Crown,
  sd: Compass,
  dz: Users,
  xy: GraduationCap,
  ds: Award,
  qa: MessageCircle,
  xl: Heart,
};

/* 身份展示名（用于登录后的身份徽章） */
const IDENTITY_NAMES: Record<string, string> = {
  sdd: '带督',
  sd: '三导',
  dz: '弟子',
  xy: '学员',
  ds: '导师',
};

interface ModuleItem {
  type: string;
  no?: string;
  name: string;
  desc: string;
  path: string;
  isChat?: boolean;
  cover?: string;
  access?: string[];
}

interface ModuleListResp {
  status?: string;
  data?: { list?: ModuleItem[]; identity?: string | null };
}

/** 模块卡顶部的「门廊」色带：墨绿全家桶，卡片统一而不单调 */
const BAND_STYLE: Record<string, string> = {
  sdd: 'linear-gradient(135deg, #166534 0%, #0F3D2E 100%)',
  sd: 'linear-gradient(135deg, #1B5F4B 0%, #0F3D2E 100%)',
  dz: 'linear-gradient(135deg, #235C44 0%, #123C2E 100%)',
  xy: 'linear-gradient(135deg, #2D5A49 0%, #1D3B32 100%)',
  ds: 'linear-gradient(135deg, #1C5744 0%, #123D33 100%)',
  qa: 'linear-gradient(135deg, #166534 0%, #0F3D2E 100%)',
  xl: 'linear-gradient(135deg, #4C3A66 0%, #2E2342 100%)',
};

const IndexPage = () => {
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState<StoredIdentity | null>(() => getStoredIdentity());

  const loadModules = useCallback(async () => {
    setLoading(true);
    try {
      const token = getToken();
      const res = await Network.request({
        url: '/api/course/modules',
        header: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const body = res.data as ModuleListResp;
      setModules(body?.data?.list ?? []);
      setIdentity(getStoredIdentity());
    } catch (err) {
      console.error('[modules] 加载失败', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // 页面每次展示时都重新拉取模块：登录/切换身份返回首页后无需手动刷新
  useDidShow(() => {
    loadModules();
  });

  const onEnter = (item: ModuleItem) => {
    Taro.navigateTo({ url: item.isChat ? item.path : `${item.path}?type=${item.type}` });
  };

  const gotoAuth = () => {
    Taro.navigateTo({ url: '/pages/auth/index' });
  };

  const switchIdentity = () => {
    clearAuth();
    setIdentity(null);
    Taro.navigateTo({ url: '/pages/auth/index' });
  };

  /** 小物件摆台（H5 独立页；需先登录） */
  const goSandplay = () => {
    Taro.navigateTo({ url: '/pages/sandplay/index' });
  };

  /* 公开模块（无需验证）：课程资讯 qa、树洞聊天 xl */
  const publicModules = modules.filter((m) => !m.access || m.access.length === 0);
  /* 专属模块（登录后按身份展示） */
  const identityModules = modules.filter((m) => m.access && m.access.length > 0);

  const renderModuleCard = (item: ModuleItem, idx: number, variant: 'public' | 'identity') => {
    const Icon = MODULE_ICONS[item.type] ?? BookOpen;
    const number = item.no ?? String(idx + 1).padStart(2, '0');
    return (
      <View
        key={item.type}
        className="rounded-3xl overflow-hidden bg-white border border-[#E7E2D8] shadow-sm"
        onClick={() => onEnter(item)}
      >
        <View
          className="relative h-24 px-4 pt-4 overflow-hidden"
          style={{ backgroundImage: BAND_STYLE[item.type] || BAND_STYLE.sdd }}
        >
          {/* 装饰圆环 */}
          <View className="absolute -right-6 -top-8 w-24 h-24 rounded-full border border-[rgba(229,197,142,0.28)]" />
          <View className="w-10 h-10 rounded-2xl bg-[rgba(255,255,255,0.14)] border border-[rgba(255,255,255,0.12)] flex items-center justify-center">
            <Icon size={20} color="#E5C58E" />
          </View>
          <Text className="absolute right-3 bottom-1 font-mono text-3xl font-bold text-[rgba(255,255,255,0.16)]">
            {number}
          </Text>
        </View>
        <View className="p-4">
          <Text className="block text-base font-semibold text-[#1C1917] truncate">{item.name}</Text>
          <Text className="block text-xs leading-relaxed text-[#78716C] mt-1 min-h-[32px]">
            {item.desc}
          </Text>
          <View className="flex flex-row items-center mt-3">
            <Text className="block text-xs font-medium text-[#14532D] mr-1">
              {item.isChat ? '立即对话' : variant === 'identity' ? '进入门户' : '进入模块'}
            </Text>
            <ArrowRight size={12} color="#14532D" />
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className="min-h-screen bg-[#F7F4EE] pb-8">
      {/* Hero：深夜书房 · 墨绿与暖金 */}
      <View className="relative overflow-hidden bg-[#0F3D2E] px-6 pt-12 pb-7">
        <View className="absolute -right-16 -top-16 w-56 h-56 rounded-full border border-[rgba(229,197,142,0.16)]" />
        <View className="absolute -right-4 -top-2 w-32 h-32 rounded-full border border-[rgba(229,197,142,0.12)]" />

        <View className="flex flex-row items-center">
          <View className="w-11 h-11 rounded-2xl bg-[#C8922B] flex items-center justify-center mr-3">
            <BookOpen size={22} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="block text-2xl font-bold tracking-wide text-white">晓悟见心理</Text>
            <Text className="block text-xs text-[#C8D6CC] mt-1">
              做灯不做路 · 点亮自己 · 照亮他人
            </Text>
          </View>
        </View>

        <Text className="block text-sm leading-relaxed text-[#DCE6DD] mt-6">
          课程资讯与树洞聊天无需验证即可使用；{'\n'}
          带督、三导、弟子、学员、导师五类专属门户，验证后进入。
        </Text>

        {/* 身份态卡片 */}
        <View
          className="mt-5 rounded-2xl border border-[rgba(255,255,255,0.14)] bg-[rgba(255,255,255,0.07)] px-4 py-4"
          onClick={identity ? switchIdentity : gotoAuth}
        >
          <View className="flex flex-row items-center">
            <View className="w-9 h-9 rounded-full bg-[#C8922B] flex items-center justify-center mr-3">
              {identity ? <ShieldCheck size={17} color="#FFFFFF" /> : <LogIn size={17} color="#FFFFFF" />}
            </View>
            <View className="flex-1">
              {identity ? (
                <>
                  <Text className="block text-sm font-semibold text-white">你好，{identity.name}</Text>
                  <View className="flex flex-row flex-wrap mt-2">
                    {(identity.identities || []).map((t) => (
                      <Badge key={t} className="bg-[#C8922B] text-white border-0 mr-1 mb-1">
                        {IDENTITY_NAMES[t] || t}
                      </Badge>
                    ))}
                  </View>
                  <Text className="block text-[11px] text-[#C8D6CC] mt-1">已认证 · 点击切换账号</Text>
                </>
              ) : (
                <>
                  <Text className="block text-sm font-semibold text-white">验证身份，进入你的专属空间</Text>
                  <Text className="block text-xs text-[#C8D6CC] mt-1">
                    带督 / 三导 / 弟子 / 学员 / 导师
                  </Text>
                </>
              )}
            </View>
            <ArrowRight size={16} color="#E5C58E" />
          </View>
        </View>
      </View>

      {/* 公开服务 */}
      <View className="px-5 pt-7">
        <View className="flex flex-row items-center justify-between mb-4">
          <View className="flex flex-row items-center">
            <View className="w-1 h-4 rounded-full bg-[#C8922B] mr-2" />
            <Text className="block text-lg font-semibold text-[#1C1917]">公开服务</Text>
          </View>
          <Text className="block text-[11px] text-[#78716C]">无需验证 · 直接使用</Text>
        </View>

        {loading ? (
          <View className="grid grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-44 rounded-3xl" />
            ))}
          </View>
        ) : publicModules.length === 0 ? (
          <View className="bg-white border border-[#E7E2D8] rounded-2xl p-6 flex flex-col items-center">
            <Brain size={26} color="#78716C" />
            <Text className="block text-sm text-[#78716C] mt-3 text-center leading-relaxed">
              公开服务暂未开放，请稍后再来
            </Text>
          </View>
        ) : (
          <View className="grid grid-cols-2 gap-3">
            {publicModules.map((item, idx) => renderModuleCard(item, idx, 'public'))}
          </View>
        )}
      </View>

      {/* 小物件摆台（H5 独立页；登录后使用） */}
      {IS_H5_ENV && (
        <View className="px-5 pt-7">
          <View
            className="rounded-3xl overflow-hidden border border-[#E7E2D8] bg-white shadow-sm"
            onClick={goSandplay}
          >
            <View className="flex flex-row items-center px-4 py-4">
              <View className="w-11 h-11 rounded-2xl bg-[#3D3226] flex items-center justify-center mr-3">
                <Boxes size={20} color="#E5C58E" />
              </View>
              <View className="flex-1">
                <Text className="block text-base font-semibold text-[#1C1917]">小物件摆台</Text>
                <Text className="block text-xs leading-relaxed text-[#78716C] mt-1">
                  登录后使用 · 咨询师与来访者一起摆
                </Text>
              </View>
              <ArrowRight size={16} color="#C8922B" />
            </View>
          </View>
        </View>
      )}

      {/* 专属门户 */}
      <View className="px-5 pt-7">
        <View className="flex flex-row items-center justify-between mb-4">
          <View className="flex flex-row items-center">
            <View className="w-1 h-4 rounded-full bg-[#C8922B] mr-2" />
            <Text className="block text-lg font-semibold text-[#1C1917]">
              {identity ? '你的专属门户' : '专属门户'}
            </Text>
          </View>
          <Text className="block text-[11px] text-[#78716C]">
            {identity ? `共 ${identityModules.length} 个` : '验证身份解锁'}
          </Text>
        </View>

        {loading ? (
          <View className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-44 rounded-3xl" />
            ))}
          </View>
        ) : !identity ? (
          <View className="bg-white border border-[#E7E2D8] rounded-3xl p-6 flex flex-col items-center">
            <View className="w-12 h-12 rounded-full bg-[#F1EBDD] flex items-center justify-center mb-3">
              <Sparkles size={22} color="#C8922B" />
            </View>
            <Text className="block text-base font-semibold text-[#1C1917]">解锁你的专属空间</Text>
            <Text className="block text-xs text-[#78716C] mt-2 text-center leading-relaxed">
              带督 / 三导 / 弟子 / 学员 / 导师{'\n'}
              选择身份并输入密令即可进入
            </Text>
            <View
              className="mt-5 rounded-full bg-[#14532D] px-8 py-3 flex flex-row items-center"
              onClick={gotoAuth}
            >
              <Text className="block text-sm font-medium text-white">去验证身份</Text>
              <ArrowRight size={14} color="#E5C58E" />
            </View>
          </View>
        ) : identityModules.length === 0 ? (
          <View className="bg-white border border-[#E7E2D8] rounded-2xl p-6 flex flex-col items-center">
            <ShieldCheck size={26} color="#78716C" />
            <Text className="block text-sm text-[#78716C] mt-3 text-center leading-relaxed">
              当前身份暂无专属门户，{'\n'}课程资讯与树洞聊天仍可继续使用
            </Text>
          </View>
        ) : (
          <View className="grid grid-cols-2 gap-3">
            {identityModules.map((item, idx) => renderModuleCard(item, idx, 'identity'))}
          </View>
        )}
      </View>

      {/* 管理入口 */}
      <View className="px-5 pt-7">
        <View
          className="flex flex-row items-center justify-center rounded-2xl border border-[#E7E2D8] bg-white py-3"
          onClick={() => Taro.navigateTo({ url: '/pages/admin/index' })}
        >
          <ShieldCheck size={13} color="#78716C" />
          <Text className="block text-[11px] text-[#78716C] ml-2">管理后台 · 身份口令、内容与知识库管理</Text>
        </View>
      </View>
    </View>
  );
};

export default IndexPage;
