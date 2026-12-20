import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Taro, { useRouter } from '@tarojs/taro';
import SandplayScene, { sandplaySceneApi } from '@/components/sandplay/SandplayScene';
import { useSandplayRoom } from '@/lib/sandplay/room-store';
import { sandplaySocket, sandplayTouches } from '@/lib/sandplay/socket';
import { getSandplayAuth, sandplayFetch } from '@/lib/sandplay/auth-client';
import {
  SANDPAY_COLORS,
  getCatalog,
  getCatalogItem,
  VERSION_META,
  type CatalogItem,
  type SandplayColor,
  type SandplayVersion,
} from '@/lib/sandplay/catalog';

const RECENT_KEY = 'sandplay-recent-v1';

const KIND_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'standard', label: '标准人' },
  { key: 'cone', label: '尖锥' },
  { key: 'hat', label: '戴帽' },
  { key: 'block', label: '方块' },
  { key: 'ball', label: '小球' },
];

function kindGroup(kind: string): string {
  if (kind === 'stdCyl' || kind === 'stdCone' || kind === 'round') return 'standard';
  if (kind === 'cone' || kind === 'pointyHat') return 'cone';
  if (kind === 'hatWide' || kind === 'hatCap' || kind === 'hatTop' || kind === 'snow') return 'hat';
  if (kind === 'block') return 'block';
  if (kind === 'ball') return 'ball';
  return 'standard';
}

