import type { RoomData, ServerEvent, ServerPiece } from './room-store';

/** 把一个事件应用到 pieces 数组（回放/记录用，与 room-store 的 applyEvent 同义） */
export function applyEventToPieces(pieces: ServerPiece[], ev: ServerEvent): ServerPiece[] {
  if (ev.type === 'place') {
    const p = (ev.payload ?? {}) as any;
    return [
      ...pieces,
      {
        id: ev.targetId as string,
        catalogId: p.catalogId,
        x: p.x ?? 0,
        z: p.z ?? 0,
        rotation: p.rotation ?? 0,
        scale: p.scale ?? 1,
        posture: p.posture ?? 'stand',
        stackOn: p.stackOn ?? null,
        active: true,
        createdBy: ev.actorId,
        createdAt: ev.at,
        lastSeq: ev.seq,
      },
    ];
  }
  if (ev.type === 'transform') {
    const after = (ev.payload?.after ?? {}) as Record<string, unknown>;
    return pieces.map((p) => (p.id === ev.targetId ? ({ ...p, ...after } as ServerPiece) : p));
  }
  if (ev.type === 'remove') {
    return pieces.map((p) => (p.id === ev.targetId ? { ...p, active: false, removedAt: ev.at } : p));
  }
  if (ev.type === 'undo' || ev.type === 'redo') {
    const m = (ev.type === 'undo' ? ev.payload?.inverse : ev.payload?.forward) as
      | { kind: 'set'; id: string; patch: Record<string, unknown> }
      | { kind: 'add'; piece: ServerPiece }
      | undefined;
    if (!m) return pieces;
    if (m.kind === 'add') return [...pieces.filter((p) => p.id !== m.piece.id), m.piece];
    return pieces.map((p) => {
      if (p.id !== m.id) return p;
      const next = { ...p, ...m.patch } as ServerPiece;
      if (m.patch.active === true) next.removedAt = undefined;
      return next;
    });
  }
  return pieces;
}

/** 按事件流重放到 seq（含）时，盘面上的 pieces */
export function piecesAtSeq(room: RoomData, seqInclusive: number): ServerPiece[] {
  let pieces: ServerPiece[] = [];
  for (const ev of room.events) {
    if (ev.seq > seqInclusive) break;
    pieces = applyEventToPieces(pieces, ev);
  }
  return pieces;
}
