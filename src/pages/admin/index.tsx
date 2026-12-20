import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { getEnv, ENV_TYPE } from '@tarojs/taro';
import { Network } from '@/network';
import { openResource, type ResLike } from '@/lib/resource';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectGroup, SelectItem } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  ShieldCheck,
  Package,
  KeyRound,
  FileUp,
  CloudUpload,
  ClipboardList,
  LogOut,
  Plus,
  Trash2,
  TriangleAlert,
  CircleCheck,
  
  SearchX,
  Truck,
  CircleX,
  FolderPen,
  ArrowLeft,
  Eye,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquareQuote,
  BookOpenText,
} from 'lucide-react-taro';
import { getAdminToken, saveAdminToken, clearAdminToken } from '@/lib/auth';
import QaKbEditor from '@/components/admin/qa-kb-editor';

/* ---------- 类型 ---------- */
/** 用户口令账号：一人一口令，可绑定多身份 */
interface UserItem {
  id: string;
  name: string;
  passcode: string;
  identities: string[];
  registeredAt?: string;
  lastLoginAt?: string;
}

/** 可选身份（多选 chips） */
const IDENTITY_OPTIONS: { type: string; name: string }[] = [
  { type: 'sdd', name: '带督' },
  { type: 'sd', name: '三导' },
  { type: 'dz', name: '弟子' },
  { type: 'xy', name: '学员' },
  { type: 'ds', name: '导师' },
];

/** 批量导入用户预览：单行数据 */
interface UserImportRow {
  name: string;
  passcode: string;
  identities: string[];
}

/** 批量导入用户预览结果 */
interface UserImportPreview {
  total: number;
  valid: number;
  errors: { row: number; msg: string }[];
  rows: UserImportRow[];
}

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
  company?: string;
  trackingNo?: string;
  item?: string;
  productNo?: string;
  orderDate?: string;
  status: 'pending' | 'shipping' | 'delivered' | 'refunded';
  timeline?: TrackingNode[];
  infoCompleted?: boolean;
}

interface ImportError {
  row: number;
  msg: string;
}

interface ImportPreview {
  total: number;
  valid: number;
  errors: ImportError[];
  rows: Record<string, string>[];
}

/* ---------- 模块内容管理 ---------- */
/** 权益条目 */
interface ContentFeature {
  icon?: string;
  title: string;
  desc: string;
}

/** 物料资源（文档 / 图片 / 二维码 / 文案 / 链接） */
interface ContentResource {
  id: string;
  title: string;
  kind: 'doc' | 'image' | 'qrcode' | 'text' | 'link';
  category?: string;
  content?: string;
  fileKey?: string;
  /** link 类型：真实跳转 URL（http/https）；其余类型为渲染注入 */
  url?: string;
  updatedAt?: string;
  /** 上下架：false = 下架（前台隐藏，后台仍可见） */
  enabled?: boolean;
}

/** 栏目 FAQ */
interface ContentFaq {
  q: string;
  a: string;
}

/** 门户栏目（L3 栏目详情页内容，可与物料一起由后台维护） */
interface ContentColumn {
  id: string;
  no: string;
  title: string;
  desc: string;
  updatedAt?: string;
  /** 上下架：false = 下架（前台隐藏该栏目） */
  enabled?: boolean;
  body: string[];
  faq: ContentFaq[];
  contact?: string;
  usageRules?: { copyright?: string; editable?: string; needReview?: boolean };
  resources: ContentResource[];
}

/** 模块内容编辑草稿（对应后端 GET/PUT /api/admin/content/modules/:type） */
interface ContentDraft {
  type: string;
  no: string;
  name: string;
  desc: string;
  intro: string[];
  contents: string[];
  notice?: string;
  marquee?: string[];
  popup?: string;
  features: ContentFeature[];
  resources: ContentResource[];
  columns: ContentColumn[];
}

/** 模块概览（GET /api/admin/content/modules → data.list） */
interface ContentOverview {
  type: string;
  no: string;
  name: string;
  desc: string;
  resourceCount?: number;
}

/** 可选权益图标 key（与前端详情页 FEATURE_ICONS 一致，便于后台录入） */

/** 资源类型中文名（后台编辑器展示） */
const RESOURCE_KIND_LABEL: Record<ContentResource['kind'], string> = {
  doc: '文档',
  image: '图片',
  qrcode: '二维码',
  text: '文案',
  link: '链接',
};

/** 物料分类（营销物资库归档） */
const RESOURCE_CATEGORIES: string[] = ['海报', '文案', '话术', '其他素材'];

/** 点击 Badge 时按序循环切换资源类型 */
const RESOURCE_KIND_ORDER: ContentResource['kind'][] = ['doc', 'image', 'qrcode', 'text', 'link'];

/** 资源类型 Badge 配色（5 色区分五类资源） */
const kindBadgeClass = (k: ContentResource['kind']) =>
  k === 'qrcode'
    ? 'bg-[#3E5C3A] text-white'
    : k === 'text'
      ? 'bg-[#6A5A3A] text-white'
      : k === 'image'
        ? 'bg-[#C8922B] text-white'
        : k === 'link'
          ? 'bg-[#7A5FA8] text-white'
          : 'bg-[#14532D] text-white';
const nextResourceKind = (k: ContentResource['kind']): ContentResource['kind'] =>
  RESOURCE_KIND_ORDER[(RESOURCE_KIND_ORDER.indexOf(k) + 1) % RESOURCE_KIND_ORDER.length];

/** 根据文件名自动判定物料类型（二维码命名自动识别，其余按扩展名） */
const detectResourceKind = (fileName: string): ContentResource['kind'] => {
  if (/\.(png|jpe?g|webp|gif)$/i.test(fileName)) {
    if (/qr|二维码|联系|contact/i.test(fileName)) return 'qrcode';
    return 'image';
  }
  return 'doc';
};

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

const EMPTY_FORM = {
  receiver: '',
  phone: '',
  address: '',
  company: '',
  trackingNo: '',
  item: '',
  productNo: '',
  orderDate: '',
};

