import { useEffect, useMemo, useState } from 'react';
import { useRouter } from '@tarojs/taro';
import { getSandplayAuth, sandplayFetch } from '@/lib/sandplay/auth-client';
import { SANDPAY_COLORS, getCatalogItem, VERSION_META } from '@/lib/sandplay/catalog';
import { piecesAtSeq } from '@/lib/sandplay/replay';
import type { RoomData, ServerPiece } from '@/lib/sandplay/room-store';

const POSTURE_LABEL: Record<string, string> = { stand: '站', side: '侧倒', flat: '平躺' };

function fmtTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function pieceLabel(room: RoomData, id?: string): string {
  if (!id) return '';
  const piece = room.pieces.find((p) => p.id === id);
  if (!piece) return '';
  const item = getCatalogItem(piece.catalogId);
  if (!item) return '';
  return `${item.number} 号 · ${SANDPAY_COLORS[item.color].name} · ${item.name}`;
}

function actorOf(room: RoomData, actorId: string): string {
  const m = room.members.find((x) => x.userId === actorId);
  const role = m?.role === 'counselor' ? '咨询师' : '来访者';
  return `${m?.nickname || '成员'}（${role}）`;
}

function describeEvent(ev: any, room: RoomData): string {
  const label = pieceLabel(room, ev.targetId);
  switch (ev.type) {
    case 'place':
      return `放入 ${label}`;
    case 'transform': {
      const a = ev.payload?.after ?? {};
      const parts: string[] = [];
      if ('x' in a || 'z' in a) parts.push('移动位置');
      if ('rotation' in a) parts.push(`旋转至 ${Math.round(Number(a.rotation))}°`);
      if ('scale' in a) parts.push(`缩放至 ${Number(a.scale).toFixed(2)}`);
      if ('posture' in a) parts.push(`姿态 → ${POSTURE_LABEL[a.posture] || a.posture}`);
      if ('stackOn' in a) parts.push(a.stackOn ? '叠放到别的木偶上' : '从叠放上取下');
      return `调整 ${label}：${parts.join('、') || '变换'}`;
    }
    case 'remove':
      return `移出 ${label}`;
    case 'undo':
      return '撤销了一步（自己的操作）';
    case 'redo':
      return '重做了一步';
    default:
      return String(ev.type);
  }
}

function TopView({ pieces, maxWidth = 420 }: { pieces: ServerPiece[]; maxWidth?: number }) {
  return (
    <svg
      viewBox="0 0 57 72"
      style={{ width: '100%', maxWidth, display: 'block', borderRadius: 8, border: '2px solid #3F3024' }}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x="0" y="0" width="57" height="72" fill="#5A4939" />
      {pieces.map((p) => {
        const it = getCatalogItem(p.catalogId);
        if (!it) return null;
        const c = SANDPAY_COLORS[it.color];
        const r = 1.25 * (it.size || 1);
        return (
          <g key={p.id}>
            <circle cx={p.x + 28.5} cy={p.z + 36} r={r} fill={c.hex} stroke={c.dark} strokeWidth="0.18" />
            <text
              x={p.x + 28.5}
              y={p.z + 36 + 0.5}
              textAnchor="middle"
              fontSize={Math.max(1.1, r * 0.95)}
              fill="#fff"
              fontWeight={700}
            >
              {it.number}
            </text>
          </g>
        );
      })}
    </svg>
  );
}


