import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Network } from '@/network';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Crown,
  Compass,
  Users,
  GraduationCap,
  Award,
  ShieldCheck,
  ArrowLeft,
  KeyRound,
  BookOpen,
  Check,
} from 'lucide-react-taro';
import type { IconProps } from 'lucide-react-taro';
import { saveAuth } from '@/lib/auth';

interface IdentityOption {
  type: string;
  name: string;
  desc: string;
}

const IDENTITY_ICONS: Record<string, ComponentType<IconProps>> = {
  sdd: Crown,
  sd: Compass,
  dz: Users,
  xy: GraduationCap,
  ds: Award,
};

/** 登录响应（后端返回姓名 + 多身份 + 主身份） */
interface LoginResp {
  token?: string;
  name?: string;
  identities?: string[];
  identityNames?: string[];
  mainIdentity?: string | null;
}

/** 登录后落点：带督/三导/弟子/导师 → 各自专属门户，学员 → 课程资讯 */
const LANDING_URL: Record<string, string> = {
  sdd: '/pages/module/index?type=sdd',
  sd: '/pages/module/index?type=sd',
  dz: '/pages/module/index?type=dz',
  ds: '/pages/module/index?type=ds',
  xy: '/pages/qa/index',
};
const IDENTITY_PRIORITY = ['sdd', 'dz', 'sd', 'ds', 'xy'];

