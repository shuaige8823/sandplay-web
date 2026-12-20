import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Network } from '@/network';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Search, PackageSearch, Phone, MapPin, ClipboardCheck } from 'lucide-react-taro';
import { getToken, getStoredIdentity } from '@/lib/auth';

interface TrackingNode {
  time: string;
  text: string;
  place?: string;
}

interface ExpressOrder {
  id: string;
  receiver: string;
  phone?: string;
  address?: string;
  company: string;
  trackingNo?: string;
  item?: string;
  productNo?: string;
  orderDate: string;
  status: 'pending' | 'shipping' | 'delivered' | 'refunded';
  timeline: TrackingNode[];
  infoCompleted?: boolean;
}

const STATUS_LABEL: Record<ExpressOrder['status'], string> = {
  pending: '待发货',
  shipping: '运输中',
  delivered: '已签收',
  refunded: '已退款',
};

const STATUS_CLASS: Record<ExpressOrder['status'], string> = {
  pending: 'bg-[#A97B25] text-white border-0',
  shipping: 'bg-[#1F6FB2] text-white border-0',
  delivered: 'bg-[#2F7A55] text-white border-0',
  refunded: 'bg-[#A33B3B] text-white border-0',
};

/** 页面级权限：xy / dz 任一身份即可访问，未登录跳转验证页（多身份用户同样放行） */
const ALLOWED = ['xy', 'dz'];

