import { useCallback, useEffect, useState } from 'react';
import Taro, { useRouter } from '@tarojs/taro';
import { VERSION_META, type SandplayVersion } from '@/lib/sandplay/catalog';
import {
  clearSandplayAuth,
  getSandplayAuth,
  sandplayFetch,
  setSandplayAuth,
  type SandplayAuth,
} from '@/lib/sandplay/auth-client';

interface RoomSummary {
  id: string;
  title: string;
  version: SandplayVersion;
  status: 'waiting' | 'active' | 'finished';
  createdAt: number;
  updatedAt: number;
  memberCount: number;
  pieceCount: number;
  inviteCode: string;
  members?: { userId: string; nickname: string; role: string }[];
}

const STATUS_LABEL: Record<string, string> = {
  waiting: '等人中',
  active: '进行中',
  finished: '已完成',
};

function fmt(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function SandplayHallPage() {
  const router = useRouter();
  const [auth, setAuth] = useState<SandplayAuth | null>(() => getSandplayAuth());
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newVersion, setNewVersion] = useState<SandplayVersion>('family');
  const [newRole, setNewRole] = useState<'counselor' | 'visitor'>('counselor');
  const [newTitle, setNewTitle] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [joinRole, setJoinRole] = useState<'visitor' | 'counselor'>('visitor');

  // 邀请链接带来的 code
  useEffect(() => {
    const inv = (router.params?.invite || '') as string;
    if (inv) setInviteCode(String(inv).toUpperCase());
  }, [router.params?.invite]);



  const loadRooms = useCallback(async () => {
    if (!auth) return;
    try {
      const j = await sandplayFetch('/api/sandplay/rooms', {}, auth.token);
      setRooms(j?.data ?? []);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, [auth]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const doDevLogin = async () => {
    if (!nickname.trim()) {
      setMsg('先输入一个昵称');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const j = await sandplayFetch('/api/sandplay/auth/dev', {
        method: 'POST',
        body: JSON.stringify({ nickname: nickname.trim() }),
      });
      const a: SandplayAuth = { token: j.data.token, user: j.data.user };
      setSandplayAuth(a);
      setAuth(a);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const openRoom = (id: string) => {
    Taro.navigateTo({ url: `/pages/sandplay-room/index?roomId=${encodeURIComponent(id)}` });
  };

  const doCreate = async () => {
    if (!auth) return;
    setBusy(true);
    setMsg('');
    try {
      const j = await sandplayFetch(
        '/api/sandplay/rooms',
        {
          method: 'POST',
          body: JSON.stringify({ version: newVersion, role: newRole, title: newTitle.trim() || undefined }),
        },
        auth.token,
      );
      setCreateOpen(false);
      openRoom(j.data.id);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const doJoin = async () => {
    if (!auth) return;
    if (!inviteCode.trim()) {
      setMsg('请输入邀请码');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const j = await sandplayFetch(
        '/api/sandplay/rooms/join',
        { method: 'POST', body: JSON.stringify({ code: inviteCode.trim().toUpperCase(), role: joinRole }) },
        auth.token,
      );
      openRoom(j.data.id);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    clearSandplayAuth();
    setAuth(null);
    setRooms([]);
  };

  const card: React.CSSProperties = {
    background: '#fff',
    border: '1px solid #E7E2D8',
    borderRadius: 16,
    padding: 16,
  };
  const btnPrimary: React.CSSProperties = {
    width: '100%',
    border: 'none',
    borderRadius: 12,
    padding: '12px 16px',
    background: '#14532D',
    color: '#F7EFDF',
    fontSize: 15,
    cursor: 'pointer',
  };
  return (
    <div style={{ minHeight: '100vh', background: '#F7F4EE', color: '#1C1917', paddingBottom: 40 }}>
      {/* 头部 */}
      <div style={{ background: '#0F3D2E', color: '#fff', padding: '26px 22px 22px' }}>
        <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '.02em' }}>小物件摆台</div>
        <div style={{ fontSize: 12, color: '#C8D6CC', marginTop: 6 }}>只记录，不判断</div>
      </div>

      <div style={{ padding: '18px 16px 0' }}>
        {msg && (
          <div style={{ ...card, background: '#FFF6E8', borderColor: '#E8D0A8', color: '#8a5a1d', fontSize: 12, marginBottom: 12 }}>
            {msg}
          </div>
        )}

        {!auth ? (
          <div style={{ ...card, marginBottom: 12 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>输入你的名字，进入摆台</div>
            <div style={{ fontSize: 12, color: '#78716C', marginBottom: 12 }}>
              咨询师与来访者各自打开链接，就能在同一个沙盘里一起摆
            </div>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') doDevLogin();
              }}
              placeholder="你的名字，比如：张老师"
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #DED3BE', borderRadius: 10, padding: '10px 12px', fontSize: 13, outline: 'none', background: '#FFFDF8' }}
            />
            <button style={{ ...btnPrimary, marginTop: 10 }} disabled={busy} onClick={doDevLogin}>
              {busy ? '进入中…' : '进入小物件摆台'}
            </button>
            <div style={{ fontSize: 11, color: '#A89B86', marginTop: 8 }}>只需起个名字，不用注册</div>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 13, color: '#57534E' }}>
                你好，<b>{auth.user.nickname}</b>
              </div>
              <button onClick={logout} style={{ border: 'none', background: 'transparent', fontSize: 12, color: '#8a7a60', cursor: 'pointer' }}>
                退出登录
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button style={btnPrimary} onClick={() => setCreateOpen(true)}>＋ 新建沙盘</button>
            </div>

            <div style={{ ...card, marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>有邀请链接 / 邀请码？</div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                <input
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="输入 6 位邀请码"
                  style={{ flex: 1, minWidth: 0, border: '1px solid #DED3BE', borderRadius: 10, padding: '9px 12px', fontSize: 14, letterSpacing: 2, outline: 'none', background: '#FFFDF8' }}
                />
                <button
                  style={{ border: 'none', borderRadius: 10, padding: '0 16px', background: '#C8922B', color: '#fff', fontSize: 13, cursor: 'pointer' }}
                  disabled={busy}
                  onClick={doJoin}
                >
                  加入
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, fontSize: 12, color: '#78716C' }}>
                <span>我的角色：</span>
                {(['visitor', 'counselor'] as const).map((r) => (
                  <label key={r} style={{ cursor: 'pointer' }}>
                    <input type="radio" checked={joinRole === r} onChange={() => setJoinRole(r)} /> {r === 'visitor' ? '来访者' : '咨询师'}
                  </label>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>我的沙盘</div>
              <button onClick={loadRooms} style={{ border: 'none', background: 'transparent', fontSize: 12, color: '#8a7a60', cursor: 'pointer' }}>
                刷新
              </button>
            </div>

            {rooms.length === 0 ? (
              <div style={{ ...card, textAlign: 'center', padding: 28, color: '#78716C', fontSize: 13 }}>
                还没有沙盘 —— 点上面「新建沙盘」开始
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {rooms.map((r) => (
                  <div key={r.id} style={{ ...card, cursor: 'pointer' }} onClick={() => openRoom(r.id)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{r.title}</div>
                      <div style={{ fontSize: 11, color: '#a17521' }}>{STATUS_LABEL[r.status] || r.status}</div>
                    </div>
                    <div style={{ fontSize: 11, color: '#78716C', marginTop: 6 }}>
                      {VERSION_META[r.version]?.name || r.version} · {r.memberCount}/5 人 · {r.pieceCount} 件 · {fmt(r.updatedAt)}
                    </div>
                    <div style={{ fontSize: 11, color: '#a89b86', marginTop: 4 }}>邀请码 {r.inviteCode}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* 新建沙盘弹层 */}
      {createOpen && (
        <div
          onClick={() => setCreateOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(30,22,12,.35)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#FFFDF8', borderRadius: 18, padding: 18, width: 'min(460px, 94vw)', maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>新建沙盘</div>
              <button onClick={() => setCreateOpen(false)} style={{ border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer', color: '#8a7a60' }}>✕</button>
            </div>

            <div style={{ fontSize: 12, color: '#78716C', marginBottom: 6 }}>选择版本</div>
            {(['teen', 'family'] as SandplayVersion[]).map((v) => (
              <div
                key={v}
                onClick={() => setNewVersion(v)}
                style={{ border: newVersion === v ? '1.5px solid #14532D' : '1px solid #E7E2D8', background: newVersion === v ? '#F0F5EF' : '#fff', borderRadius: 10, padding: '10px 12px', marginBottom: 6, cursor: 'pointer', fontSize: 13 }}
              >
                <b>{VERSION_META[v].name}</b> · {VERSION_META[v].count} 件
                <div style={{ fontSize: 11, color: '#78716C', marginTop: 2 }}>{VERSION_META[v].desc}</div>
              </div>
            ))}

            <div style={{ fontSize: 12, color: '#78716C', margin: '10px 0 6px' }}>我的角色</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <button
                onClick={() => setNewRole('counselor')}
                style={{ flex: 1, border: newRole === 'counselor' ? '1.5px solid #14532D' : '1px solid #E7E2D8', background: newRole === 'counselor' ? '#F0F5EF' : '#fff', borderRadius: 10, padding: '8px 0', fontSize: 13, cursor: 'pointer' }}
              >
                咨询师
              </button>
              <button
                onClick={() => setNewRole('visitor')}
                style={{ flex: 1, border: newRole === 'visitor' ? '1.5px solid #14532D' : '1px solid #E7E2D8', background: newRole === 'visitor' ? '#F0F5EF' : '#fff', borderRadius: 10, padding: '8px 0', fontSize: 13, cursor: 'pointer' }}
              >
                来访者
              </button>
            </div>

            <div style={{ fontSize: 12, color: '#78716C', marginBottom: 4 }}>场景名（可后改）</div>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="未命名"
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #DED3BE', borderRadius: 10, padding: '9px 12px', fontSize: 13, outline: 'none', background: '#fff' }}
            />

            <button style={{ ...btnPrimary, marginTop: 14 }} disabled={busy} onClick={doCreate}>
              {busy ? '创建中…' : '创建并进入 →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