/** 把俯视图画到 2D canvas（PNG 导出 & 回放视频共用） */
function paintTopView(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  pieces: ServerPiece[],
  title: string,
  dateLabel: string,
): void {
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#6B5745');
  grad.addColorStop(1, '#4E3E30');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 200; i++) {
    g.strokeStyle = `rgba(30,20,12,${0.03 + Math.random() * 0.05})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    const y = Math.random() * H;
    g.moveTo(0, y);
    g.bezierCurveTo(W / 3, y + Math.random() * 10 - 5, (W * 2) / 3, y + Math.random() * 10 - 5, W, y + Math.random() * 8 - 4);
    g.stroke();
  }
  for (const p of pieces) {
    const it = getCatalogItem(p.catalogId);
    if (!it) continue;
    const c = SANDPAY_COLORS[it.color];
    const k = W / 1920;
    const cx = ((p.x + 28.5) / 57) * W;
    const cy = ((p.z + 36) / 72) * H;
    const r = (((1.25 * (it.size || 1) * W) / 57) * (p.scale || 1));
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = c.hex;
    g.fill();
    g.lineWidth = 6 * k;
    g.strokeStyle = c.dark;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `bold ${Math.round(r * 0.9)}px -apple-system, "PingFang SC", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(it.number), cx, cy + 2 * k);
  }
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.font = `${Math.round(36 * (W / 1920))}px -apple-system, "PingFang SC", sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(title, 40 * (W / 1920), H - 60 * (W / 1920));
  g.font = `${Math.round(24 * (W / 1920))}px -apple-system, "PingFang SC", sans-serif`;
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillText(`小物件摆台 · ${dateLabel} · 俯视图`, 40 * (W / 1920), H - 24 * (W / 1920));
}

export default function SandplayRecordPage() {
  const router = useRouter();
  const roomId = String(router.params?.roomId || '');
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replaySeq, setReplaySeq] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoErr, setVideoErr] = useState('');

  useEffect(() => {
    const auth = getSandplayAuth();
    if (!auth) {
      setError('请先登录');
      setLoading(false);
      return;
    }
    sandplayFetch(`/api/sandplay/rooms/${encodeURIComponent(roomId)}`, {}, auth.token)
      .then((j) => setRoom(j.data))
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [roomId]);

  useEffect(() => {
    if (!room || replaySeq === null || !playing) return;
    if (replaySeq >= room.seq) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setReplaySeq((s) => (s ?? 0) + 1), 500);
    return () => window.clearTimeout(t);
  }, [room, replaySeq, playing]);

  const finalPieces = useMemo(
    () => (room ? room.pieces.filter((p) => p.active) : []),
    [room],
  );
  const shownPieces = useMemo(() => {
    if (!room) return [];
    if (replaySeq === null) return finalPieces;
    return piecesAtSeq(room, replaySeq).filter((p) => p.active);
  }, [room, replaySeq, finalPieces]);

  const downloadTopView = () => {
    if (!room) return;
    const W = 1920;
    const H = Math.round((W * 72) / 57);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    if (!g) return;
    paintTopView(g, W, H, finalPieces, room.title || '未命名', new Date(room.createdAt).toLocaleDateString('zh-CN'));
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `沙盘俯视图-${room.title || '未命名'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const downloadVideo = async () => {
    if (!room || videoBusy) return;
    setVideoErr('');
    const recAny = typeof MediaRecorder !== 'undefined' ? MediaRecorder : null;
    const capture = (HTMLCanvasElement.prototype as unknown as { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (!recAny || typeof capture !== 'function') {
      setVideoErr('当前浏览器不支持 canvas 录制，请用 Chrome / Edge 打开');
      return;
    }
    setVideoBusy(true);
    try {
      const W = 960;
      const H = Math.round((W * 72) / 57);
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext('2d');
      if (!g) throw new Error('无法创建画布');
      const dateLabel = new Date(room.createdAt).toLocaleDateString('zh-CN');
      paintTopView(g, W, H, [], room.title || '未命名', dateLabel);
      const stream = (canvas as unknown as { captureStream: (fps: number) => MediaStream }).captureStream(30);
      const mime =
        ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
          recAny.isTypeSupported(m),
        ) || '';
      if (!mime) throw new Error('当前浏览器不支持 WebM 录制');
      const rec = new recAny(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise<void>((resolve) => {
        rec.onstop = () => resolve();
      });
      rec.start();
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      await sleep(500);
      const sorted = [...room.events].sort((a, b) => a.seq - b.seq);
      for (const ev of sorted) {
        const ps = piecesAtSeq(room, ev.seq).filter((p) => p.active);
        paintTopView(g, W, H, ps, room.title || '未命名', dateLabel);
        await sleep(650);
      }
      await sleep(800);
      rec.stop();
      await stopped;
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `沙盘回放-${room.title || '未命名'}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setVideoErr((e as Error).message || '视频导出失败');
    } finally {
      setVideoBusy(false);
    }
  };

  const downloadTimeline = () => {
    if (!room) return;
    const rows = [['序号', '时间', '操作者', '动作']];
    for (const ev of [...room.events].sort((a, b) => a.seq - b.seq)) {
      rows.push([String(ev.seq), fmtTime(ev.at), actorOf(room, ev.actorId), describeEvent(ev, room)]);
    }
    const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `摆放清单-${room.title || '未命名'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) {
    return <div style={{ padding: 30, color: '#78716C', background: '#F7F4EE', minHeight: '100vh' }}>加载中…</div>;
  }
  if (error || !room) {
    return <div style={{ padding: 30, color: '#A33B3B', background: '#F7F4EE', minHeight: '100vh' }}>{error || '记录不存在'}</div>;
  }

  const card: React.CSSProperties = {
    background: '#fff',
    border: '1px solid #E7E2D8',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7F4EE', color: '#1C1917', paddingBottom: 40 }}>
      <div style={{ background: '#0F3D2E', color: '#fff', padding: '24px 20px 18px' }}>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{room.title || '未命名'}</div>
        <div style={{ fontSize: 12, color: '#C8D6CC', marginTop: 6 }}>
          {VERSION_META[room.version]?.name} · {room.status === 'finished' ? '已完成' : '进行中'} ·{' '}
          {new Date(room.createdAt).toLocaleString('zh-CN', { hour12: false })}
        </div>
        <div style={{ fontSize: 12, color: '#C8D6CC', marginTop: 4 }}>
          成员：{room.members.map((m) => `${m.nickname}（${m.role === 'counselor' ? '咨询师' : '来访者'}）`).join('、')}
        </div>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
        {room.note ? (
          <div style={{ ...card, background: '#FFFDF8' }}>
            <div style={{ fontSize: 12, color: '#78716C', marginBottom: 4 }}>说的一段话</div>
            <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{room.note}</div>
          </div>
        ) : null}

        <div style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>俯视图</div>
            <div style={{ fontSize: 11, color: '#78716C' }}>
              {replaySeq === null ? `当前 ${finalPieces.length} 件` : `回放 第 ${replaySeq} / ${room.seq} 步 · ${shownPieces.length} 件`}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: '100%', maxWidth: 420 }}>
              <TopView pieces={shownPieces} maxWidth={420} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                if (replaySeq === null) setReplaySeq(0);
                setPlaying((v) => !v);
              }}
              style={{
                border: 'none', borderRadius: 10, padding: '8px 14px', fontSize: 13, cursor: 'pointer',
                background: '#14532D', color: '#F7EFDF',
              }}
            >
              {playing ? '⏸ 暂停' : replaySeq === null ? '▶ 回放摆放过程' : '▶ 继续'}
            </button>
            <button
              onClick={() => { setPlaying(false); setReplaySeq(null); }}
              style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 14px', fontSize: 13, cursor: 'pointer' }}
            >
              查看最终
            </button>
            <button
              onClick={() => { setPlaying(true); setReplaySeq(0); }}
              style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 14px', fontSize: 13, cursor: 'pointer' }}
            >
              ↺ 重播
            </button>
          </div>
        </div>

        <div style={card}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>摆放清单（按时间）</div>
          {room.events.length === 0 ? (
            <div style={{ fontSize: 12, color: '#78716C' }}>还没有动作记录</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {room.events.map((ev) => (
                <div
                  key={ev.seq}
                  style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.6, padding: '6px 0', borderBottom: '1px solid #F0EBDD' }}
                >
                  <div style={{ width: 56, color: '#A89B86', flexShrink: 0 }}>{fmtTime(ev.at)}</div>
                  <div style={{ width: 78, color: '#57534E', flexShrink: 0, overflow: 'hidden' }}>
                    {actorOf(room, ev.actorId).split('（')[0]}
                  </div>
                  <div style={{ flex: 1 }}>{describeEvent(ev, room)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={card}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>导出</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={downloadTopView} style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 12px', fontSize: 12, cursor: 'pointer' }}>
              导出俯视高清图 (PNG)
            </button>
            <button onClick={downloadTimeline} style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 12px', fontSize: 12, cursor: 'pointer' }}>
              导出摆放清单 (CSV)
            </button>
            <button onClick={() => window.print()} style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 12px', fontSize: 12, cursor: 'pointer' }}>
              打印记录单 / 存 PDF
            </button>
            <button disabled={videoBusy} onClick={downloadVideo} style={{ border: '1px solid #CFC4AE', background: '#fff', borderRadius: 10, padding: '8px 12px', fontSize: 12, cursor: 'pointer' }}>
              {videoBusy ? '录制回放中…' : '导出回放视频 (WebM)'}
            </button>
          </div>
          <div style={{ fontSize: 11, color: '#A89B86', marginTop: 8 }}>
            {videoErr || '回放视频按事件逐步录制（约每步 0.65 秒），录制期间请勿关闭页面'}
          </div>
        </div>

        <div style={{ fontSize: 11, color: '#78716C', textAlign: 'center', padding: '8px 0 20px' }}>
          本记录仅记录摆放过程，不含评价或判断
        </div>
      </div>
    </div>
  );
}