const ExpressPage = () => {
  const [authed] = useState(() => {
    const idn = getStoredIdentity();
    return !!idn && (idn.identities || []).some((t) => ALLOWED.includes(t));
  });

  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [orders, setOrders] = useState<ExpressOrder[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!authed) {
      Taro.redirectTo({ url: '/pages/auth/index' });
    }
  }, [authed]);

  const doSearch = async () => {
    if (!keyword.trim()) return;
    setSearching(true);
    try {
      const res = await Network.request({
        url: '/api/express/query',
        method: 'POST',
        data: { keyword: keyword.trim() },
      });
      console.log('[express] query res.data =', res.data);
      const list = (res.data as { data?: { list?: ExpressOrder[] } })?.data?.list ?? [];
      setOrders(list);
    } catch (err) {
      console.error('[express] 查询失败', err);
      setOrders([]);
    } finally {
      setSearched(true);
      setSearching(false);
    }
  };

  /** 补全收件信息（手机 / 地址） */
  const completeInfo = async (orderId: string, phone: string, address: string) => {
    if (!phone.trim() && !address.trim()) {
      Taro.showToast({ title: '请填写手机号或地址', icon: 'none' });
      return;
    }
    try {
      const res = await Network.request({
        url: '/api/express/complete-info',
        method: 'POST',
        header: { Authorization: `Bearer ${getToken()}` },
        data: { id: orderId, phone: phone.trim() || undefined, address: address.trim() || undefined },
      });
      console.log('[express] complete-info res.data =', res.data);
      Taro.showToast({ title: '收件信息已补全', icon: 'success' });
      doSearch();
    } catch (err: any) {
      console.error('[express] 补全失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '提交失败，请重试', icon: 'none' });
    }
  };

  /** 单个订单卡片（含补全表单） */
  const OrderCard = ({ o }: { o: ExpressOrder }) => {
    const needInfo = !o.infoCompleted && (!o.phone || !o.address);
    const [pPhone, setPPhone] = useState(o.phone || '');
    const [pAddress, setPAddress] = useState(o.address || '');

    return (
      <Card className="mb-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
        <CardContent className="p-4">
          <View className="flex flex-row items-center justify-between mb-2">
            <View>
              <Text className="block text-base font-semibold text-[#1C1917]">{o.receiver}</Text>
              <Text className="block text-xs text-[#78716C] mt-1">{o.company || '快递公司'}</Text>
            </View>
            <Badge className={STATUS_CLASS[o.status]}>{STATUS_LABEL[o.status]}</Badge>
          </View>

          <View className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] px-3 py-2 mb-3">
            {o.trackingNo && <Text className="block text-sm text-[#1C1917]">单号：{o.trackingNo}</Text>}
            {o.item && <Text className="block text-xs text-[#57534E] mt-1">{o.item}</Text>}
            {o.productNo && (
              <Text className="block text-xs text-[#57534E] mt-1">商品 / 订单号：{o.productNo}</Text>
            )}
            <View className="flex flex-row items-center mt-1">
              <Phone size={12} color="#78716C" className="mr-1" />
              <Text className="block text-xs text-[#57534E] mr-3">{o.phone || '手机号待补'}</Text>
              <MapPin size={12} color="#78716C" className="mr-1" />
              <Text className="block text-xs text-[#57534E]">{o.address || '地址待补'}</Text>
            </View>
          </View>

          {/* refunded 为退款终态，不进入物流看板，只显示退款节点（规格 8） */}
          {o.status === 'refunded' ? (
            <View className="rounded-lg bg-[#FDF2F2] px-3 py-2">
              <Text className="block text-xs text-[#A33B3B]">该订单已退款，物流流程已终止。</Text>
            </View>
          ) : (
            <View className="mt-2">
              {(o.timeline || []).map((node, idx) => {
                const isLast = idx === (o.timeline?.length || 0) - 1;
                const isFirst = idx === 0;
                return (
                  <View key={`${o.id}-t-${idx}`} className="flex flex-row">
                    <View className="flex flex-col items-center mr-3">
                      <View
                        className={`w-2 h-2 rounded-full ${
                          isFirst ? 'bg-[#14532D]' : 'bg-[#C6CFDA]'
                        }`}
                      />
                      {!isLast && <View className="w-px flex-1 bg-[#E7E2D8]" />}
                    </View>
                    <View className="pb-4 flex-1">
                      <Text
                        className={`block text-sm ${isFirst ? 'font-semibold text-[#1C1917]' : 'text-[#78716C]'}`}
                      >
                        {node.text}
                      </Text>
                      <Text className="block text-[11px] text-[#78716C] mt-1">
                        {node.time}
                        {node.place ? ` · ${node.place}` : ''}
                      </Text>
                    </View>
                  </View>
                );
              })}
              {(o.timeline?.length || 0) === 0 && (
                <Text className="block text-xs text-[#78716C]">暂无物流信息</Text>
              )}
            </View>
          )}

          {/* 缺收件信息 → 补全表单（规格 5.7） */}
          {needInfo && o.status !== 'refunded' && (
            <View className="mt-3 rounded-lg bg-orange-50 border border-orange-200 p-3">
              <View className="flex flex-row items-center mb-2">
                <ClipboardCheck size={14} color="#7C5A1C" />
                <Text className="block text-xs font-medium text-orange-800 ml-1">
                  该订单缺少收件信息，补全后可正常发货
                </Text>
              </View>
              <View className="space-y-2 mb-2">
                <Input
                  className="bg-white border-[#E7E2D8]"
                  placeholder="手机号"
                  value={pPhone}
                  onInput={(e) => setPPhone(e.detail.value)}
                />
                <Input
                  className="bg-white border-[#E7E2D8]"
                  placeholder="收货地址"
                  value={pAddress}
                  onInput={(e) => setPAddress(e.detail.value)}
                />
              </View>
              <Button
                size="sm"
                className="w-full bg-[#14532D]"
                onClick={() => completeInfo(o.id, pPhone, pAddress)}
              >
                <Text className="text-white">提交补全</Text>
              </Button>
            </View>
          )}
        </CardContent>
      </Card>
    );
  };

  if (!authed) {
    return (
      <View className="min-h-screen bg-[#F7F4EE] flex items-center justify-center px-5">
        <Text className="block text-sm text-[#78716C]">正在前往身份验证…</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-[#F7F4EE]">
      <View className="bg-[#14532D] px-4 pt-8 pb-20">
        <Text className="block text-lg font-semibold text-white">晓悟见心理 · 快递查询</Text>
        <Text className="block text-xs text-[#C8D6CC] mt-1">学员 / 弟子专属 · 教材与物料寄送进度</Text>
      </View>

      {/* 悬浮搜索卡 */}
      <View className="px-4 -mt-12">
        <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-lg">
          <CardContent className="p-4">
            <View className="flex flex-row items-center gap-2 mb-3">
              <View className="flex-1">
                <Input
                  placeholder="收件人姓名 / 快递单号"
                  value={keyword}
                  onInput={(e) => setKeyword(e.detail.value)}
                  onConfirm={() => doSearch()}
                />
              </View>
              <Button className="bg-[#14532D]" onClick={doSearch} disabled={!keyword.trim() || searching}>
                <Search size={14} color="#FFFFFF" />
                <Text className="text-white">查询</Text>
              </Button>
            </View>
            <Text className="block text-[11px] text-[#78716C]">
              支持姓名模糊匹配，或输入完整 / 部分快递单号查询
            </Text>
          </CardContent>
        </Card>
      </View>

      {/* 结果列表 */}
      <View className="px-4 mt-4 pb-8">
        {!searched && !searching && (
          <View className="flex flex-col items-center justify-center py-16">
            <PackageSearch size={36} color="#C6CFDA" />
            <Text className="block text-sm text-[#78716C] mt-3 text-center leading-relaxed">
              输入你的收件姓名或快递单号，{'\n'}即可查看教材、证书等物件的寄送进度
            </Text>
          </View>
        )}

        {searching && (
          <Text className="block text-sm text-[#78716C] text-center py-16">查询中...</Text>
        )}

        {searched && !searching && orders.length === 0 && (
          <View className="flex flex-col items-center justify-center py-16 px-4">
            <PackageSearch size={36} color="#C6CFDA" />
            <Text className="block text-sm text-[#78716C] mt-3 text-center leading-relaxed">
              没有搜到与你相关的快递。{'\n'}教材、证书发出后，班主任会私信同步单号；{'\n'}也可以直接联系班主任核对。
            </Text>
          </View>
        )}

        {orders.map((o) => (
          <OrderCard key={o.id} o={o} />
        ))}
      </View>
    </View>
  );
};

export default ExpressPage;