const AuthPage = () => {
  const [options, setOptions] = useState<IdentityOption[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadIdentities = async () => {
      try {
        const res = await Network.request({ url: '/api/auth/identities' });
        console.log('[identities]', res.data);
        const list = (res.data as { identities?: IdentityOption[] })?.identities ?? [];
        setOptions(list);
        setSelected((prev) => prev || list[0]?.type || '');
      } catch (err) {
        console.error('[identities] 加载失败', err);
      }
    };
    loadIdentities();
  }, []);

  const onSubmit = async () => {
    if (!selected) {
      setError('请先选择你的身份');
      return;
    }
    if (!passcode.trim()) {
      setError('请输入你所在身份对应的密令');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await Network.request({
        url: '/api/auth/identity',
        method: 'POST',
        data: { identity: selected, passcode: passcode.trim() },
      });
      console.log('[login]', res.data);
      const body = res.data as LoginResp;
      if (!body.token) {
        setError('验证失败，请重试');
        return;
      }
      saveAuth(body.token, {
        name: body.name || '',
        identities: body.identities || [],
      });
      const names = (body.identityNames || []).join('、');
      Taro.showToast({ title: names ? `欢迎回来，${body.name}（${names}）` : '验证成功', icon: 'none' });
      // 登录成功 → 直接进入对应身份落点（学员默认课程资讯）
      const ids = body.identities || [];
      const landingKey =
        body.mainIdentity ||
        (IDENTITY_PRIORITY.find((t) => ids.includes(t)) ?? ids[0] ?? 'xy');
      const url = LANDING_URL[landingKey] || '/pages/qa/index';
      setTimeout(() => {
        Taro.redirectTo({ url });
      }, 800);
    } catch (err) {
      const data = (err as { data?: { message?: string } })?.data;
      setError(data?.message || '网络异常，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="min-h-screen bg-[#F7F4EE]">
      {/* 顶栏 */}
      <View className="px-5 pt-5 pb-4 flex flex-row items-center">
        <View
          className="w-9 h-9 rounded-full bg-white border border-[#E7E2D8] flex items-center justify-center mr-3"
          onClick={() => Taro.navigateBack()}
        >
          <ArrowLeft size={18} color="#1C1917" />
        </View>
        <View>
          <Text className="block text-lg font-semibold text-[#1C1917]">身份登录</Text>
          <Text className="block text-xs text-[#78716C] mt-1">选择身份并输入对应密令，一次登录长期有效</Text>
        </View>
      </View>

      <View className="px-5">
        {/* 登录卡片 */}
        <Card className="rounded-2xl overflow-hidden border-0">
          <CardContent className="p-0">
            <View className="px-5 pt-5 pb-4 bg-gradient-to-br from-[#14532D] via-[#0F4A3D] to-[#166534]">
              <View className="flex flex-row items-center mb-3">
                <View className="w-9 h-9 rounded-lg bg-[#C8922B] flex items-center justify-center mr-3">
                  <BookOpen size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text className="block text-base font-semibold text-white">晓悟见心理 · 密令登录</Text>
                  <Text className="block text-xs text-[#C8D6CC] mt-1">密令由教务一对一发放，请勿转借他人</Text>
                </View>
              </View>
              <Text className="block text-xs leading-relaxed text-[rgba(220,230,221,0.9)]">
                每位学员拥有独立密令，可同时拥有多重身份（如弟子兼带督）；密令仅本人可见，一人泄漏不影响他人。
              </Text>
            </View>
            <View className="p-5">
              {/* 身份选择 */}
              <Text className="block text-sm font-medium text-[#57534E] mb-2">选择你的身份</Text>
              <View className="grid grid-cols-2 gap-3 mb-4">
                {options.map((opt) => {
                  const Icon = IDENTITY_ICONS[opt.type] ?? ShieldCheck;
                  const active = selected === opt.type;
                  return (
                    <View
                      key={opt.type}
                      className={`rounded-xl border px-3 py-3 ${
                        active
                          ? 'border-[#166534] bg-[rgba(22,101,52,0.1)]'
                          : 'border-[#E7E2D8] bg-white'
                      }`}
                      onClick={() => {
                        setSelected(opt.type);
                        setError('');
                      }}
                    >
                      <View className="flex flex-row items-center justify-between">
                        <View className="w-8 h-8 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center">
                          <Icon size={16} color={active ? '#166534' : '#14532D'} />
                        </View>
                        {active && (
                          <View className="w-5 h-5 rounded-full bg-[#166534] flex items-center justify-center">
                            <Check size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text className={`block text-sm font-semibold mt-2 ${active ? 'text-[#14532D]' : 'text-[#1C1917]'}`}>
                        {opt.name}
                      </Text>
                      <Text className="block text-xs text-[#78716C] mt-1 leading-relaxed">{opt.desc}</Text>
                    </View>
                  );
                })}
              </View>

              <Text className="block text-sm font-medium text-[#57534E] mb-2">所在身份密令</Text>
              <Input
                className="bg-[#F7F4EE] border-[#E7E2D8]"
                placeholder="请输入对应身份的密令"
                value={passcode}
                password
                onInput={(e) => {
                  setPasscode(e.detail.value);
                  setError('');
                }}
              />
              {error && <Text className="block text-xs text-red-600 mt-2">{error}</Text>}
              <Button
                className="w-full bg-[#14532D] text-white rounded-lg py-3 mt-4"
                disabled={submitting}
                onClick={onSubmit}
              >
                <Text>{submitting ? '验证中...' : '验证并进入'}</Text>
              </Button>
            </View>
          </CardContent>
        </Card>

        <View className="mt-6 mb-2 flex flex-row items-center">
          <KeyRound size={14} color="#14532D" className="mr-1" />
          <Text className="block text-sm font-semibold text-[#14532D]">登录后的落点</Text>
        </View>
        <View className="space-y-3">
          {options.map((opt) => {
            const Icon = IDENTITY_ICONS[opt.type] ?? ShieldCheck;
            return (
              <Card key={opt.type} className="rounded-xl border-[#E7E2D8] bg-white">
                <CardContent className="p-3 flex flex-row items-center">
                  <View className="w-9 h-9 rounded-lg bg-[rgba(20,83,45,0.1)] flex items-center justify-center mr-3">
                    <Icon size={18} color="#14532D" />
                  </View>
                  <View className="flex-1">
                    <Text className="block text-sm font-semibold text-[#1C1917]">{opt.name}</Text>
                    <Text className="block text-xs text-[#78716C] mt-1">
                      {opt.type === 'xy' ? '首页课程资讯（智能体问答）' : `${opt.name}专属门户`}
                    </Text>
                  </View>
                  <View className="ml-2 rounded-full bg-[#F7F4EE] border border-[#E7E2D8] px-2 py-1">
                    <Text className="block text-xs text-[#78716C]">{opt.type.toUpperCase()}</Text>
                  </View>
                </CardContent>
              </Card>
            );
          })}
        </View>

        <Text className="block text-xs text-[#78716C] text-center leading-relaxed pt-5 pb-10">
          忘记密令或需要变更身份？（例如弟子兼带督）{'\n'}
          请联系专属顾问或教务老师
        </Text>
      </View>
    </View>
  );
};

export default AuthPage;