export default function SandplayRoomPage() {
  const router = useRouter();
  const roomId = String(router.params?.roomId || '');
  const room = useSandplayRoom((s) => s.room);
  const presence = useSandplayRoom((s) => s.presence);
  const selectedId = useSandplayRoom((s) => s.selectedId);
  const view = useSandplayRoom((s) => s.view);
  const setView = useSandplayRoom((s) => s.setView);
  const select = useSandplayRoom((s) => s.select);
  const undoCount = useSandplayRoom((s) => s.undoCount);
  const redoCount = useSandplayRoom((s) => s.redoCount);
  const pieces = (room?.pieces ?? []).filter((p) => p.active);

  const [version, setVersion] = useState<SandplayVersion>(room?.version ?? 'family');
  useEffect(() => {
    if (room?.version) setVersion(room.version);
  }, [room?.version]);

  const addPiece = useCallback((catalogId: string, x: number, z: number) => {
    sandplaySocket.cmd({ type: 'place', payload: { catalogId, x, z } });
  }, []);
  const updatePiece = useCallback((id: string, patch: Record<string, unknown>) => {
    sandplaySocket.cmd({ type: 'transform', targetId: id, payload: patch });
  }, []);
  const removePiece = useCallback((id: string) => {
    sandplaySocket.cmd({ type: 'remove', targetId: id });
  }, []);
  const undo = useCallback(() => {
    sandplaySocket.cmd({ type: 'undo' });
  }, []);
  const redo = useCallback(() => {
    sandplaySocket.cmd({ type: 'redo' });
  }, []);
  const reset = useCallback(() => {
    const r = useSandplayRoom.getState().room;
    r?.pieces
      .filter((p) => p.active)
      .forEach((p) => sandplaySocket.cmd({ type: 'remove', targetId: p.id }));
  }, []);

  /** 叠到最近的一个木偶上（点选工具条里用） */
  const stackOnNearest = (sel: { id: string; x: number; z: number; stackOn?: string | null }) => {
    const others = pieces.filter(
      (p) => p.id !== sel.id && p.active && !(p.stackOn === sel.id),
    );
    if (!others.length) return;
    const target = [...others].sort(
      (a, b) =>
        (a.x - sel.x) ** 2 + (a.z - sel.z) ** 2 - ((b.x - sel.x) ** 2 + (b.z - sel.z) ** 2),
    )[0];
    updatePiece(sel.id, { x: target.x, z: target.z, stackOn: target.id });
  };

  const [inviteOpen, setInviteOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [guideStep, setGuideStep] = useState<number | null>(null);
  const [saveHintAt, setSaveHintAt] = useState<number | null>(null);

  const openFinish = () => {
    if (!room) return;
    setTitleDraft(room.title || '');
    setNoteDraft(room.note || '');
    setFinishOpen(true);
  };

  const doFinish = async () => {
    if (!room) return;
    const auth = getSandplayAuth();
    if (!auth) return;
    setFinishing(true);
    try {
      await sandplayFetch(
        `/api/sandplay/rooms/${room.id}`,
        { method: 'PATCH', body: JSON.stringify({ title: titleDraft.trim() || room.title, note: noteDraft }) },
        auth.token,
      );
      await sandplayFetch(
        `/api/sandplay/rooms/${room.id}/finish`,
        { method: 'POST', body: JSON.stringify({}) },
        auth.token,
      );
      setFinishOpen(false);
      Taro.navigateTo({ url: `/pages/sandplay-record/index?roomId=${encodeURIComponent(room.id)}` });
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setFinishing(false);
    }
  };

  const [drawerOpen, setDrawerOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [colorFilter, setColorFilter] = useState<SandplayColor | 'all'>('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [recent, setRecent] = useState<string[]>([]);
  const [drag, setDrag] = useState<{ catalogId: string; x: number; y: number; moved: boolean } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;

  // 加载房间 + 连接 WebSocket
  useEffect(() => {
    if (!roomId) return;
    const raw = localStorage.getItem('sandplay-auth-v1');
    let auth: { token?: string; user?: unknown } | null = null;
    try {
      auth = raw ? JSON.parse(raw) : null;
    } catch {
      auth = null;
    }
    if (!auth?.token) {
      window.location.hash = '#/pages/sandplay/index';
      return;
    }
    const base = (PROJECT_DOMAIN || window.location.origin).replace(/^http/, 'ws');
    const ws = new WebSocket(
      `${base}/ws/sandplay?roomId=${encodeURIComponent(roomId)}&token=${encodeURIComponent(auth.token)}`,
    );
    sandplaySocket.attach(ws);
    ws.onopen = () => useSandplayRoom.setState({ connected: true });
    ws.onclose = () => useSandplayRoom.setState({ connected: false });
    ws.onmessage = (ev) => {
      let msg: any;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'snapshot') {
        useSandplayRoom.getState().applySnapshot(msg.room, msg.you, msg.presence ?? [], msg.counts);
      } else if (msg.type === 'event') {
        useSandplayRoom.getState().applyEvent(msg.event);
      } else if (msg.type === 'presence') {
        useSandplayRoom.getState().setPresence(msg.online ?? []);
      } else if (msg.type === 'ack') {
        if (typeof msg.undoCount === 'number') {
          useSandplayRoom.getState().setCounts(msg.undoCount, msg.redoCount ?? 0);
        }
      } else if (msg.type === 'lock') {
        useSandplayRoom.getState().setLock(msg.instanceId, msg.on ? msg.userId : null);
      } else if (msg.type === 'error') {
        console.warn('[sandplay]', msg.error);
      }
    };
    return () => {
      sandplaySocket.attach(null);
      try {
        ws.close();
      } catch {
        /* ignore */
      }
      useSandplayRoom.getState().reset();
    };
  }, [roomId]);

  useEffect(() => {
    document.body.classList.add('sandplay-mode');
    return () => document.body.classList.remove('sandplay-mode');
  }, []);

  // 首次进入房间的 15 秒三步引导（每 5 秒自动走一步）
  useEffect(() => {
    if (!room?.id) return;
    try {
      if (localStorage.getItem('sandplay-guide-v1')) return;
      localStorage.setItem('sandplay-guide-v1', '1');
    } catch {
      /* ignore */
    }
    setGuideStep(0);
  }, [room?.id]);

  useEffect(() => {
    if (guideStep === null) return;
    const t = window.setTimeout(() => {
      setGuideStep((v) => (v === null ? null : v >= 2 ? null : v + 1));
    }, 5000);
    return () => window.clearTimeout(t);
  }, [guideStep]);

  // 10 秒自动保存：服务端每个事件都落盘，安静 10 秒后显示「已自动保存」
  useEffect(() => {
    if (!room?.seq) return;
    setSaveHintAt(null);
    const t = window.setTimeout(() => setSaveHintAt(Date.now()), 10000);
    return () => window.clearTimeout(t);
  }, [room?.seq]);

  // 双指：旋转 & 缩放选中的木偶（触屏）
  useEffect(() => {
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: {
      id: string;
      dist: number;
      angle: number;
      scale: number;
      rotation: number;
      lastScale: number;
      lastRotation: number;
    } | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      sandplayTouches.count = pts.size;
      if (pts.size === 2) {
        const st = useSandplayRoom.getState();
        const piece = st.selectedId
          ? st.room?.pieces.find((p) => p.id === st.selectedId && p.active)
          : null;
        if (!piece) return;
        const [a, b] = [...pts.values()];
        pinch = {
          id: piece.id,
          dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
          angle: Math.atan2(b.y - a.y, b.x - a.x),
          scale: piece.scale,
          rotation: piece.rotation,
          lastScale: piece.scale,
          lastRotation: piece.rotation,
        };
        sandplayTouches.pinched = true;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch) return;
      const [a, b] = [...pts.values()];
      const dist = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const sc = Math.min(2.5, Math.max(0.5, pinch.scale * (dist / pinch.dist)));
      const rot = Math.round(pinch.rotation + ((angle - pinch.angle) * 180) / Math.PI);
      pinch.lastScale = +sc.toFixed(2);
      pinch.lastRotation = rot;
      useSandplayRoom.getState().optimisticUpdate(pinch.id, {
        scale: pinch.lastScale,
        rotation: pinch.lastRotation,
      });
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      pts.delete(e.pointerId);
      sandplayTouches.count = pts.size;
      if (pinch && pts.size < 2) {
        const final = pinch;
        pinch = null;
        sandplaySocket.cmd({
          type: 'transform',
          targetId: final.id,
          payload: { scale: final.lastScale, rotation: final.lastRotation },
        });
        window.setTimeout(() => {
          sandplayTouches.pinched = false;
        }, 60);
      }
    };

    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) setRecent(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const addToRecent = useCallback((id: string) => {
    setRecent((r) => {
      const next = [id, ...r.filter((x) => x !== id)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // 拖抽屉 → 画布
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, moved: true } : d));
    };
    const onUp = (e: PointerEvent) => {
      const d = dragRef.current;
      if (d) {
        if (!d.moved) {
          // 点一下（没拖）：放到盘面中心
          addPiece(d.catalogId, 0, 0);
          addToRecent(d.catalogId);
        } else {
          const pt = sandplaySceneApi.resolve?.(e.clientX, e.clientY) ?? null;
          if (pt) {
            addPiece(d.catalogId, pt.x, pt.z);
            addToRecent(d.catalogId);
          }
        }
      }
      setDrag(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, addPiece, addToRecent]);

  // 键盘：Delete 删除；⌘/Ctrl+Z 撤销、⇧ 重做
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedId) {
          e.preventDefault();
          removePiece(selectedId);
        }
      } else if (e.key === 'Escape') {
        select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, undo, redo, removePiece, select]);

  const catalog = useMemo(() => getCatalog(version), [version]);
  const shown = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return catalog.filter((it) => {
      if (colorFilter !== 'all' && it.color !== colorFilter) return false;
      if (kindFilter !== 'all' && kindGroup(it.kind) !== kindFilter) return false;
      if (kw) {
        const hay = `${it.number} ${it.name} ${SANDPAY_COLORS[it.color].name}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [catalog, search, colorFilter, kindFilter]);

  const selected = pieces.find((p) => p.id === selectedId) ?? null;
  const selItem = selected ? getCatalogItem(selected.catalogId) : null;

  const startDrag = (item: CatalogItem, e: React.PointerEvent) => {
    e.preventDefault();
    setDrag({ catalogId: item.id, x: e.clientX, y: e.clientY, moved: false });
  };

  const viewLabel = view === 'persp' ? '45° 俯视' : view === 'top' ? '正俯视' : '自由环绕';
  const cycleView = () => setView(view === 'persp' ? 'top' : view === 'top' ? 'orbit' : 'persp');

  const recentItems = recent.map((id) => getCatalogItem(id)).filter(Boolean) as CatalogItem[];

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#F4F0E5', fontFamily: '-apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif', color: '#6c6053' }}>
      <SandplayScene />

      {/* 顶部一行小字 */}
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 30px', fontSize: 13, letterSpacing: '.04em', zIndex: 20, pointerEvents: 'none' }}>
        <div
          style={{ pointerEvents: 'auto', cursor: 'pointer' }}
          onClick={() => {
            if (pieces.length && window.confirm('清空盘面上所有木偶？')) reset();
          }}
        >
          清空
        </div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>
          {room
            ? room.members
                .map((m) => `${presence.some((p) => p.userId === m.userId) ? '●' : '○'} ${m.nickname}·${m.role === 'counselor' ? '咨询师' : '来访者'}`)
                .join('  ')
            : '连接中…'}
          {room ? `  ·  ${room.members.length}/5 人` : ''}
        </div>
        <div style={{ display: 'flex', gap: 16, pointerEvents: 'auto' }}>
          <span style={{ cursor: 'pointer', fontWeight: 600 }} onClick={openFinish}>完成</span>
          <span style={{ cursor: 'pointer' }} onClick={() => setInviteOpen(true)}>邀请</span>
          <span style={{ cursor: 'pointer' }} onClick={cycleView}>视角 · {viewLabel}</span>
          <span style={{ cursor: 'pointer' }} onClick={() => setDrawerOpen((v) => !v)}>零件库</span>
        </div>
      </div>

      {saveHintAt && (
        <div style={{ position: 'fixed', left: 30, bottom: 26, fontSize: 11, color: '#8b7e6c', letterSpacing: '.03em', pointerEvents: 'none', zIndex: 18 }}>
          已自动保存 {new Date(saveHintAt).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' })}
        </div>
      )}

      {/* 左缘拉手 */}
      {!drawerOpen && (
        <div
          onClick={() => setDrawerOpen(true)}
          style={{ position: 'fixed', left: 0, top: '46%', width: 26, height: 74, borderRadius: '0 14px 14px 0', background: 'rgba(70,58,44,.42)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f1e9da', fontSize: 18, cursor: 'pointer', zIndex: 25 }}
        >
          »
        </div>
      )}

      {/* 左下 / 中下：底部工具条 */}
      <div style={{ position: 'fixed', bottom: 26, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6, padding: '8px 10px', borderRadius: 999, background: 'rgba(66,55,44,.62)', backdropFilter: 'blur(8px)', boxShadow: '0 8px 26px rgba(40,30,10,.18)', zIndex: 20 }}>
        <button title="撤销 (⌘Z)" disabled={!undoCount} onClick={undo} style={pillBtn(undoCount === 0)}>↶</button>
        <button title="重做 (⇧⌘Z)" disabled={!redoCount} onClick={redo} style={pillBtn(redoCount === 0)}>↷</button>
        <button title="删除选中" disabled={!selected} onClick={() => selected && removePiece(selected.id)} style={pillBtn(!selected)}>🗑</button>
      </div>

      {/* 选中工具条 */}
      {selected && selItem && (
        <div style={{ position: 'fixed', right: 24, bottom: 88, zIndex: 22, background: 'rgba(255,252,246,.92)', border: '1px solid #ddd2bd', borderRadius: 14, padding: '10px 12px', boxShadow: '0 10px 30px rgba(60,40,20,.15)', fontSize: 12 }}>
          <div style={{ marginBottom: 6, color: '#6b5b46' }}>
            {selItem.number} 号 · {SANDPAY_COLORS[selItem.color].name} · {selItem.name}
            {selected.stackOn ? ' · 已叠放' : ''}
          </div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
            {(['stand', 'side', 'flat'] as const).map((p) => (
              <button key={p} onClick={() => updatePiece(selected.id, { posture: p })} style={chipBtn(selected.posture === p)}>
                {p === 'stand' ? '站' : p === 'side' ? '侧倒' : '平躺'}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
            <button style={chipBtn(false)} onClick={() => updatePiece(selected.id, { rotation: selected.rotation - 15 })}>↺ 15°</button>
            <button style={chipBtn(false)} onClick={() => updatePiece(selected.id, { rotation: selected.rotation + 15 })}>↻ 15°</button>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button style={chipBtn(false)} onClick={() => updatePiece(selected.id, { scale: Math.max(0.5, +(selected.scale - 0.1).toFixed(2)) })}>缩小</button>
            <button style={chipBtn(false)} onClick={() => updatePiece(selected.id, { scale: Math.min(2.5, +(selected.scale + 0.1).toFixed(2)) })}>放大</button>
            <button style={chipBtn(false)} onClick={() => removePiece(selected.id)}>删除</button>
          </div>
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            {selected.stackOn ? (
              <button style={chipBtn(false)} onClick={() => updatePiece(selected.id, { stackOn: null })}>取下（取消叠放）</button>
            ) : (
              <button style={chipBtn(false)} onClick={() => stackOnNearest(selected)}>叠到最近的木偶</button>
            )}
          </div>
        </div>
      )}

      {/* 零件抽屉 */}
      {drawerOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 'min(420px, 90vw)', background: 'rgba(250,247,240,.97)', borderRight: '1px solid #ded3be', boxShadow: '6px 0 30px rgba(60,40,20,.12)', zIndex: 30, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 18px 8px' }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#3d3326' }}>零件库</div>
            <button onClick={() => setDrawerOpen(false)} style={{ border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer', color: '#7b6d5b' }}>✕</button>
          </div>

          <div style={{ display: 'flex', gap: 6, padding: '0 18px 8px' }}>
            {(['teen', 'family'] as SandplayVersion[]).map((v) => (
              <button
                key={v}
                onClick={() => setVersion(v)}
                style={{
                  flex: 1, padding: '7px 0', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                  border: version === v ? '1px solid #6b5b46' : '1px solid #e2d8c5',
                  background: version === v ? '#3d3326' : '#fbf8f1',
                  color: version === v ? '#f7efdf' : '#6b5b46',
                }}
              >
                {VERSION_META[v].name} · {VERSION_META[v].count}
              </button>
            ))}
          </div>
          <div style={{ padding: '0 18px', fontSize: 11, color: '#93866f' }}>
            {VERSION_META[version].desc}
          </div>

          <div style={{ padding: '8px 18px 0' }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索编号 / 颜色 / 造型…"
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid #ded3be', background: '#fffdf8', fontSize: 12, outline: 'none' }}
            />
          </div>

          {recentItems.length > 0 && (
            <div style={{ padding: '8px 18px 0' }}>
              <div style={{ fontSize: 11, color: '#93866f', marginBottom: 4 }}>最近用过</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {recentItems.map((it) => (
                  <button
                    key={it.id}
                    onPointerDown={(e) => startDrag(it, e)}
                    title={`${it.number} · ${it.name}`}
                    style={{ width: 28, height: 28, borderRadius: 8, border: `1px solid ${SANDPAY_COLORS[it.color].dark}`, background: SANDPAY_COLORS[it.color].hex, color: '#fff', fontSize: 10, cursor: 'grab' }}
                  >
                    {it.number}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ padding: '8px 18px 0', display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {KIND_FILTERS.map((k) => (
              <button key={k.key} onClick={() => setKindFilter(k.key)} style={chipBtn(kindFilter === k.key)}>{k.label}</button>
            ))}
          </div>
          <div style={{ padding: '6px 18px 0', display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            <button onClick={() => setColorFilter('all')} style={chipBtn(colorFilter === 'all')}>全色</button>
            {(Object.keys(SANDPAY_COLORS) as SandplayColor[]).map((c) => (
              <button key={c} onClick={() => setColorFilter(c)} style={{ ...chipBtn(colorFilter === c), width: 22, height: 22, padding: 0, background: SANDPAY_COLORS[c].hex, borderRadius: 50 }} title={SANDPAY_COLORS[c].name} />
            ))}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 18px 18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(74px, 1fr))', gap: 6 }}>
              {shown.map((it) => (
                <button
                  key={it.id}
                  onPointerDown={(e) => startDrag(it, e)}
                  style={{ border: '1px solid #e6dac4', borderRadius: 10, background: '#fffdf8', padding: '6px 2px', cursor: 'grab', textAlign: 'center', touchAction: 'none' }}
                >
                  <div style={{ width: 26, height: 26, margin: '0 auto', borderRadius: '50%', background: SANDPAY_COLORS[it.color].hex, border: `2px solid ${SANDPAY_COLORS[it.color].dark}`, position: 'relative' }}>
                    <span style={{ position: 'absolute', width: 5, height: 5, borderRadius: '50%', background: '#1A1A1A', right: 5, top: 6 }} />
                  </div>
                  <div style={{ fontSize: 11, color: '#4d4030', marginTop: 3 }}>{it.number} 号</div>
                  <div style={{ fontSize: 9, color: '#978a76' }}>{it.name}</div>
                </button>
              ))}
            </div>
            {shown.length === 0 && <div style={{ fontSize: 12, color: '#93866f', padding: 12 }}>没有匹配的零件</div>}
          </div>
        </div>
      )}

      {/* 拖延中的浮标 */}
      {drag && (
        <div style={{ position: 'fixed', left: drag.x + 10, top: drag.y + 10, pointerEvents: 'none', zIndex: 50, background: 'rgba(61,51,38,.88)', color: '#f7efdf', fontSize: 11, borderRadius: 8, padding: '4px 8px' }}>
          松手放到沙盘
        </div>
      )}

      {/* 空盘提示 */}
      {pieces.length === 0 && (
        <div style={{ position: 'fixed', bottom: 78, left: '50%', transform: 'translateX(-50%)', fontSize: 11, color: '#9c9082', letterSpacing: '.04em', pointerEvents: 'none' }}>
          从左侧零件库里拖一个木偶到沙盘上
        </div>
      )}

      {finishOpen && room && (
        <div
          onClick={() => setFinishOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(40,30,20,.35)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#FFFDF8', borderRadius: 16, padding: 20, width: 'min(460px, 92vw)', color: '#3d3326' }}
          >
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>完成摆台</div>
            <div style={{ fontSize: 12, color: '#78716C', marginBottom: 4 }}>给这个场景起个名字 *</div>
            <input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #DED3BE', borderRadius: 10, padding: '9px 12px', fontSize: 13, outline: 'none', background: '#fff' }}
            />
            <div style={{ fontSize: 12, color: '#78716C', margin: '10px 0 4px' }}>说一段话（可留空）</div>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={4}
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #DED3BE', borderRadius: 10, padding: '9px 12px', fontSize: 13, outline: 'none', background: '#fff', resize: 'vertical' }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button
                disabled={finishing}
                onClick={doFinish}
                style={{ flex: 1, border: 'none', borderRadius: 10, padding: '10px 12px', background: '#14532D', color: '#F7EFDF', fontSize: 13, cursor: 'pointer' }}
              >
                {finishing ? '保存中…' : '保存并查看记录'}
              </button>
              <button
                onClick={() => setFinishOpen(false)}
                style={{ border: '1px solid #ddd2bd', borderRadius: 10, padding: '10px 12px', background: '#fff', color: '#6b5b46', fontSize: 13, cursor: 'pointer' }}
              >
                返回继续摆
              </button>
            </div>
          </div>
        </div>
      )}

      {guideStep !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(30,22,12,.4)', zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFDF8', borderRadius: 18, padding: 22, width: 'min(430px, 92vw)', color: '#1C1917' }}>
            <div style={{ fontSize: 12, color: '#A89B86', letterSpacing: '.1em' }}>第 {guideStep + 1} 步 / 共 3 步</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 8 }}>
              {guideStep === 0 ? '拖一个木偶进来' : guideStep === 1 ? '选中它，就能调整' : '邀请同伴一起摆'}
            </div>
            <div style={{ fontSize: 13, color: '#57534E', lineHeight: 1.8, marginTop: 8 }}>
              {guideStep === 0
                ? '从左侧零件库拖一个木偶到沙盘上，松手就落位；直接点一下，也能放到盘面中心。'
                : guideStep === 1
                  ? '点选木偶后，用右侧工具条切换 站 / 侧倒 / 平躺、旋转和缩放；拖回左边抽屉也能收回。触屏还可以双指旋转、缩放。'
                  : '点右上角「邀请」，把邀请码或链接发给同伴。最多 5 人同时在线，撤销只撤自己的操作。'}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ height: 4, flex: 1, borderRadius: 2, background: i <= guideStep ? '#14532D' : '#E7E2D8' }} />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <button
                onClick={() => setGuideStep(null)}
                style={{ border: 'none', background: 'transparent', color: '#8a7a60', fontSize: 12, cursor: 'pointer' }}
              >
                跳过
              </button>
              <button
                onClick={() => setGuideStep(guideStep >= 2 ? null : guideStep + 1)}
                style={{ border: 'none', borderRadius: 10, padding: '8px 16px', background: '#14532D', color: '#F7EFDF', fontSize: 13, cursor: 'pointer' }}
              >
                {guideStep >= 2 ? '开始摆台' : '下一步 →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {inviteOpen && room && (
        <div
          onClick={() => setInviteOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(40,30,20,.35)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#fffdf8', borderRadius: 16, padding: 20, width: 'min(440px, 90vw)', color: '#3d3326', fontSize: 13 }}
          >
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>邀请加入这个沙盘</div>
            <div style={{ marginBottom: 6 }}>邀请码：<b style={{ fontSize: 18, letterSpacing: 2 }}>{room.inviteCode}</b></div>
            <div style={{ wordBreak: 'break-all', color: '#7c6f5c', fontSize: 11, marginBottom: 10 }}>
              {window.location.origin}
              {window.location.pathname}#/pages/sandplay/index?invite={room.inviteCode}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => {
                  const link = `${window.location.origin}${window.location.pathname}#/pages/sandplay/index?invite=${room.inviteCode}`;
                  navigator.clipboard?.writeText(link).then(
                    () => window.alert('已复制邀请链接'),
                    () => window.prompt('复制邀请链接', link),
                  );
                }}
                style={{ border: 'none', borderRadius: 8, padding: '7px 12px', background: '#3d3326', color: '#f7efdf', cursor: 'pointer' }}
              >
                复制邀请链接
              </button>
              <button onClick={() => setInviteOpen(false)} style={{ border: '1px solid #ddd2bd', borderRadius: 8, padding: '7px 12px', background: '#fff', cursor: 'pointer' }}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function pillBtn(disabled: boolean): React.CSSProperties {
  return {
    width: 38, height: 38, borderRadius: '50%', border: 'none',
    background: 'rgba(255,255,255,.14)', color: '#f6efe2', fontSize: 17,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    opacity: disabled ? 0.35 : 1, cursor: disabled ? 'default' : 'pointer',
  };
}

function chipBtn(active: boolean): React.CSSProperties {
  return {
    border: active ? '1px solid #6b5b46' : '1px solid #e2d8c5',
    background: active ? '#3d3326' : '#fbf8f1',
    color: active ? '#f7efdf' : '#6b5b46',
    borderRadius: 8, fontSize: 11, padding: '4px 8px', cursor: 'pointer',
  };
}