const AdminPage = () => {
  const [token, setToken] = useState(() => getAdminToken());
  const [passcode, setPasscode] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  /* ---------- 用户口令管理（一人一口令 + 多身份） ---------- */
  const [users, setUsers] = useState<UserItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showUserImport, setShowUserImport] = useState(false);
  const [userPreview, setUserPreview] = useState<UserImportPreview | null>(null);
  const [userImporting, setUserImporting] = useState(false);
  const [addForm, setAddForm] = useState<{ name: string; passcode: string; identities: string[] }>({
    name: '',
    passcode: '',
    identities: [],
  });
  const [editing, setEditing] = useState<Record<string, { name: string; passcode: string; identities: string[] }>>({});
  const [savingId, setSavingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  /* ---------- 快递订单 ---------- */
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [curStatus, setCurStatus] = useState<ExpressOrder['status']>('pending');
  const [orders, setOrders] = useState<ExpressOrder[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [fDate, setFDate] = useState('');
  const [fStatus, setFStatus] = useState('all');
  const [fKeyword, setFKeyword] = useState('');
  const [exprView, setExprView] = useState<'list' | 'import' | 'pending'>('list');

  /* ---------- 批量导入 ---------- */
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [picking, setPicking] = useState(false);

  /* ---------- 待补清单 ---------- */
  const [pendingInfo, setPendingInfo] = useState<{ pending: ExpressOrder[]; completed: ExpressOrder[] }>({
    pending: [],
    completed: [],
  });
  const [pPatch, setPPatch] = useState<Record<string, { phone: string; address: string }>>({});

  /* ---------- 模块内容管理 ---------- */
  const [contentList, setContentList] = useState<ContentOverview[]>([]);
  const [contentEditing, setContentEditing] = useState(false);
  const [contentDraft, setContentDraft] = useState<ContentDraft | null>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentSaving, setContentSaving] = useState(false);
  const [contentPicking, setContentPicking] = useState(false);
  const [contentDirty, setContentDirty] = useState(false);
  const [contentColOpen, setContentColOpen] = useState<string | null>(null);

  const authHeader = () => ({ Authorization: `Bearer ${token}` });

  /* ---------- 权限：未登录跳登录态 ---------- */
  useEffect(() => {
    if (!token) return;
    loadUsers();
  }, [token]);

  const doLogin = async () => {
    if (!passcode.trim()) return;
    setLoginLoading(true);
    try {
      const res = await Network.request({
        url: '/api/admin/login',
        method: 'POST',
        data: { passcode: passcode.trim() },
      });
      console.log('[admin] login res.data =', res.data);
      const tk = (res.data as { data?: { token?: string } })?.data?.token;
      if (tk) {
        saveAdminToken(tk);
        setToken(tk);
        Taro.showToast({ title: '登录成功', icon: 'success' });
      } else {
        Taro.showToast({ title: '登录失败', icon: 'none' });
      }
    } catch (err: any) {
      console.error('[admin] 登录失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '口令不正确', icon: 'none' });
    } finally {
      setLoginLoading(false);
    }
  };

  const doLogout = () => {
    clearAdminToken();
    setToken('');
    setPasscode('');
    setOrders([]);
    setUsers([]);
  };

  /* ---------- 用户口令管理 ---------- */
  const syncUsers = (list: UserItem[]) => {
    setUsers(list);
    const map: Record<string, { name: string; passcode: string; identities: string[] }> = {};
    list.forEach((u) => (map[u.id] = { name: u.name, passcode: u.passcode, identities: [...u.identities] }));
    setEditing(map);
  };

  const loadUsers = async () => {
    try {
      const res = await Network.request({ url: '/api/admin/passcodes', header: authHeader() });
      console.log('[admin] users res.data =', res.data);
      const list = (res.data as { data?: { list?: UserItem[] } })?.data?.list ?? [];
      syncUsers(list);
    } catch (err) {
      console.error('[admin] 拉取用户口令失败', err);
    }
  };

  /** 新增用户（一人一口令，可多身份） */
  const submitAdd = async () => {
    if (!addForm.name.trim()) {
      Taro.showToast({ title: '请输入用户姓名', icon: 'none' });
      return;
    }
    if (addForm.passcode.trim().length < 4) {
      Taro.showToast({ title: '口令至少 4 位', icon: 'none' });
      return;
    }
    if (!addForm.identities.length) {
      Taro.showToast({ title: '请至少选择一个身份', icon: 'none' });
      return;
    }
    try {
      const res = await Network.request({
        url: '/api/admin/passcodes',
        method: 'POST',
        header: authHeader(),
        data: {
          name: addForm.name.trim(),
          passcode: addForm.passcode.trim(),
          identities: addForm.identities,
        },
      });
      console.log('[admin] add user res.data =', res.data);
      syncUsers((res.data as { data?: { list?: UserItem[] } })?.data?.list ?? []);
      setShowAdd(false);
      setAddForm({ name: '', passcode: '', identities: [] });
      Taro.showToast({ title: '已创建，口令为本人专属', icon: 'success' });
    } catch (err: any) {
      Taro.showToast({ title: (err as any)?.data?.msg || '创建失败', icon: 'none' });
    }
  };

  /** 更新用户（姓名 / 口令 / 身份均可改） */
  const saveUser = async (id: string) => {
    const draft = editing[id];
    if (!draft) return;
    if (!draft.name.trim()) {
      Taro.showToast({ title: '姓名不能为空', icon: 'none' });
      return;
    }
    if (draft.passcode.trim().length < 4) {
      Taro.showToast({ title: '口令至少 4 位', icon: 'none' });
      return;
    }
    if (!draft.identities.length) {
      Taro.showToast({ title: '请至少保留一个身份', icon: 'none' });
      return;
    }
    setSavingId(id);
    try {
      const res = await Network.request({
        url: `/api/admin/passcodes/${id}`,
        method: 'PUT',
        header: authHeader(),
        data: {
          name: draft.name.trim(),
          passcode: draft.passcode.trim(),
          identities: draft.identities,
        },
      });
      console.log('[admin] update user res.data =', res.data);
      syncUsers((res.data as { data?: { list?: UserItem[] } })?.data?.list ?? []);
      Taro.showToast({ title: '已保存', icon: 'success' });
    } catch (err: any) {
      console.error('[admin] 更新用户失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '更新失败', icon: 'none' });
    } finally {
      setSavingId('');
    }
  };

  /** 删除用户（二次确认，删除后口令立即失效） */
  const confirmDelete = (u: UserItem) => {
    Taro.showModal({
      title: '删除用户',
      content: `确定删除「${u.name}」吗？删除后该口令立即失效，无法再登录。`,
      confirmText: '删除',
      confirmColor: '#A33B3B',
      success: async (r) => {
        if (!r.confirm) return;
        setDeletingId(u.id);
        try {
          await Network.request({ url: `/api/admin/passcodes/${u.id}`, method: 'DELETE', header: authHeader() });
          Taro.showToast({ title: '已删除', icon: 'success' });
          await loadUsers();
        } catch (err: any) {
          Taro.showToast({ title: (err as any)?.data?.msg || '删除失败', icon: 'none' });
        } finally {
          setDeletingId('');
        }
      },
    });
  };

  /** 身份 chips 切换（多选） */
  const toggleIdentity = (list: string[], setList: (v: string[]) => void, t: string) => {
    setList(list.includes(t) ? list.filter((x) => x !== t) : [...list, t]);
  };

  /** 时间格式化（ISO → MM-DD HH:mm） */
  const fmtTime = (s?: string) => {
    if (!s) return '—';
    try {
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) return s.replace('T', ' ').slice(0, 16);
      const p = (n: number) => String(n).padStart(2, '0');
      return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch {
      return s;
    }
  };

  /* ---------- 快递列表 ---------- */
  const loadOrders = async () => {
    setListLoading(true);
    try {
      const params: Record<string, string> = {};
      if (fDate.trim()) params.date = fDate.trim();
      if (fStatus !== 'all') params.status = fStatus;
      if (fKeyword.trim()) params.keyword = fKeyword.trim();
      const qs = new URLSearchParams(params).toString();
      const res = await Network.request({
        url: `/api/admin/express${qs ? `?${qs}` : ''}`,
        header: authHeader(),
      });
      console.log('[admin] express list res.data =', res.data);
      const list = (res.data as { data?: { list?: ExpressOrder[] } })?.data?.list ?? [];
      setOrders(list);
    } catch (err) {
      console.error('[admin] 拉取订单失败', err);
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadOrders();
  }, [token, fStatus]);

  const addOrder = async () => {
    if (!form.receiver.trim()) {
      Taro.showToast({ title: '请填写收件人', icon: 'none' });
      return;
    }
    if (!form.orderDate.trim()) {
      Taro.showToast({ title: '请填写下单日期（YYYY-MM-DD）', icon: 'none' });
      return;
    }
    try {
      const res = await Network.request({
        url: '/api/admin/express',
        method: 'POST',
        header: authHeader(),
        data: {
          receiver: form.receiver.trim(),
          phone: form.phone.trim() || undefined,
          address: form.address.trim() || undefined,
          company: form.company.trim() || undefined,
          trackingNo: form.trackingNo.trim() || undefined,
          item: form.item.trim() || undefined,
          productNo: form.productNo.trim() || undefined,
          orderDate: form.orderDate.trim(),
          status: curStatus,
        },
      });
      console.log('[admin] add order res.data =', res.data);
      Taro.showToast({ title: '订单已录入', icon: 'success' });
      setForm({ ...EMPTY_FORM });
      await loadOrders();
    } catch (err: any) {
      console.error('[admin] 录入订单失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '录入失败', icon: 'none' });
    }
  };

  const updateStatus = async (id: string, status: ExpressOrder['status']) => {
    try {
      const res = await Network.request({
        url: `/api/admin/express/${id}`,
        method: 'PUT',
        header: authHeader(),
        data: { status },
      });
      console.log('[admin] update status res.data =', res.data);
      Taro.showToast({ title: `已更新为「${STATUS_LABEL[status]}」`, icon: 'success' });
      await loadOrders();
    } catch (err: any) {
      console.error('[admin] 更新状态失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '更新失败', icon: 'none' });
    }
  };

  const refundOrder = (id: string) => {
    Taro.showModal({
      title: '标记退款',
      content: '退款为最终状态，订单不再进入物流看板。确认继续？',
      confirmColor: '#A33B3B',
      success: (r) => {
        if (r.confirm) updateStatus(id, 'refunded');
      },
    });
  };

  const removeOrder = (id: string) => {
    Taro.showModal({
      title: '删除订单',
      content: '删除后不可恢复，确认删除该订单？',
      confirmColor: '#A33B3B',
      success: (r) => {
        if (r.confirm) doRemove(id);
      },
    });
  };

  const doRemove = async (id: string) => {
    try {
      const res = await Network.request({
        url: `/api/admin/express/${id}`,
        method: 'DELETE',
        header: authHeader(),
      });
      console.log('[admin] delete res.data =', res.data);
      Taro.showToast({ title: '已删除', icon: 'success' });
      await loadOrders();
    } catch (err) {
      console.error('[admin] 删除失败', err);
      Taro.showToast({ title: '删除失败', icon: 'none' });
    }
  };

  /* ---------- 待补清单 ---------- */
  const loadPending = async () => {
    try {
      const res = await Network.request({
        url: '/api/admin/express/pending-info',
        header: authHeader(),
      });
      console.log('[admin] pending-info res.data =', res.data);
      const data = (res.data as { data?: { pending: ExpressOrder[]; completed: ExpressOrder[] } })?.data;
      setPendingInfo(data ?? { pending: [], completed: [] });
    } catch (err) {
      console.error('[admin] 拉取待补清单失败', err);
    }
  };

  useEffect(() => {
    if (token && exprView === 'pending') loadPending();
  }, [token, exprView]);

  const savePendingPatch = async (id: string) => {
    const patch = pPatch[id] || { phone: '', address: '' };
    if (!patch.phone.trim() && !patch.address.trim()) {
      Taro.showToast({ title: '请至少填写手机号或地址', icon: 'none' });
      return;
    }
    try {
      const res = await Network.request({
        url: `/api/admin/express/${id}`,
        method: 'PUT',
        header: authHeader(),
        data: { phone: patch.phone.trim() || undefined, address: patch.address.trim() || undefined },
      });
      console.log('[admin] patch order res.data =', res.data);
      Taro.showToast({ title: '收件信息已补全', icon: 'success' });
      setPPatch((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      await loadPending();
    } catch (err: any) {
      console.error('[admin] 补全失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '补全失败', icon: 'none' });
    }
  };

  /* ---------- 批量导入 ---------- */
  /** 选择文件：微信 chooseMessageFile / H5 原生 input（跨端规范） */
  const pickFile = (onPicked: (path?: string, file?: File) => void) => {
    const env = getEnv();
    setPicking(true);
    const done = () => setPicking(false);
    if (env === ENV_TYPE.WEAPP) {
      try {
        Taro.chooseMessageFile({
          count: 1,
          type: 'file',
          extension: ['csv', 'xlsx'],
          success: (res) => {
            const f = res.tempFiles?.[0];
            if (f?.path) onPicked(f.path, undefined);
            else done();
          },
          fail: (e) => {
            console.error('[admin] chooseMessageFile 失败', e);
            done();
          },
        });
      } catch (e) {
        console.error(e);
        done();
      }
    } else if (env === ENV_TYPE.WEB) {
      // H5 端：Coze SW 会拦截 blob 上传，必须取原始 File 手动构建 FormData（跨端规范）
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const input = document.createElement('input') as any;
      input.type = 'file';
      input.accept = '.csv,.xlsx';
      input.onchange = () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const file = input.files?.[0] as any;
        if (file) onPicked(undefined, file as File);
        else done();
      };
      input.click();
    } else {
      Taro.showToast({ title: '请使用微信小程序或 H5 端导入', icon: 'none' });
      done();
    }
  };

  const pickImportFile = () =>
    pickFile((p, f) => {
      if (p) previewImportByPath(p);
      else if (f) previewImportByFetch(f);
      else setPicking(false);
    });
  const pickUserFile = () =>
    pickFile((p, f) => {
      if (p) previewUserByPath(p);
      else if (f) previewUserByFetch(f);
      else setPicking(false);
    });

  const previewImportByPath = async (filePath: string) => {
    setPicking(true);
    try {
      const res = await Network.uploadFile({
        url: '/api/admin/express/import-preview',
        filePath,
        name: 'file',
        header: authHeader(),
      });
      console.log('[admin] import-preview res.data =', res.data);
      const data = (res.data as { data?: ImportPreview })?.data ?? null;
      setPreview(data);
    } catch (err: any) {
      console.error('[admin] 导入预览失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '解析失败', icon: 'none' });
    } finally {
      setPicking(false);
    }
  };

  const previewImportByFetch = async (file: File) => {
    setPicking(true);
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      const resp = await fetch('/api/admin/express/import-preview', {
        method: 'POST',
        headers: authHeader() as unknown as HeadersInit,
        body: fd,
      });
      const json = await resp.json();
      console.log('[admin] import-preview(h5) res =', json);
      const data = (json as { data?: ImportPreview })?.data ?? null;
      setPreview(data);
    } catch (err) {
      console.error('[admin] H5 导入预览失败', err);
      Taro.showToast({ title: '解析失败，请重试', icon: 'none' });
    } finally {
      setPicking(false);
    }
  };

  const confirmImport = async () => {
    if (!preview || preview.rows.length === 0) return;
    setImporting(true);
    try {
      const res = await Network.request({
        url: '/api/admin/express/import-confirm',
        method: 'POST',
        header: authHeader(),
        data: { rows: preview.rows },
      });
      console.log('[admin] import-confirm res.data =', res.data);
      const d = (res.data as { data?: { imported?: number; skipped?: number } })?.data ?? {};
      Taro.showToast({ title: `导入 ${d.imported ?? 0} 条，跳过重复 ${d.skipped ?? 0} 条`, icon: 'success' });
      setPreview(null);
      await loadOrders();
    } catch (err: any) {
      console.error('[admin] 确认导入失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '导入失败', icon: 'none' });
    } finally {
      setImporting(false);
    }
  };

  /* ---------- 批量导入用户口令 ---------- */
  const previewUserByPath = async (filePath: string) => {
    setPicking(true);
    try {
      const res = await Network.uploadFile({
        url: '/api/admin/passcodes/import-preview',
        filePath,
        name: 'file',
        header: authHeader(),
      });
      console.log('[admin] passcode import-preview res.data =', res.data);
      setUserPreview(((res.data as { data?: UserImportPreview | null })?.data) ?? null);
    } catch (err: any) {
      console.error('[admin] 用户导入预览失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '解析失败', icon: 'none' });
    } finally {
      setPicking(false);
    }
  };

  const previewUserByFetch = async (file: File) => {
    setPicking(true);
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      const resp = await fetch('/api/admin/passcodes/import-preview', {
        method: 'POST',
        headers: authHeader() as unknown as HeadersInit,
        body: fd,
      });
      const json = await resp.json();
      console.log('[admin] passcode import-preview(h5) res =', json);
      setUserPreview(((json as { data?: UserImportPreview | null })?.data) ?? null);
    } catch (err) {
      console.error('[admin] H5 用户导入预览失败', err);
      Taro.showToast({ title: '解析失败，请重试', icon: 'none' });
    } finally {
      setPicking(false);
    }
  };

  const confirmUserImport = async () => {
    if (!userPreview || userPreview.rows.length === 0) return;
    setUserImporting(true);
    try {
      const res = await Network.request({
        url: '/api/admin/passcodes/import-confirm',
        method: 'POST',
        header: authHeader(),
        data: { rows: userPreview.rows },
      });
      console.log('[admin] passcode import-confirm res.data =', res.data);
      const d = (res.data as { data?: { imported?: number; skipped?: number } })?.data ?? {};
      Taro.showToast({ title: `导入 ${d.imported ?? 0} 个用户，跳过 ${d.skipped ?? 0} 个`, icon: 'success' });
      setUserPreview(null);
      setShowUserImport(false);
      await loadUsers();
    } catch (err: any) {
      console.error('[admin] 用户导入失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '导入失败', icon: 'none' });
    } finally {
      setUserImporting(false);
    }
  };

  /* ---------- 模块内容管理 ---------- */
  const loadContentList = async () => {
    setContentLoading(true);
    try {
      const res = await Network.request({ url: '/api/admin/content/modules', header: authHeader() });
      console.log('[admin] content list res.data =', res.data);
      setContentList((res.data as { data?: { list?: ContentOverview[] } })?.data?.list ?? []);
    } catch (err: any) {
      console.error('[admin] 拉取模块内容失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '拉取模块列表失败', icon: 'none' });
    } finally {
      setContentLoading(false);
    }
  };

  useEffect(() => {
    if (token && !contentEditing) loadContentList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  /** 打开模块编辑：拉取该模块最新可编辑内容 */
  const openContentEdit = async (type: string) => {
    setContentLoading(true);
    try {
      const res = await Network.request({ url: `/api/admin/content/modules/${type}`, header: authHeader() });
      console.log('[admin] content detail res.data =', res.data);
      const data = (res.data as { data?: ContentDraft })?.data;
      if (!data) {
        Taro.showToast({ title: '未找到该模块内容', icon: 'none' });
        return;
      }
      setContentDraft(JSON.parse(JSON.stringify(data)) as ContentDraft);
      setContentEditing(true);
      setContentDirty(false);
    } catch (err: any) {
      console.error('[admin] 打开模块内容失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '加载失败', icon: 'none' });
    } finally {
      setContentLoading(false);
    }
  };

  /** 保存模块内容（PUT 全量可编辑字段） */
  const saveContent = async () => {
    const d = contentDraft;
    if (!d) return;
    if (!d.name.trim()) {
      Taro.showToast({ title: '模块名称不能为空', icon: 'none' });
      return;
    }
    const doSave = async () => {
    setContentSaving(true);
    try {
      const body = {
        name: d.name.trim(),
        desc: d.desc.trim(),
        intro: d.intro,
        contents: d.contents,
        notice: (d.notice || '').trim(),
        marquee: (d.marquee ?? []).map((t) => t.trim()).filter(Boolean),
        popup: (d.popup || '').trim(),
        features: d.features.map((f) => ({
          icon: (f.icon || '').trim() || undefined,
          title: f.title.trim(),
          desc: f.desc.trim(),
        })),
        resources: d.resources.map((r) => ({
          id: r.id,
          title: r.title.trim(),
          kind: r.kind,
          ...(r.fileKey ? { fileKey: r.fileKey } : {}),
          ...(r.url && r.url.trim() ? { url: r.url.trim() } : {}),
          ...(r.category && r.category !== '无分类' ? { category: r.category } : {}),
          ...(r.content && r.content.trim() ? { content: r.content.trim() } : {}),
          ...(r.enabled === false ? { enabled: false } : {}),
        })),
        columns: d.columns.map((c) => ({
          id: c.id,
          no: (c.no || '').trim(),
          title: (c.title || '').trim(),
          desc: (c.desc || '').trim(),
          updatedAt: (c.updatedAt || '').trim() || undefined,
          enabled: c.enabled === false ? false : undefined,
          body: c.body,
          faq: c.faq.map((f) => ({ q: (f.q || '').trim(), a: (f.a || '').trim() })),
          contact: (c.contact || '').trim() || undefined,
          usageRules:
            c.usageRules && (c.usageRules.copyright || c.usageRules.editable || c.usageRules.needReview)
              ? {
                  copyright: (c.usageRules.copyright || '').trim(),
                  editable: (c.usageRules.editable || '').trim(),
                  needReview: !!c.usageRules.needReview,
                }
              : undefined,
          resources: c.resources.map((r) => ({
            id: r.id,
            title: r.title.trim(),
            kind: r.kind,
            ...(r.fileKey ? { fileKey: r.fileKey } : {}),
            ...(r.url && r.url.trim() ? { url: r.url.trim() } : {}),
            ...(r.category && r.category !== '无分类' ? { category: r.category } : {}),
            ...(r.content && r.content.trim() ? { content: r.content.trim() } : {}),
            ...(r.enabled === false ? { enabled: false } : {}),
          })),
        })),
      };
      const res = await Network.request({
        url: `/api/admin/content/modules/${d.type}`,
        method: 'PUT',
        header: authHeader(),
        data: body,
      });
      console.log('[admin] save content res.data =', res.data);
      setContentDraft((res.data as { data?: ContentDraft })?.data ?? d);
      setContentDirty(false);
      Taro.showToast({ title: '模块内容已保存', icon: 'success' });
      await loadContentList();
    } catch (err: any) {
      console.error('[admin] 保存模块内容失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '保存失败', icon: 'none' });
    } finally {
      setContentSaving(false);
    }
    };
    // 发布前脱敏核对（涉及学员/案例的内容需确认后再发布）
    const hasEditableContent =
      d.resources.length > 0 ||
      d.columns.some((c) => c.body.length > 0 || c.faq.length > 0 || c.resources.length > 0);
    if (!hasEditableContent) {
      await doSave();
      return;
    }
    Taro.showModal({
      title: '发布前脱敏核对',
      content: '本次发布包含文案 / 文档 / 问答等内容。涉及学员、案例的信息请先完成脱敏核对（隐去姓名、联系方式等个人信息）再对外展示。',
      confirmText: '已核对，发布',
      cancelText: '再检查',
      confirmColor: '#14532D',
      success: async (r) => {
        if (r.confirm) await doSave();
      },
    });
  };

  const backToContentList = () => {
    if (contentDirty) {
      Taro.showModal({
        title: '未保存的修改',
        content: '返回将丢失未保存的修改，确认放弃？',
        confirmColor: '#A33B3B',
        success: (r) => {
          if (r.confirm) {
            setContentEditing(false);
            setContentDraft(null);
            setContentDirty(false);
          }
        },
      });
      return;
    }
    setContentEditing(false);
    setContentDraft(null);
    setContentDirty(false);
  };

  /** 更新草稿字段（自动标记 dirty） */
  const touchDraft = (patch: Partial<ContentDraft>) => {
    setContentDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setContentDirty(true);
  };

  /** 权益条目：更新 / 新增 / 删除 */
  const patchFeature = (i: number, patch: Partial<ContentFeature>) => {
    const d = contentDraft;
    if (!d) return;
    const features = d.features.map((f, idx) => (idx === i ? { ...f, ...patch } : f));
    touchDraft({ features });
  };
  const addFeature = () => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ features: [...d.features, { icon: '', title: '', desc: '' }] });
  };
  const removeFeature = (i: number) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ features: d.features.filter((_, idx) => idx !== i) });
  };

  /** 资源：删除 / 改标题 / 切换类型 */
  const removeResource = (id: string) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ resources: d.resources.filter((r) => r.id !== id) });
  };
  const patchResourceTitle = (id: string, title: string) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ resources: d.resources.map((r) => (r.id === id ? { ...r, title } : r)) });
  };
  const toggleResourceKind = (id: string) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({
      resources: d.resources.map((r) => (r.id === id ? { ...r, kind: nextResourceKind(r.kind) } : r)),
    });
  };
  /** 资源通用字段更新（category / content / url / enabled 等） */
  const patchResource = (id: string, patch: Partial<ContentResource>) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ resources: d.resources.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  };
  /** 模块资源排序：上移 / 下移（resources 数组顺序即前台展示顺序） */
  const moveResource = (id: string, dir: -1 | 1) => {
    const d = contentDraft;
    if (!d) return;
    const arr = [...d.resources];
    const i = arr.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    touchDraft({ resources: arr });
  };
  /** 栏目资源排序：上移 / 下移 */
  const moveColumnResource = (colIdx: number, id: string, dir: -1 | 1) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({
      columns: d.columns.map((c, idx) => {
        if (idx !== colIdx) return c;
        const arr = [...c.resources];
        const i = arr.findIndex((r) => r.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= arr.length) return c;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        return { ...c, resources: arr };
      }),
    });
  };

  /* ---------- 栏目编辑 ---------- */
  const patchColumn = (i: number, patch: Partial<ContentColumn>) => {
    const d = contentDraft;
    if (!d) return;
    touchDraft({ columns: d.columns.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) });
  };
  const addColumn = () => {
    const d = contentDraft;
    if (!d) return;
    const id = `col-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    touchDraft({
      columns: [
        ...d.columns,
        { id, no: String(d.columns.length + 1).padStart(2, '0'), title: '', desc: '', body: [], faq: [], resources: [] },
      ],
    });
    setContentColOpen(id);
  };
  const removeColumn = (i: number) => {
    const d = contentDraft;
    if (!d) return;
    Taro.showModal({
      title: '删除栏目',
      content: '确认删除该栏目？删除后学员端将不再展示。',
      confirmColor: '#A33B3B',
      success: (r) => {
        if (!r.confirm) return;
        touchDraft({ columns: d.columns.filter((_, idx) => idx !== i) });
      },
    });
  };
  /** 栏目排序：上移 / 下移 */
  const moveColumn = (i: number, dir: -1 | 1) => {
    const d = contentDraft;
    if (!d) return;
    const j = i + dir;
    if (j < 0 || j >= d.columns.length) return;
    const columns = [...d.columns];
    [columns[i], columns[j]] = [columns[j], columns[i]];
    touchDraft({ columns });
  };
  /** 复制栏目（插入到原栏目后，再改编号/标题即可复用结构） */
  const dupColumn = (i: number) => {
    const d = contentDraft;
    if (!d) return;
    const src = d.columns[i];
    const copy: ContentColumn = {
      ...JSON.parse(JSON.stringify(src)),
      id: `col-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      updatedAt: '',
    };
    const columns = [...d.columns];
    columns.splice(i + 1, 0, copy);
    touchDraft({ columns });
  };
  /** 正文：追加一行（快捷插入小标题 / 列表行） */
  const appendColumnBodyLine = (colIdx: number, prefix: string) => {
    const d = contentDraft;
    if (!d) return;
    const c = d.columns[colIdx];
    if (!c) return;
    patchColumn(colIdx, { body: [...c.body, prefix] });
  };

  /** 栏目 FAQ：更新 / 新增 / 删除 */
  const patchColumnFaq = (colIdx: number, faqIdx: number, patch: Partial<ContentFaq>) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, faq: c.faq.map((f, fi) => (fi === faqIdx ? { ...f, ...patch } : f)) } : c,
    );
    touchDraft({ columns });
  };
  const addColumnFaq = (colIdx: number) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) => (ci === colIdx ? { ...c, faq: [...c.faq, { q: '', a: '' }] } : c));
    touchDraft({ columns });
  };
  const removeColumnFaq = (colIdx: number, faqIdx: number) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, faq: c.faq.filter((_, fi) => fi !== faqIdx) } : c,
    );
    touchDraft({ columns });
  };

  /* ---------- 栏目物料 ---------- */
  const patchColumnResource = (colIdx: number, id: string, patch: Partial<ContentResource>) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, resources: c.resources.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : c,
    );
    touchDraft({ columns });
  };
  const toggleColumnResourceKind = (colIdx: number, id: string) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, resources: c.resources.map((r) => (r.id === id ? { ...r, kind: nextResourceKind(r.kind) } : r)) } : c,
    );
    touchDraft({ columns });
  };
  /** 栏目使用规范（营销物资库：版权 / 可改动 / 审核） */
  const patchColumnUsage = (
    colIdx: number,
    patch: Partial<NonNullable<ContentColumn['usageRules']>>,
  ) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, usageRules: { ...(c.usageRules || {}), ...patch } } : c,
    );
    touchDraft({ columns });
  };
  const removeColumnResource = (colIdx: number, id: string) => {
    const d = contentDraft;
    if (!d) return;
    const columns = d.columns.map((c, ci) =>
      ci === colIdx ? { ...c, resources: c.resources.filter((r) => r.id !== id) } : c,
    );
    touchDraft({ columns });
  };

  /** 选择并上传物料文件（target: 'module' 模块级 / number 栏目下标） */
  const pickResourceFile = (target: 'module' | number) => {
    const env = getEnv();
    setContentPicking(true);
    const done = () => setContentPicking(false);
    if (env === ENV_TYPE.WEAPP) {
      try {
        Taro.chooseMessageFile({
          count: 1,
          type: 'all',
          success: (res) => {
            const f = res.tempFiles?.[0];
            if (f?.path) uploadContentResource(f.path, f.name || 'file', target);
            else done();
          },
          fail: (e) => {
            console.error('[admin] chooseMessageFile(资源) 失败', e);
            done();
          },
        });
      } catch (e) {
        console.error(e);
        done();
      }
    } else if (env === ENV_TYPE.WEB) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const input = document.createElement('input') as any;
      input.type = 'file';
      input.onchange = () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const file = input.files?.[0] as any;
        if (file) uploadContentResourceH5(file as File, target);
        else done();
      };
      input.click();
    } else {
      Taro.showToast({ title: '请使用微信小程序或 H5 端上传', icon: 'none' });
      done();
    }
  };

  /** WEAPP：上传到后端换取 fileKey + 签名 URL */
  const uploadContentResource = async (filePath: string, fileName: string, target: 'module' | number) => {
    try {
      const res = await Network.uploadFile({
        url: '/api/admin/content/upload',
        filePath,
        name: 'file',
        header: authHeader(),
      });
      console.log('[admin] content upload res.data =', res.data);
      applyUploadedResource((res.data as { data?: { fileKey: string; url: string; fileName: string } })?.data, fileName, target);
    } catch (err: any) {
      console.error('[admin] 上传物料失败', err);
      Taro.showToast({ title: (err as any)?.data?.msg || '上传失败', icon: 'none' });
    } finally {
      setContentPicking(false);
    }
  };

  /** H5：Coze SW 拦截 blob 上传，必须手动 FormData + fetch 相对路径 */
  const uploadContentResourceH5 = async (file: File, target: 'module' | number) => {
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      const resp = await fetch('/api/admin/content/upload', {
        method: 'POST',
        headers: authHeader() as unknown as HeadersInit,
        body: fd,
      });
      const json = await resp.json();
      console.log('[admin] content upload(h5) res =', json);
      applyUploadedResource((json as { data?: { fileKey: string; url: string; fileName: string } })?.data, file.name, target);
    } catch (err) {
      console.error('[admin] H5 上传物料失败', err);
      Taro.showToast({ title: '上传失败，请重试', icon: 'none' });
    } finally {
      setContentPicking(false);
    }
  };

  /** 上传成功 → 追加到草稿资源列表（target: 'module' 或栏目下标） */
  const applyUploadedResource = (
    data?: { fileKey?: string; url?: string; fileName?: string },
    fallbackName?: string,
    target: 'module' | number = 'module',
  ) => {
    if (!data?.fileKey) {
      Taro.showToast({ title: '上传失败：未返回文件地址', icon: 'none' });
      return;
    }
    const d = contentDraft;
    if (!d) return;
    const title = data.fileName || fallbackName || '未命名资料';
    const kind = detectResourceKind(title);
    const item: ContentResource = {
      id: `r-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      title,
      kind,
      fileKey: data.fileKey,
      url: data.url,
    };
    if (target === 'module') {
      touchDraft({ resources: [...d.resources, item] });
    } else {
      const columns = d.columns.map((c, ci) =>
        ci === target ? { ...c, resources: [...c.resources, item] } : c,
      );
      touchDraft({ columns });
    }
    Taro.showToast({ title: kind === 'image' ? '图片已添加' : '文档已添加', icon: 'success' });
  };

  /** 预览/打开资源（管理员即时查看）：图片预览 / 文档下载打开，兼容小程序与 H5 */
  const previewResource = (r?: ResLike) => {
    openResource(r);
  };

  /* ---------- 登录页 ---------- */
  if (!token) {
    return (
      <View className="min-h-screen bg-[#F7F4EE] flex items-center justify-center px-6">
        <View className="w-full max-w-sm">
          <View className="flex flex-col items-center mb-8">
            <View className="w-14 h-14 rounded-2xl bg-[#14532D] flex items-center justify-center mb-3">
              <ShieldCheck size={26} color="#C8922B" />
            </View>
            <Text className="block text-xl font-semibold text-[#1C1917]">晓悟见心理 · 管理后台</Text>
            <Text className="block text-xs text-[#78716C] mt-2">请输入管理口令</Text>
          </View>
          <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
            <CardContent className="p-5">
              <View className="mb-4">
                <Input
                  placeholder="管理口令"
                  value={passcode}
                  password
                  onInput={(e) => setPasscode(e.detail.value)}
                  onConfirm={doLogin}
                />
              </View>
              <Button className="w-full bg-[#14532D]" onClick={doLogin} disabled={loginLoading || !passcode.trim()}>
                <ShieldCheck size={14} color="#FFFFFF" />
                <Text className="text-white">登录</Text>
              </Button>
            </CardContent>
          </Card>
        </View>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-[#F7F4EE] pb-10">
      {/* 顶栏 */}
      <View className="bg-[#14532D] px-4 pt-8 pb-4">
        <View className="flex flex-row items-center justify-between">
          <View className="flex flex-row items-center">
            <View className="w-8 h-8 rounded-lg bg-[#0F3D2E] flex items-center justify-center mr-2">
              <ShieldCheck size={16} color="#C8922B" />
            </View>
            <View>
              <Text className="block text-sm font-semibold text-white">晓悟见心理 · 管理后台</Text>
              <Text className="block text-[11px] text-[#C8D6CC] mt-1">示例口令仅供演示，上线前请全部更换</Text>
            </View>
          </View>
          <Button size="sm" variant="ghost" onClick={doLogout}>
            <LogOut size={14} color="#FFFFFF" />
            <Text className="ml-1 text-xs text-white">退出</Text>
          </Button>
        </View>
      </View>

      <View className="px-4 mt-4">
        <Tabs defaultValue="passcodes">
          <TabsList className="w-full bg-[rgba(231,226,216,0.6)] rounded-lg p-1">
            <TabsTrigger value="passcodes" className="flex-1">
              <KeyRound size={13} color="#14532D" className="mr-1" />
              <Text>身份口令</Text>
            </TabsTrigger>
            <TabsTrigger value="express" className="flex-1">
              <Package size={13} color="#14532D" className="mr-1" />
              <Text>快递订单</Text>
            </TabsTrigger>
            <TabsTrigger value="content" className="flex-1">
              <FolderPen size={13} color="#14532D" className="mr-1" />
              <Text>模块内容</Text>
            </TabsTrigger>
            <TabsTrigger value="qakb" className="flex-1">
              <BookOpenText size={13} color="#14532D" className="mr-1" />
              <Text>课程知识库</Text>
            </TabsTrigger>
          </TabsList>

          {/* ---------- Tab1 身份口令 ---------- */}
          <TabsContent value="passcodes">
            <View className="mt-4 rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 flex flex-row items-start">
              <TriangleAlert size={14} color="#7C5A1C" className="mt-1 mr-2" />
              <Text className="block flex-1 text-xs leading-relaxed text-orange-800">
                一人一口令，可同时拥有多个身份（如弟子兼带督）。示例口令仅为演示，上线前必须全部更换，并一对一发放给本人。
              </Text>
            </View>

            {/* 新增用户 / 批量导入入口 */}
            <View className="mt-4 flex flex-row items-center justify-between">
              <Text className="block text-sm font-semibold text-[#14532D]">用户口令列表（{users.length}）</Text>
              <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
                <View style={{ flexShrink: 0 }}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-[#14532D] text-[#14532D]"
                    onClick={() => setShowUserImport((v) => !v)}
                  >
                    <FileUp size={13} color="#14532D" className="mr-1" />
                    <Text className="text-xs">{showUserImport ? '收起' : '批量导入'}</Text>
                  </Button>
                </View>
                <View style={{ flexShrink: 0 }}>
                  <Button
                    size="sm"
                    className="bg-[#14532D]"
                    onClick={() => setShowAdd((v) => !v)}
                  >
                    <Plus size={14} color="#FFFFFF" className="mr-1" />
                    <Text className="text-xs text-white">{showAdd ? '收起' : '新增用户'}</Text>
                  </Button>
                </View>
              </View>
            </View>

            {showUserImport && (
              <View className="mt-3 space-y-3">
                <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-5">
                    <View className="flex flex-col items-center py-2">
                      <View className="w-14 h-14 rounded-full bg-[rgba(20,83,45,0.1)] flex items-center justify-center mb-3">
                        <CloudUpload size={24} color="#14532D" />
                      </View>
                      <Text className="block text-sm font-semibold text-[#1C1917]">CSV / Excel 批量导入用户口令</Text>
                      <Text className="block text-xs text-[#78716C] mt-2 text-center leading-relaxed">
                        支持 .csv / .xlsx，表头：姓名,口令,身份{'\n'}身份可用「带督/三导/弟子/学员/导师」或英文 key，{'\n'}多个身份用顿号分隔（如：弟子、带督）
                      </Text>
                      <View className="mt-3 w-full rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] px-3 py-2">
                        <Text className="block text-[10px] text-[#78716C] leading-relaxed">
                          示例：{'\n'}姓名,口令,身份{'\n'}张三,ZS-2026,学员{'\n'}李四,LS-2026,弟子、带督
                        </Text>
                      </View>
                      <Button className="bg-[#14532D] mt-4" onClick={pickUserFile} disabled={picking}>
                        <FileUp size={14} color="#FFFFFF" />
                        <Text className="text-white">{picking ? '解析中…' : '选择文件'}</Text>
                      </Button>
                    </View>
                  </CardContent>
                </Card>

                {userPreview && (
                  <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                    <CardContent className="p-5">
                      <Text className="block text-sm font-semibold text-[#14532D] mb-2">解析结果</Text>
                      <View className="flex flex-row gap-3 mb-3">
                        <Badge className="bg-[#14532D] text-white border-0">共 {userPreview.total} 行</Badge>
                        <Badge className="bg-[#2F7A55] text-white border-0">有效 {userPreview.valid} 行</Badge>
                        <Badge className="bg-[#A33B3B] text-white border-0">错误 {userPreview.errors.length} 行</Badge>
                      </View>
                      {userPreview.errors.length > 0 && (
                        <View className="rounded-lg bg-[#FDF2F2] border border-[#E7E2D8] px-3 py-2 mb-3">
                          {userPreview.errors.map((e, i) => (
                            <Text key={i} className="block text-[11px] text-[#A33B3B] leading-relaxed">
                              第 {e.row} 行：{e.msg}
                            </Text>
                          ))}
                        </View>
                      )}
                      <Button
                        className="w-full bg-[#14532D]"
                        disabled={userPreview.rows.length === 0 || userImporting}
                        onClick={confirmUserImport}
                      >
                        <CircleCheck size={14} color="#FFFFFF" />
                        <Text className="text-white">
                          {userImporting ? '导入中…' : `确认导入 ${userPreview.valid} 个用户（口令去重）`}
                        </Text>
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </View>
            )}

            {showAdd && (
              <Card className="mt-3 bg-white border-[rgba(20,83,45,0.4)] rounded-xl shadow-sm">
                <CardContent className="p-4">
                  <Text className="block text-sm font-semibold text-[#1C1917] mb-3">新增用户口令</Text>
                  <View className="space-y-2 mb-3">
                    <Input
                      placeholder="用户姓名（如：王五）"
                      value={addForm.name}
                      onInput={(e) => setAddForm({ ...addForm, name: e.detail.value })}
                    />
                    <Input
                      placeholder="专属口令（至少 4 位，确保唯一）"
                      value={addForm.passcode}
                      onInput={(e) => setAddForm({ ...addForm, passcode: e.detail.value })}
                    />
                  </View>
                  <Text className="block text-xs text-[#78716C] mb-2">可多选身份（该用户可进入的身份模块）</Text>
                  <View className="flex flex-row flex-wrap mb-4">
                    {IDENTITY_OPTIONS.map((o) => {
                      const active = addForm.identities.includes(o.type);
                      return (
                        <Badge
                          key={o.type}
                          className={`mr-1 mb-1 border-0 ${active ? 'bg-[#14532D] text-white' : 'bg-[#F7F4EE] text-[#57534E] border border-[#E7E2D8]'}`}
                          onClick={() => toggleIdentity(addForm.identities, (v) => setAddForm({ ...addForm, identities: v }), o.type)}
                        >
                          {o.name}
                        </Badge>
                      );
                    })}
                  </View>
                  <Button className="w-full bg-[#14532D] text-white rounded-lg" onClick={submitAdd}>
                    <Text>创建口令</Text>
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* 用户列表 */}
            <View className="mt-3 space-y-3">
              {users.map((u) => {
                const draft = editing[u.id];
                if (!draft) return null;
                return (
                  <Card key={u.id} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                    <CardContent className="p-4">
                      <View className="flex flex-row items-center justify-between mb-2">
                        <Text className="block text-sm font-semibold text-[#1C1917]">{draft.name || u.name}</Text>
                        <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                          <Badge className="bg-[#C8922B] text-white border-0 text-[10px]">
                            {draft.identities.length === 1 ? '单身份' : '多身份'}
                          </Badge>
                          {u.registeredAt ? (
                            <Badge className="bg-[#3E5C3A] text-white border-0 text-[10px]">已注册</Badge>
                          ) : (
                            <Badge className="bg-[#78716C] text-white border-0 text-[10px]">未注册</Badge>
                          )}
                        </View>
                      </View>
                      <Text className="block text-[11px] text-[#78716C] mb-2">
                        注册时间：{fmtTime(u.registeredAt)} · 最近登录：{fmtTime(u.lastLoginAt)}
                      </Text>
                      <View className="flex flex-row flex-wrap mb-2">
                        {IDENTITY_OPTIONS.map((o) => {
                          const active = draft.identities.includes(o.type);
                          return (
                            <Badge
                              key={o.type}
                              className={`mr-1 mb-1 border-0 ${active ? 'bg-[rgba(20,83,45,0.1)] text-[#14532D]' : 'bg-[#F7F4EE] text-[#78716C] border border-[#E7E2D8]'}`}
                              onClick={() => toggleIdentity(draft.identities, (v) => setEditing((prev) => ({ ...prev, [u.id]: { ...draft, identities: v } })), o.type)}
                            >
                              {o.name}
                            </Badge>
                          );
                        })}
                      </View>
                      <View className="space-y-2 mb-3">
                        <Input
                          value={draft.name}
                          onInput={(e) => setEditing((prev) => ({ ...prev, [u.id]: { ...draft, name: e.detail.value } }))}
                          placeholder="用户姓名"
                        />
                        <Input
                          value={draft.passcode}
                          onInput={(e) => setEditing((prev) => ({ ...prev, [u.id]: { ...draft, passcode: e.detail.value } }))}
                          placeholder="专属口令"
                        />
                      </View>
                      <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
                        <View style={{ flex: 1 }}>
                          <Button
                            className="w-full bg-[#14532D]"
                            disabled={savingId === u.id}
                            onClick={() => saveUser(u.id)}
                          >
                            <Text className="text-xs text-white">{savingId === u.id ? '保存中...' : '保存'}</Text>
                          </Button>
                        </View>
                        <View style={{ flexShrink: 0 }}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-[#A33B3B] text-[#A33B3B]"
                            disabled={deletingId === u.id}
                            onClick={() => confirmDelete(u)}
                          >
                            <Trash2 size={14} color="#A33B3B" className="mr-1" />
                            <Text className="text-xs">删除</Text>
                          </Button>
                        </View>
                      </View>
                    </CardContent>
                  </Card>
                );
              })}
              {!users.length && (
                <Text className="block text-xs text-[#78716C] text-center py-6">暂无用户口令，点击右上角「新增用户」创建</Text>
              )}
            </View>
          </TabsContent>

          {/* ---------- Tab2 快递订单 ---------- */}
          <TabsContent value="express">
            {/* 二级视图切换 */}
            <View className="mt-4">
              <Tabs value={exprView} onValueChange={(v) => setExprView(v as typeof exprView)}>
                <TabsList className="w-full bg-[rgba(231,226,216,0.6)] rounded-lg p-1">
                  <TabsTrigger value="list" className="flex-1">
                    <Package size={13} color="#14532D" className="mr-1" />
                    <Text>订单列表</Text>
                  </TabsTrigger>
                  <TabsTrigger value="import" className="flex-1">
                    <FileUp size={13} color="#14532D" className="mr-1" />
                    <Text>批量导入</Text>
                  </TabsTrigger>
                  <TabsTrigger value="pending" className="flex-1">
                    <ClipboardList size={13} color="#14532D" className="mr-1" />
                    <Text>待补清单</Text>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </View>

            {/* 视图1：订单列表 + 录入 + 筛选 */}
            {exprView === 'list' && (
              <>
                {/* 录入表单 */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4">
                    <Text className="block text-sm font-semibold text-[#14532D] mb-3">录入快递订单</Text>
                    <View className="flex flex-row flex-wrap gap-2 mb-3">
                      <View className="w-[49%]">
                        <Input placeholder="收件人 *" value={form.receiver} onInput={(e) => setForm({ ...form, receiver: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="手机号" value={form.phone} onInput={(e) => setForm({ ...form, phone: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="快递公司" value={form.company} onInput={(e) => setForm({ ...form, company: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="快递单号" value={form.trackingNo} onInput={(e) => setForm({ ...form, trackingNo: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="物品名称" value={form.item} onInput={(e) => setForm({ ...form, item: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="商品 / 订单号" value={form.productNo} onInput={(e) => setForm({ ...form, productNo: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Input placeholder="下单日期 YYYY-MM-DD *" value={form.orderDate} onInput={(e) => setForm({ ...form, orderDate: e.detail.value })} />
                      </View>
                      <View className="w-[49%]">
                        <Select value={curStatus} onValueChange={(v) => setCurStatus(v as ExpressOrder['status'])}>
                          <SelectTrigger size="sm">
                            <SelectValue placeholder="初始状态" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="pending">待发货</SelectItem>
                              <SelectItem value="shipping">运输中</SelectItem>
                              <SelectItem value="delivered">已签收</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </View>
                    </View>
                    <Input placeholder="收货地址（选填）" value={form.address} onInput={(e) => setForm({ ...form, address: e.detail.value })} />
                    <Button className="w-full bg-[#14532D] mt-3" onClick={addOrder}>
                      <Plus size={14} color="#FFFFFF" />
                      <Text className="text-white">录入订单</Text>
                    </Button>
                  </CardContent>
                </Card>

                {/* 筛选（单日精确 / 状态 / 关键词） */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4">
                    <View className="flex flex-row flex-wrap gap-2 mb-3">
                      <View className="w-[49%]">
                        <Input placeholder="下单日期 YYYY-MM-DD（单日精确）" value={fDate} onInput={(e) => setFDate(e.detail.value)} />
                      </View>
                      <View className="w-[49%]">
                        <Select value={fStatus} onValueChange={(v) => setFStatus(v as string)}>
                          <SelectTrigger size="sm">
                            <SelectValue placeholder="全部状态" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="all">全部状态</SelectItem>
                              <SelectItem value="pending">待发货</SelectItem>
                              <SelectItem value="shipping">运输中</SelectItem>
                              <SelectItem value="delivered">已签收</SelectItem>
                              <SelectItem value="refunded">已退款</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </View>
                    </View>
                    <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
                      <View className="flex-1">
                        <Input placeholder="收件人 / 单号 / 商品号模糊搜索" value={fKeyword} onInput={(e) => setFKeyword(e.detail.value)} onConfirm={loadOrders} />
                      </View>
                      <View style={{ flexShrink: 0 }}>
                        <Button size="sm" className="bg-[#14532D]" onClick={loadOrders} disabled={listLoading}>
                          <Text className="text-xs text-white">筛选</Text>
                        </Button>
                      </View>
                    </View>
                  </CardContent>
                </Card>

                {/* 订单列表 */}
                <View className="mt-4 space-y-3">
                  {listLoading && <Text className="block text-sm text-[#78716C] text-center py-8">加载中...</Text>}
                  {!listLoading && orders.length === 0 && (
                    <View className="flex flex-col items-center justify-center py-12">
                      <SearchX size={32} color="#C6CFDA" />
                      <Text className="block text-sm text-[#78716C] mt-3 text-center leading-relaxed">
                        暂无快递订单{'\n'}录入新订单，或切换到「批量导入」上传表格
                      </Text>
                    </View>
                  )}
                  {orders.map((o) => {
                    const pPhone = pPatch[o.id]?.phone ?? '';
                    const pAddress = pPatch[o.id]?.address ?? '';
                    return (
                      <Card key={o.id} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                        <CardContent className="p-4">
                          <View className="flex flex-row items-center justify-between mb-2">
                            <View>
                              <Text className="block text-base font-semibold text-[#1C1917]">{o.receiver}</Text>
                              <Text className="block text-xs text-[#78716C] mt-1">
                                {o.company || '—'} · {o.trackingNo || '无单号'}
                              </Text>
                            </View>
                            <Badge className={STATUS_CLASS[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                          </View>
                          <View className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] px-3 py-2 mb-3">
                            <Text className="block text-xs text-[#57534E]">
                              {o.item || '—'} · 商品 / 订单号：{o.productNo || '—'}
                            </Text>
                            <Text className="block text-xs text-[#57534E] mt-1">
                              手机：{o.phone || <Text className="text-[#A97B25]">待补</Text>} · 下单：{o.orderDate || '—'}
                            </Text>
                            {o.address && <Text className="block text-xs text-[#57534E] mt-1">地址：{o.address}</Text>}
                          </View>

                          {/* 操作区 */}
                          <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', flexWrap: 'wrap' }}>
                            {o.status === 'pending' && (
                              <View style={{ flex: 1, minWidth: '80px' }}>
                                <Button size="sm" className="w-full bg-[#1F6FB2]" onClick={() => updateStatus(o.id, 'shipping')}>
                                  <Truck size={13} color="#FFFFFF" className="mr-1" />
                                  <Text className="text-xs text-white">发货</Text>
                                </Button>
                              </View>
                            )}
                            {o.status === 'shipping' && (
                              <View style={{ flex: 1, minWidth: '80px' }}>
                                <Button size="sm" className="w-full bg-[#2F7A55]" onClick={() => updateStatus(o.id, 'delivered')}>
                                  <CircleCheck size={13} color="#FFFFFF" className="mr-1" />
                                  <Text className="text-xs text-white">签收</Text>
                                </Button>
                              </View>
                            )}
                            {o.status !== 'refunded' && (
                              <View style={{ flex: 1, minWidth: '80px' }}>
                                <Button size="sm" variant="outline" className="w-full border-[#A33B3B]" onClick={() => refundOrder(o.id)}>
                                  <CircleX size={13} color="#A33B3B" className="mr-1" />
                                  <Text className="text-xs text-[#A33B3B]">退款</Text>
                                </Button>
                              </View>
                            )}
                            <View style={{ flexShrink: 0 }}>
                              <Button size="sm" variant="ghost" onClick={() => removeOrder(o.id)}>
                                <Trash2 size={14} color="#A33B3B" />
                              </Button>
                            </View>
                          </View>

                          {/* 列表内快速补录（管理端） */}
                          {!o.infoCompleted && (o.status === 'pending' || o.status === 'shipping') && (
                            <View className="mt-3 rounded-lg bg-orange-50 border border-orange-200 p-3">
                              <Text className="block text-[11px] text-orange-800 mb-2">缺少收件信息，可在此补录：</Text>
                              <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', flexWrap: 'wrap' }} className="mb-2">
                                <View className="flex-1 min-w-24">
                                  <Input placeholder="手机号" value={pPhone} onInput={(e) => setPPatch((prev) => ({ ...prev, [o.id]: { phone: e.detail.value, address: pAddress } }))} />
                                </View>
                                <View className="flex-1 min-w-24">
                                  <Input placeholder="收货地址" value={pAddress} onInput={(e) => setPPatch((prev) => ({ ...prev, [o.id]: { address: e.detail.value, phone: pPhone } }))} />
                                </View>
                              </View>
                              <Button size="sm" className="w-full bg-[#14532D]" onClick={() => savePendingPatch(o.id)}>
                                <Text className="text-xs text-white">保存补录</Text>
                              </Button>
                            </View>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </View>
              </>
            )}

            {/* 视图2：批量导入 */}
            {exprView === 'import' && (
              <View className="mt-4 space-y-3">
                <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-5">
                    <View className="flex flex-col items-center py-4">
                      <View className="w-14 h-14 rounded-full bg-[rgba(20,83,45,0.1)] flex items-center justify-center mb-3">
                        <CloudUpload size={24} color="#14532D" />
                      </View>
                      <Text className="block text-sm font-semibold text-[#1C1917]">CSV / Excel 批量导入</Text>
                      <Text className="block text-xs text-[#78716C] mt-2 text-center leading-relaxed">
                        支持 .csv / .xlsx，表头依次为：{'\n'}收件人,手机号,收货地址,快递公司,快递单号,物品名称,商品/订单号,下单日期
                      </Text>
                      <Button className="bg-[#14532D] mt-4" onClick={pickImportFile} disabled={picking}>
                        <FileUp size={14} color="#FFFFFF" />
                        <Text className="text-white">{picking ? '解析中…' : '选择文件'}</Text>
                      </Button>
                    </View>
                  </CardContent>
                </Card>

                {preview && (
                  <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                    <CardContent className="p-5">
                      <Text className="block text-sm font-semibold text-[#14532D] mb-2">解析结果</Text>
                      <View className="flex flex-row gap-3 mb-3">
                        <Badge className="bg-[#14532D] text-white border-0">共 {preview.total} 行</Badge>
                        <Badge className="bg-[#2F7A55] text-white border-0">有效 {preview.valid} 行</Badge>
                        <Badge className="bg-[#A33B3B] text-white border-0">错误 {preview.errors.length} 行</Badge>
                      </View>
                      {preview.errors.length > 0 && (
                        <View className="rounded-lg bg-[#FDF2F2] border border-[#E7E2D8] px-3 py-2 mb-3">
                          {preview.errors.map((e, i) => (
                            <Text key={i} className="block text-[11px] text-[#A33B3B] leading-relaxed">
                              第 {e.row} 行：{e.msg}
                            </Text>
                          ))}
                        </View>
                      )}
                      <Button
                        className="w-full bg-[#14532D]"
                        disabled={preview.rows.length === 0 || importing}
                        onClick={confirmImport}
                      >
                        <CircleCheck size={14} color="#FFFFFF" />
                        <Text className="text-white">
                          {importing ? '导入中…' : `确认导入 ${preview.valid} 条（按单号去重）`}
                        </Text>
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </View>
            )}

            {/* 视图3：待补清单 */}
            {exprView === 'pending' && (
              <View className="mt-4">
                <View className="rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 flex flex-row items-start mb-3">
                  <TriangleAlert size={14} color="#7C5A1C" className="mt-1 mr-2" />
                  <Text className="block flex-1 text-xs leading-relaxed text-orange-800">
                    以下订单缺少收件信息（手机号 / 地址），补全后才能正常发货。学员侧已接入「补全收件信息」流程。
                  </Text>
                </View>
                {pendingInfo.pending.length === 0 && pendingInfo.completed.length === 0 && (
                  <Card className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                    <CardContent className="p-6 flex flex-col items-center">
                      <CircleCheck size={28} color="#2F7A55" />
                      <Text className="block text-sm text-[#78716C] mt-3">暂无待补收件信息的订单</Text>
                    </CardContent>
                  </Card>
                )}
                <Text className="block text-sm font-semibold text-[#14532D] mb-2">待补全（{pendingInfo.pending.length}）</Text>
                <View className="space-y-3 mb-5">
                  {pendingInfo.pending.map((o) => {
                    const pPhone = pPatch[o.id]?.phone ?? '';
                    const pAddress = pPatch[o.id]?.address ?? '';
                    const missing: string[] = [];
                    if (!o.phone) missing.push('手机号');
                    if (!o.address) missing.push('地址');
                    return (
                      <Card key={o.id} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                        <CardContent className="p-4">
                          <View className="flex flex-row items-center justify-between mb-1">
                            <Text className="block text-sm font-semibold text-[#1C1917]">{o.receiver}</Text>
                            <Badge className="bg-[#A97B25] text-white border-0">缺：{missing.join(' / ')}</Badge>
                          </View>
                          <Text className="block text-xs text-[#78716C] mb-3">
                            {o.company || '—'} · {o.trackingNo || '无单号'} · 下单 {o.orderDate || '—'}
                          </Text>
                          <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }} className="mb-2">
                            <View className="flex-1">
                              <Input placeholder="手机号" value={pPhone} onInput={(e) => setPPatch((prev) => ({ ...prev, [o.id]: { phone: e.detail.value, address: pAddress } }))} />
                            </View>
                            <View className="flex-1">
                              <Input placeholder="收货地址" value={pAddress} onInput={(e) => setPPatch((prev) => ({ ...prev, [o.id]: { address: e.detail.value, phone: pPhone } }))} />
                            </View>
                          </View>
                          <Button size="sm" className="w-full bg-[#14532D]" onClick={() => savePendingPatch(o.id)}>
                            <Text className="text-xs text-white">保存补全</Text>
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </View>
                <Text className="block text-sm font-semibold text-[#14532D] mb-2">已补全（{pendingInfo.completed.length}）</Text>
                <View className="space-y-2">
                  {pendingInfo.completed.map((o) => (
                    <Card key={o.id} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                      <CardContent className="p-4 flex flex-row items-center justify-between">
                        <View>
                          <Text className="block text-sm font-medium text-[#1C1917]">{o.receiver}</Text>
                          <Text className="block text-xs text-[#78716C] mt-1">{o.trackingNo || '无单号'}</Text>
                        </View>
                        <Badge className="bg-[#2F7A55] text-white border-0">已补全</Badge>
                      </CardContent>
                    </Card>
                  ))}
                </View>
                {pendingInfo.completed.length === 0 && (
                  <Text className="block text-xs text-[#78716C] text-center py-4">暂无已补全记录</Text>
                )}
              </View>
            )}
          </TabsContent>

          {/* ---------- Tab3 模块内容 ---------- */}
          <TabsContent value="content">
            {!contentEditing ? (
              <>
                <View className="mt-4 rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 flex flex-row items-start">
                  <TriangleAlert size={14} color="#7C5A1C" className="mt-1 mr-2" />
                  <Text className="block flex-1 text-xs leading-relaxed text-orange-800">
                    模块详情页的文案与物料（如「营销物资」里的文档、图片）可在此随时增删改，保存后立即对学员端生效。
                  </Text>
                </View>
                <View className="mt-4 space-y-3">
                  {contentLoading && <Text className="block text-sm text-[#78716C] text-center py-8">加载中...</Text>}
                  {!contentLoading && contentList.length === 0 && (
                    <Text className="block text-xs text-[#78716C] text-center py-6">暂无模块，请刷新重试</Text>
                  )}
                  {contentList.map((m) => (
                    <Card key={m.type} className="bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                      <CardContent className="p-4">
                        <View className="flex flex-row items-center justify-between mb-2">
                          <View className="flex-1 mr-3">
                            <View className="flex flex-row items-center mb-1">
                              <Text className="block text-sm font-semibold text-[#1C1917]">{m.name}</Text>
                              <Badge className="ml-2 bg-[rgba(20,83,45,0.1)] text-[#14532D] border-0">{m.no}</Badge>
                            </View>
                            <Text className="block text-xs leading-relaxed text-[#78716C]">{m.desc}</Text>
                            <View className="flex flex-row gap-2 mt-2">
                              <Badge className="bg-[#F7F4EE] text-[#57534E] border border-[#E7E2D8]">物料 {m.resourceCount ?? 0} 项</Badge>
                            </View>
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" className="bg-[#14532D]" onClick={() => openContentEdit(m.type)}>
                              <FolderPen size={13} color="#FFFFFF" className="mr-1" />
                              <Text className="text-xs text-white">编辑</Text>
                            </Button>
                          </View>
                        </View>
                      </CardContent>
                    </Card>
                  ))}
                </View>
              </>
            ) : (
              <>
                {/* 编辑视图 */}
                <View className="mt-4 flex flex-row items-center justify-between">
                  <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flexShrink: 0 }}>
                      <Button size="sm" variant="ghost" onClick={backToContentList}>
                        <ArrowLeft size={16} color="#14532D" />
                        <Text className="ml-1 text-xs text-[#14532D]">返回列表</Text>
                      </Button>
                    </View>
                    {contentDraft && (
                      <View className="ml-2 flex flex-row items-center">
                        <Text className="block text-sm font-semibold text-[#1C1917]">{contentDraft.name}</Text>
                        <Badge className="ml-2 bg-[rgba(20,83,45,0.1)] text-[#14532D] border-0">{contentDraft.no}</Badge>
                      </View>
                    )}
                  </View>
                  <View style={{ flexShrink: 0 }}>
                    <Button size="sm" className="bg-[#C8922B]" onClick={saveContent} disabled={contentSaving}>
                      <CircleCheck size={14} color="#FFFFFF" className="mr-1" />
                      <Text className="text-xs text-white">{contentSaving ? '保存中...' : '保存'}</Text>
                    </Button>
                  </View>
                </View>
                {contentDirty && (
                  <Text className="block text-[11px] text-[#A97B25] mt-2">有未保存的修改</Text>
                )}

                {/* 基本信息 */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4 space-y-3">
                    <Text className="block text-sm font-semibold text-[#14532D]">基本信息</Text>
                    <View>
                      <Text className="block text-xs text-[#78716C] mb-1">模块名称（显示在列表与详情页标题）</Text>
                      <Input
                        value={contentDraft?.name ?? ''}
                        onInput={(e) => touchDraft({ name: e.detail.value })}
                        placeholder="模块名称"
                      />
                    </View>
                    <View>
                      <Text className="block text-xs text-[#78716C] mb-1">一句话简介（显示在模块列表）</Text>
                      <Input
                        value={contentDraft?.desc ?? ''}
                        onInput={(e) => touchDraft({ desc: e.detail.value })}
                        placeholder="模块简介"
                      />
                    </View>
                    <View>
                      <Text className="block text-xs text-[#78716C] mb-1">详细介绍（每行一段，显示在详情页顶部）</Text>
                      <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
                        <Textarea
                          className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                          style={{ width: '100%', minHeight: '96px', backgroundColor: 'transparent' }}
                          placeholder={'每行一段介绍\n例：\n带督班专属内容\n含营销排期与物料支持'}
                          value={(contentDraft?.intro ?? []).join('\n')}
                          onInput={(e) => touchDraft({ intro: e.detail.value.split('\n') })}
                        />
                      </View>
                    </View>
                    <View>
                      <Text className="block text-xs text-[#78716C] mb-1">专属内容（每行一条，显示为编号清单）</Text>
                      <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
                        <Textarea
                          className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                          style={{ width: '100%', minHeight: '80px', backgroundColor: 'transparent' }}
                          placeholder={'每行一条\n例：\n每月两次线下闭门会\n专属营销物料包'}
                          value={(contentDraft?.contents ?? []).join('\n')}
                          onInput={(e) => touchDraft({ contents: e.detail.value.split('\n') })}
                        />
                      </View>
                    </View>
                    <View>
                      <Text className="block text-xs text-[#78716C] mb-1">底部提示（如邀请制说明，可留空）</Text>
                      <Input
                        value={contentDraft?.notice ?? ''}
                        onInput={(e) => touchDraft({ notice: e.detail.value })}
                        placeholder="如：邀请制 / 审核制"
                      />
                    </View>
                    <View className="mt-3">
                      <Text className="block text-xs text-[#78716C] mb-1">
                        顶部跑马灯（带督门户最顶部流动横幅；每行一条，留空不显示）
                      </Text>
                      <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
                        <Textarea
                          className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                          style={{ width: '100%', minHeight: '60px', backgroundColor: 'transparent' }}
                          placeholder={'每行一条\n例：\n6月线下闭门会报名开启\n新课《咨询基本功》上线'}
                          value={(contentDraft?.marquee ?? []).join('\n')}
                          onInput={(e) => touchDraft({ marquee: e.detail.value.split('\n') })}
                        />
                      </View>
                    </View>
                    <View className="mt-3">
                      <Text className="block text-xs text-[#78716C] mb-1">
                        重要提醒弹窗（进入门户时弹出一次；内容更新后再弹，留空关闭）
                      </Text>
                      <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
                        <Textarea
                          className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                          style={{ width: '100%', minHeight: '60px', backgroundColor: 'transparent' }}
                          placeholder="如：本周五晚 8 点闭门例会，请务必参加"
                          value={contentDraft?.popup ?? ''}
                          onInput={(e) => touchDraft({ popup: e.detail.value })}
                        />
                      </View>
                    </View>
                  </CardContent>
                </Card>

                {/* 专属权益 */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4">
                    <Text className="block text-sm font-semibold text-[#14532D] mb-3">专属权益（{contentDraft?.features.length ?? 0}）</Text>
                    {(contentDraft?.features ?? []).map((f, i) => (
                      <View key={i} className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-3 mb-2">
                        <View className="mb-2">
                          <Input
                            placeholder="权益标题（如：每月闭门会）"
                            value={f.title}
                            onInput={(e) => patchFeature(i, { title: e.detail.value })}
                          />
                        </View>
                        <View className="mb-2">
                          <Input
                            placeholder="权益说明"
                            value={f.desc}
                            onInput={(e) => patchFeature(i, { desc: e.detail.value })}
                          />
                        </View>
                        <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }}>
                          <View className="flex-1">
                            <Input
                              placeholder="图标 key（可空，如：calendar / folder）"
                              value={f.icon ?? ''}
                              onInput={(e) => patchFeature(i, { icon: e.detail.value })}
                            />
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" variant="ghost" onClick={() => removeFeature(i)}>
                              <Trash2 size={15} color="#A33B3B" />
                            </Button>
                          </View>
                        </View>
                      </View>
                    ))}
                    <Button variant="outline" size="sm" className="w-full border-[#14532D] text-[#14532D]" onClick={addFeature}>
                      <Plus size={14} color="#14532D" className="mr-1" />
                      <Text className="text-xs">添加权益</Text>
                    </Button>
                  </CardContent>
                </Card>

                {/* 资料与物料 */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4">
                    <View className="flex flex-row items-center justify-between mb-3">
                      <Text className="block text-sm font-semibold text-[#14532D]">资料与物料（{contentDraft?.resources.length ?? 0}）</Text>
                      <View style={{ flexShrink: 0 }}>
                        <Button size="sm" className="bg-[#14532D]" onClick={() => pickResourceFile('module')} disabled={contentPicking}>
                          <CloudUpload size={13} color="#FFFFFF" className="mr-1" />
                          <Text className="text-xs text-white">{contentPicking ? '上传中…' : '添加物料'}</Text>
                        </Button>
                      </View>
                    </View>
                    {(contentDraft?.resources ?? []).length === 0 && (
                      <Text className="block text-xs text-[#78716C] py-4 text-center">
                        暂无物料。点击「添加物料」上传文档或图片，{'\n'}图片自动识别并展示网格预览。
                      </Text>
                    )}
                    {(contentDraft?.resources ?? []).map((r, ri) => {
  const total = contentDraft?.resources.length ?? 0;
  return (
                      <View key={r.id} className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-3 mb-2">
                        <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }} className="mb-2">
                          <View style={{ flexShrink: 0 }} onClick={() => toggleResourceKind(r.id)}>
                            <Badge className={`border-0 ${kindBadgeClass(r.kind)}`}>
                              {RESOURCE_KIND_LABEL[r.kind]}
                            </Badge>
                          </View>
                          <View className="flex-1">
                            <Input
                              placeholder="资料标题"
                              value={r.title}
                              onInput={(e) => patchResourceTitle(r.id, e.detail.value)}
                            />
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" variant="ghost" disabled={ri === 0} onClick={() => moveResource(r.id, -1)}>
                              <ChevronUp size={15} color="#14532D" />
                            </Button>
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" variant="ghost" disabled={ri === total - 1} onClick={() => moveResource(r.id, 1)}>
                              <ChevronDown size={15} color="#14532D" />
                            </Button>
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" variant="ghost" onClick={() => previewResource(r)}>
                              <Eye size={15} color="#14532D" />
                            </Button>
                          </View>
                          <View style={{ flexShrink: 0 }}>
                            <Button size="sm" variant="ghost" onClick={() => removeResource(r.id)}>
                              <Trash2 size={15} color="#A33B3B" />
                            </Button>
                          </View>
                        </View>
                        <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }} className="mb-1">
                          <View className="flex-1">
                            {r.kind !== 'qrcode' && (
                              <Select value={r.category ?? '无分类'} onValueChange={(v) => patchResource(r.id, { category: v })}>
                                <SelectTrigger size="sm">
                                  <SelectValue placeholder="选择分类" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    <SelectItem value="无分类">无分类</SelectItem>
                                    {RESOURCE_CATEGORIES.map((c) => (
                                      <SelectItem key={c} value={c}>
                                        {c}
                                      </SelectItem>
                                    ))}
                                  </SelectGroup>
                                </SelectContent>
                              </Select>
                            )}
                          </View>
                          <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                            <Text className="block text-[11px] text-[#78716C]">上架</Text>
                            <Switch checked={r.enabled !== false} onCheckedChange={(v) => patchResource(r.id, { enabled: v })} />
                          </View>
                        </View>
                        {r.kind === 'link' && (
                          <View className="bg-white rounded-lg border border-[#E7E2D8] px-2 py-1 mb-1">
                            <Input
                              placeholder="链接地址（https://…，前台点击跳转打开）"
                              value={r.url ?? ''}
                              onInput={(e) => patchResource(r.id, { url: e.detail.value })}
                            />
                          </View>
                        )}
                        {r.kind === 'text' ? (
                          <View className="bg-white rounded-lg border border-[#E7E2D8] px-2 py-1">
                            <Textarea
                              className="w-full bg-transparent border-0 shadow-none text-xs leading-relaxed text-[#1C1917] h-auto"
                              style={{ width: '100%', minHeight: '56px', backgroundColor: 'transparent' }}
                              placeholder="输入文案正文（前台可一键复制取用）"
                              value={r.content ?? ''}
                              onInput={(e) => patchResource(r.id, { content: e.detail.value })}
                            />
                          </View>
                        ) : (
                          <Text className="block text-[10px] text-[#78716C] break-all">{r.fileKey}</Text>
                        )}
                      </View>
                    );
                  })}
                  </CardContent>
                </Card>

                {/* 门户栏目（L3 栏目详情页内容，可随时维护） */}
                <Card className="mt-4 bg-white border-[#E7E2D8] rounded-xl shadow-sm">
                  <CardContent className="p-4">
                    <View className="flex flex-row items-center justify-between mb-3">
                      <Text className="block text-sm font-semibold text-[#14532D]">
                        门户栏目（{contentDraft?.columns.length ?? 0}）
                      </Text>
                      <View style={{ flexShrink: 0 }}>
                        <Button variant="outline" size="sm" className="border-[#14532D] text-[#14532D]" onClick={addColumn}>
                          <Plus size={13} color="#14532D" className="mr-1" />
                          <Text className="text-xs">添加栏目</Text>
                        </Button>
                      </View>
                    </View>
                    {(contentDraft?.columns ?? []).length === 0 && (
                      <Text className="block text-xs text-[#78716C] py-4 text-center">
                        暂无栏目。添加后学员端「门户栏目」卡片将展示，点击进入栏目详情页。
                      </Text>
                    )}
                    {(contentDraft?.columns ?? []).map((col, ci) => {
                      const open = contentColOpen === col.id;
                      return (
                        <View key={col.id} className="rounded-xl border border-[#E7E2D8] shadow-sm mb-2 overflow-hidden">
                          {/* 栏目行头（点击展开 / 收起） */}
                          <View className="p-3 flex flex-row items-center bg-[#F7F4EE]" onClick={() => setContentColOpen(open ? null : col.id)}>
                            <View className="w-8 h-8 rounded-lg bg-[#C8922B] flex items-center justify-center mr-2 shrink-0">
                              <Text className="block font-mono text-xs font-bold text-white">{col.no || '?'}</Text>
                            </View>
                            <View className="flex-1">
                              <Text className="block text-sm font-medium text-[#1C1917]">{col.title || '未命名栏目'}</Text>
                              <Text className="block text-[11px] text-[#78716C] mt-1 truncate">{col.desc || '暂无说明'}</Text>
                            </View>
                            <View className="flex flex-row items-center">
                              <View
                                style={{ flexShrink: 0, padding: '4px' }}
                                onClick={(e) => {
                                  if (e.stopPropagation) e.stopPropagation();
                                  removeColumn(ci);
                                }}
                              >
                                <Trash2 size={15} color="#A33B3B" />
                              </View>
                              {open ? (
                                <ChevronDown size={16} color="#78716C" className="ml-1" />
                              ) : (
                                <ChevronRight size={16} color="#78716C" className="ml-1" />
                              )}
                            </View>
                          </View>

                          {open && (
                            <View className="p-3 space-y-3 bg-white">
                              {/* 栏目工具行：排序 / 复制 */}
                              <View className="flex flex-row items-center flex-wrap" style={{ gap: '8px' }}>
                                <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => moveColumn(ci, -1)}>
                                  <ChevronUp size={13} color="#14532D" className="mr-1" />
                                  <Text className="text-xs">上移</Text>
                                </Button>
                                <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => moveColumn(ci, 1)}>
                                  <ChevronDown size={13} color="#14532D" className="mr-1" />
                                  <Text className="text-xs">下移</Text>
                                </Button>
                                <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => dupColumn(ci)}>
                                  <Copy size={13} color="#14532D" className="mr-1" />
                                  <Text className="text-xs">复制栏目</Text>
                                </Button>
                                <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', alignItems: 'center' }}>
                                  <Text className="block text-[11px] text-[#78716C]">上架</Text>
                                  <Switch checked={col.enabled !== false} onCheckedChange={(v) => patchColumn(ci, { enabled: v })} />
                                </View>
                              </View>
                              <View style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
                                <View className="w-20">
                                  <Text className="block text-[11px] text-[#78716C] mb-1">编号</Text>
                                  <Input value={col.no} onInput={(e) => patchColumn(ci, { no: e.detail.value })} placeholder="01" />
                                </View>
                                <View className="flex-1">
                                  <Text className="block text-[11px] text-[#78716C] mb-1">更新日期（如 2026-12）</Text>
                                  <Input value={col.updatedAt ?? ''} onInput={(e) => patchColumn(ci, { updatedAt: e.detail.value })} placeholder="2026-12" />
                                </View>
                              </View>
                              <View>
                                <Text className="block text-[11px] text-[#78716C] mb-1">栏目标题</Text>
                                <Input value={col.title} onInput={(e) => patchColumn(ci, { title: e.detail.value })} placeholder="栏目标题" />
                              </View>
                              <View>
                                <Text className="block text-[11px] text-[#78716C] mb-1">栏目说明（显示在门户卡片上）</Text>
                                <Input value={col.desc} onInput={(e) => patchColumn(ci, { desc: e.detail.value })} placeholder="栏目一句话说明" />
                              </View>
                              <View>
                                <Text className="block text-[11px] text-[#78716C] mb-1">正文（每行一段）</Text>
                                <View className="bg-[#F7F4EE] rounded-xl px-3 py-3">
                                  <Textarea
                                    className="w-full bg-transparent border-0 shadow-none text-sm leading-relaxed text-[#1C1917] h-auto"
                                    style={{ width: '100%', minHeight: '80px', backgroundColor: 'transparent' }}
                                    placeholder={'每行一段\n标记：行首写「## 」=加粗小标题；「- 」=圆点列表\n例：\n## 【A1 在售课程清单】\n- 课程A：线下大课 3 天\n- 课程B：线上训练营 21 天'}
                                    value={col.body.join('\n')}
                                    onInput={(e) => patchColumn(ci, { body: e.detail.value.split('\n') })}
                                  />
                                </View>
                                <View className="flex flex-row items-center justify-between mt-1">
                                  <Text className="block text-[11px] text-[#78716C]">「## 」小标题加粗，「- 」转圆点列表</Text>
                                  <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', flexShrink: 0 }}>
                                    <Button size="sm" variant="ghost" onClick={() => appendColumnBodyLine(ci, '## ')}>
                                      <Text className="text-xs text-[#14532D]">+ 小标题</Text>
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => appendColumnBodyLine(ci, '- ')}>
                                      <Text className="text-xs text-[#14532D]">+ 列表</Text>
                                    </Button>
                                  </View>
                                </View>
                              </View>
                              <View>
                                <Text className="block text-[11px] text-[#78716C] mb-1">兜底对接人（详情页底部展示，可留空）</Text>
                                <Input value={col.contact ?? ''} onInput={(e) => patchColumn(ci, { contact: e.detail.value })} placeholder="如：总部课程对接人" />
                              </View>

                              {/* 使用规范（营销物资库：版权 / 可改 / 审核，栏目详情页展示） */}
                              <View>
                                <Text className="block text-[11px] text-[#78716C] mb-2">使用规范（素材版权与使用约定）</Text>
                                <View className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-2 mb-2">
                                  <Text className="block text-[10px] text-[#78716C] mb-1">版权与使用范围</Text>
                                  <View className="bg-white rounded-lg px-2 py-1 border border-[#E7E2D8]">
                                    <Input value={col.usageRules?.copyright ?? ''} onInput={(e) => patchColumnUsage(ci, { copyright: e.detail.value })} placeholder="如：仅供内部学员使用，未经授权不得外传" />
                                  </View>
                                </View>
                                <View className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-2 mb-2">
                                  <Text className="block text-[10px] text-[#78716C] mb-1">可改动范围</Text>
                                  <View className="bg-white rounded-lg px-2 py-1 border border-[#E7E2D8]">
                                    <Input value={col.usageRules?.editable ?? ''} onInput={(e) => patchColumnUsage(ci, { editable: e.detail.value })} placeholder="如：可调整尺寸排版，不得修改品牌标识" />
                                  </View>
                                </View>
                                <View className="flex flex-row items-center justify-between rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] px-3 py-2">
                                  <Text className="block text-[11px] text-[#78716C]">对外发布前需后台审核</Text>
                                  <Switch checked={!!col.usageRules?.needReview} onCheckedChange={(v) => patchColumnUsage(ci, { needReview: v })} />
                                </View>
                              </View>

                              {/* 栏目物料 */}
                              <View>
                                <View className="flex flex-row items-center justify-between mb-1">
                                  <Text className="block text-[11px] text-[#78716C]">栏目物料（{col.resources.length}）</Text>
                                  <View style={{ flexShrink: 0 }}>
                                    <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => pickResourceFile(ci)} disabled={contentPicking}>
                                      <FileUp size={12} color="#14532D" className="mr-1" />
                                      <Text className="text-xs">上传</Text>
                                    </Button>
                                  </View>
                                </View>
                                {col.resources.length === 0 && (
                                  <Text className="block text-[11px] text-[#78716C] py-2">暂无物料</Text>
                                )}
                                {col.resources.map((r, ri) => {
  const ctotal = col.resources.length;
  return (
                                  <View key={r.id} className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-2 mb-2">
                                    <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }}>
                                      <View style={{ flexShrink: 0 }} onClick={() => toggleColumnResourceKind(ci, r.id)}>
                                        <Badge className={`border-0 ${kindBadgeClass(r.kind)}`}>
                                          {RESOURCE_KIND_LABEL[r.kind]}
                                        </Badge>
                                      </View>
                                      <View className="flex-1">
                                        <Input value={r.title} onInput={(e) => patchColumnResource(ci, r.id, { title: e.detail.value })} placeholder="资料标题" />
                                      </View>
                                      <View style={{ flexShrink: 0 }}>
                                        <Button size="sm" variant="ghost" disabled={ri === 0} onClick={() => moveColumnResource(ci, r.id, -1)}>
                                          <ChevronUp size={14} color="#14532D" />
                                        </Button>
                                      </View>
                                      <View style={{ flexShrink: 0 }}>
                                        <Button size="sm" variant="ghost" disabled={ri === ctotal - 1} onClick={() => moveColumnResource(ci, r.id, 1)}>
                                          <ChevronDown size={14} color="#14532D" />
                                        </Button>
                                      </View>
                                      <View style={{ flexShrink: 0 }}>
                                        <Button size="sm" variant="ghost" onClick={() => previewResource(r)}>
                                          <Eye size={14} color="#14532D" />
                                        </Button>
                                      </View>
                                      <View style={{ flexShrink: 0 }}>
                                        <Button size="sm" variant="ghost" onClick={() => removeColumnResource(ci, r.id)}>
                                          <Trash2 size={14} color="#A33B3B" />
                                        </Button>
                                      </View>
                                    </View>
                                    <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }} className="mt-1">
                                      <View className="flex-1">
                                        {r.kind !== 'qrcode' && (
                                          <Select value={r.category ?? '无分类'} onValueChange={(v) => patchColumnResource(ci, r.id, { category: v })}>
                                            <SelectTrigger size="sm">
                                              <SelectValue placeholder="选择分类" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              <SelectGroup>
                                                <SelectItem value="无分类">无分类</SelectItem>
                                                {RESOURCE_CATEGORIES.map((c) => (
                                                  <SelectItem key={c} value={c}>
                                                    {c}
                                                  </SelectItem>
                                                ))}
                                              </SelectGroup>
                                            </SelectContent>
                                          </Select>
                                        )}
                                      </View>
                                      <View style={{ display: 'flex', flexDirection: 'row', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                                        <Text className="block text-[11px] text-[#78716C]">上架</Text>
                                        <Switch checked={r.enabled !== false} onCheckedChange={(v) => patchColumnResource(ci, r.id, { enabled: v })} />
                                      </View>
                                    </View>
                                    {r.kind === 'link' && (
                                      <View className="bg-white rounded-lg border border-[#E7E2D8] px-2 py-1 mt-1">
                                        <Input
                                          placeholder="链接地址（https://…，前台点击跳转打开）"
                                          value={r.url ?? ''}
                                          onInput={(e) => patchColumnResource(ci, r.id, { url: e.detail.value })}
                                        />
                                      </View>
                                    )}
                                    {r.kind === 'text' ? (
                                      <View className="bg-white rounded-lg border border-[#E7E2D8] px-2 py-1 mt-1">
                                        <Textarea
                                          className="w-full bg-transparent border-0 shadow-none text-xs leading-relaxed text-[#1C1917] h-auto"
                                          style={{ width: '100%', minHeight: '52px', backgroundColor: 'transparent' }}
                                          placeholder="输入文案正文（前台可一键复制取用）"
                                          value={r.content ?? ''}
                                          onInput={(e) => patchColumnResource(ci, r.id, { content: e.detail.value })}
                                        />
                                      </View>
                                    ) : r.kind !== 'link' ? (
                                      <Text className="block text-[10px] text-[#78716C] break-all mt-1">{r.fileKey}</Text>
                                    ) : null}
                                  </View>
                                  );
                                })}
                              </View>

                              {/* 栏目 FAQ */}
                              <View>
                                <View className="flex flex-row items-center justify-between mb-1">
                                  <Text className="block text-[11px] text-[#78716C]">常见问题（{col.faq.length}）</Text>
                                  <View style={{ flexShrink: 0 }}>
                                    <Button size="sm" variant="outline" className="border-[#14532D] text-[#14532D]" onClick={() => addColumnFaq(ci)}>
                                      <Plus size={12} color="#14532D" className="mr-1" />
                                      <Text className="text-xs">加一问</Text>
                                    </Button>
                                  </View>
                                </View>
                                {col.faq.length === 0 && (
                                  <Text className="block text-[11px] text-[#78716C] py-2">暂无问答</Text>
                                )}
                                {col.faq.map((f, fi) => (
                                  <View key={fi} className="rounded-lg bg-[#F7F4EE] border border-[#E7E2D8] p-2 mb-2">
                                    <View style={{ display: 'flex', flexDirection: 'row', gap: '8px', alignItems: 'center' }} className="mb-2">
                                      <MessageSquareQuote size={13} color="#14532D" style={{ flexShrink: 0 }} />
                                      <View className="flex-1">
                                        <Input value={f.q} onInput={(e) => patchColumnFaq(ci, fi, { q: e.detail.value })} placeholder="问题" />
                                      </View>
                                      <View style={{ flexShrink: 0 }}>
                                        <Button size="sm" variant="ghost" onClick={() => removeColumnFaq(ci, fi)}>
                                          <Trash2 size={14} color="#A33B3B" />
                                        </Button>
                                      </View>
                                    </View>
                                    <View>
                                      <Input value={f.a} onInput={(e) => patchColumnFaq(ci, fi, { a: e.detail.value })} placeholder="回答" />
                                    </View>
                                  </View>
                                ))}
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </CardContent>
                </Card>

                <View className="mt-4">
                  <Button className="w-full bg-[#C8922B]" onClick={saveContent} disabled={contentSaving}>
                    <CircleCheck size={14} color="#FFFFFF" className="mr-1" />
                    <Text className="text-white">{contentSaving ? '保存中...' : '保存模块内容'}</Text>
                  </Button>
                </View>
              </>
            )}
          </TabsContent>
          <TabsContent value="qakb">
            <QaKbEditor />
          </TabsContent>
        </Tabs>
      </View>
    </View>
  );
};

export default AdminPage;