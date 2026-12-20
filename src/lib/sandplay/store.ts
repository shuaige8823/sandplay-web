import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SandplayVersion } from './catalog';

export type Posture = 'stand' | 'side' | 'flat';
export type SandplayView = 'persp' | 'top' | 'orbit';

/** 盘面上的一件木偶（局部草稿态；服务端版本见服务端 data model） */
export interface SPiece {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotation: number; // 度
  scale: number;
  posture: Posture;
  stackOn?: string | null;
}

export type UndoAction =
  | { type: 'add'; id: string; piece: SPiece }
  | { type: 'remove'; id: string; piece: SPiece }
  | { type: 'update'; id: string; before: Partial<SPiece>; after: Partial<SPiece> };

interface SandplayState {
  version: SandplayVersion;
  pieces: SPiece[];
  selectedId: string | null;
  view: SandplayView;
  undoStack: UndoAction[];
  redoStack: UndoAction[];

  setVersion: (v: SandplayVersion) => void;
  setView: (v: SandplayView) => void;
  select: (id: string | null) => void;
  addPiece: (catalogId: string, x: number, z: number) => string;
  updatePiece: (id: string, patch: Partial<SPiece>, record?: boolean) => void;
  removePiece: (id: string) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

function uid(): string {
  const r =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  return `p-${r}`;
}

const MAX_UNDO = 200;
function pushUndo(arr: UndoAction[], act: UndoAction): UndoAction[] {
  return [...arr, act].slice(-MAX_UNDO);
}

export const useSandplayStore = create<SandplayState>()(
  persist(
    (set, get) => ({
      version: 'family',
      pieces: [],
      selectedId: null,
      view: 'persp',
      undoStack: [],
      redoStack: [],

      setVersion: (v) => set({ version: v }),
      setView: (v) => set({ view: v }),
      select: (id) => set({ selectedId: id }),

      addPiece: (catalogId, x, z) => {
        const piece: SPiece = {
          id: uid(),
          catalogId,
          x,
          z,
          rotation: 0,
          scale: 1,
          posture: 'stand',
          stackOn: null,
        };
        set((s) => ({
          pieces: [...s.pieces, piece],
          selectedId: piece.id,
          undoStack: pushUndo(s.undoStack, { type: 'add', id: piece.id, piece }),
          redoStack: [],
        }));
        return piece.id;
      },

      updatePiece: (id, patch, record = true) => {
        const before = get().pieces.find((p) => p.id === id);
        if (!before) return;
        const beforePatch: Partial<SPiece> = {};
        for (const k of Object.keys(patch) as (keyof SPiece)[]) {
          // @ts-expect-error dynamic assignment
          beforePatch[k] = before[k];
        }
        set((s) => ({
          pieces: s.pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          undoStack: record
            ? pushUndo(s.undoStack, { type: 'update', id, before: beforePatch, after: { ...patch } })
            : s.undoStack,
          redoStack: record ? [] : s.redoStack,
        }));
      },

      removePiece: (id) => {
        const piece = get().pieces.find((p) => p.id === id);
        if (!piece) return;
        set((s) => ({
          pieces: s.pieces.filter((p) => p.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
          undoStack: pushUndo(s.undoStack, { type: 'remove', id, piece }),
          redoStack: [],
        }));
      },

      undo: () => {
        const { undoStack, pieces } = get();
        if (!undoStack.length) return;
        const act = undoStack[undoStack.length - 1];
        let nextPieces = pieces;
        let selectedId: string | null | undefined;
        if (act.type === 'add') {
          nextPieces = pieces.filter((p) => p.id !== act.id);
          selectedId = null;
        } else if (act.type === 'remove') {
          nextPieces = [...pieces, act.piece];
        } else {
          nextPieces = pieces.map((p) =>
            p.id === act.id ? { ...p, ...act.before } : p,
          );
        }
        set((s) => ({
          undoStack: undoStack.slice(0, -1),
          redoStack: pushUndo(s.redoStack, act),
          pieces: nextPieces,
          ...(selectedId === null ? { selectedId: null } : {}),
        }));
      },

      redo: () => {
        const { redoStack, pieces } = get();
        if (!redoStack.length) return;
        const act = redoStack[redoStack.length - 1];
        let nextPieces = pieces;
        if (act.type === 'add') {
          nextPieces = [...pieces.filter((p) => p.id !== act.id), act.piece];
        } else if (act.type === 'remove') {
          nextPieces = pieces.filter((p) => p.id !== act.id);
        } else {
          nextPieces = pieces.map((p) =>
            p.id === act.id ? { ...p, ...act.after } : p,
          );
        }
        set((s) => ({
          redoStack: redoStack.slice(0, -1),
          undoStack: pushUndo(s.undoStack, act),
          pieces: nextPieces,
        }));
      },

      reset: () =>
        set({ pieces: [], selectedId: null, undoStack: [], redoStack: [], view: 'persp' }),
    }),
    {
      name: 'sandplay-draft-v1',
      partialize: (s) => ({
        version: s.version,
        pieces: s.pieces,
        view: s.view,
      }),
    },
  ),
);
