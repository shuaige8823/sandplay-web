import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getCatalogItem } from '@/lib/sandplay/catalog';
import { useSandplayRoom, type ServerPiece } from '@/lib/sandplay/room-store';
import { sandplaySocket, sandplayTouches } from '@/lib/sandplay/socket';
import Piece3D from './Piece3D';

/** 页面层（DOM 拖拽）用的屏幕坐标 → 沙盘平面坐标 解析器 */
export const sandplaySceneApi: {
  resolve?: (clientX: number, clientY: number) => { x: number; z: number } | null;
} = {};

const TRAY_W = 57;
const TRAY_D = 72;

function resolveClientPoint(
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  dom: HTMLCanvasElement,
): { x: number; z: number } | null {
  const rect = dom.getBoundingClientRect();
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const p = new THREE.Vector3();
  if (!rc.ray.intersectPlane(plane, p)) return null;
  if (Math.abs(p.x) > TRAY_W / 2 - 1.5 || Math.abs(p.z) > TRAY_D / 2 - 1.5) return null;
  return { x: p.x, z: p.z };
}

function makeTrayTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#6B5745';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const y = Math.random() * 512;
    g.strokeStyle = `rgba(30,20,12,${(0.04 + Math.random() * 0.1).toFixed(2)})`;
    g.lineWidth = 0.6 + Math.random() * 1.5;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(160, y + (Math.random() * 9 - 4.5), 340, y + (Math.random() * 9 - 4.5), 512, y + Math.random() * 7 - 3);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Tray() {
  const tex = useMemo(makeTrayTexture, []);
  return (
    <group>
      <mesh position={[0, -1.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[TRAY_W, 2.4, TRAY_D]} />
        <meshStandardMaterial map={tex ?? undefined} color="#ffffff" roughness={0.94} metalness={0} />
      </mesh>
      {/* 四边木框 */}
      {([
        { p: [0, 0.6, TRAY_D / 2 + 0.8], a: [TRAY_W + 3.2, 3.2, 1.6] },
        { p: [0, 0.6, -(TRAY_D / 2 + 0.8)], a: [TRAY_W + 3.2, 3.2, 1.6] },
        { p: [-(TRAY_W / 2 + 0.8), 0.6, 0], a: [1.6, 3.2, TRAY_D] },
        { p: [TRAY_W / 2 + 0.8, 0.6, 0], a: [1.6, 3.2, TRAY_D] },
      ] as { p: [number, number, number]; a: [number, number, number] }[]).map((r, i) => (
        <mesh key={i} position={r.p} castShadow receiveShadow>
          <boxGeometry args={r.a} />
          <meshStandardMaterial color="#3F3024" roughness={0.92} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

function PieceInstance({ p }: { p: ServerPiece }) {
  const item = getCatalogItem(p.catalogId);
  const select = useSandplayRoom((s) => s.select);
  const optimisticUpdate = useSandplayRoom((s) => s.optimisticUpdate);
  const { camera, gl } = useThree();
  const itemRef = useRef(item);
  itemRef.current = item;
  const allPieces = useSandplayRoom((s) => s.room?.pieces) ?? [];

  if (!item) return null;

  const post = p.posture;
  const innerRot: [number, number, number] =
    post === 'stand' ? [0, 0, 0] : post === 'side' ? [0, 0, Math.PI / 2] : [-Math.PI / 2, 0, 0];
  const stackTarget = p.stackOn ? allPieces.find((q) => q.id === p.stackOn && q.active) : undefined;
  const stackTargetItem = stackTarget ? getCatalogItem(stackTarget.catalogId) : undefined;
  const stackY = stackTarget
    ? 4.32 * (stackTargetItem?.size ?? 1) * (stackTarget.scale || 1) * (stackTarget.posture === 'stand' ? 1 : 0.3)
    : 0;
  const yOff = (post === 'stand' ? 0 : 0.72) + stackY;

  const onPointerDown = (e: any) => {
    e.stopPropagation();
    select(p.id);
    const s = useSandplayRoom.getState();
    const holder = s.locks[p.id];
    if (holder && holder !== s.you?.id) return; // 别人正在拖这件
    sandplaySocket.lock(p.id, true);
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch' && sandplayTouches.count >= 2) return; // 双指手势时不平移
      const pt = resolveClientPoint(ev.clientX, ev.clientY, camera, gl.domElement);
      if (!pt) return;
      moved = true;
      optimisticUpdate(p.id, { x: pt.x, z: pt.z });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      sandplaySocket.lock(p.id, false);
      if (sandplayTouches.pinched) return; // 刚做过双指旋转/缩放
      if (!moved) return;
      const now = useSandplayRoom.getState().room?.pieces.find((q) => q.id === p.id);
      if (now && (now.x !== p.x || now.z !== p.z)) {
        sandplaySocket.cmd({ type: 'transform', targetId: p.id, payload: { x: now.x, z: now.z } });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <group
      position={[p.x, 0, p.z]}
      rotation={[0, (p.rotation * Math.PI) / 180, 0]}
      onPointerDown={onPointerDown}
    >
      <group position={[0, yOff, 0]} rotation={innerRot} scale={p.scale}>
        <Piece3D item={item} />
      </group>
    </group>
  );
}

function SelectionRing() {
  const selectedId = useSandplayRoom((s) => s.selectedId);
  const room = useSandplayRoom((s) => s.room);
  const sel = room?.pieces.find((p) => p.id === selectedId && p.active);
  if (!sel) return null;
  const item = getCatalogItem(sel.catalogId);
  const s = (item?.size ?? 1) * sel.scale;
  return (
    <mesh position={[sel.x, 0.03, sel.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[1.25 * s, 1.42 * s, 64]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
}

function CameraRig() {
  const view = useSandplayRoom((s) => s.view);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    if (view === 'top') {
      camera.position.set(0, 105, 0.001);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    } else if (view === 'persp') {
      camera.position.set(0, 60, 70);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, -3);
      camera.updateProjectionMatrix();
    } else {
      // orbit
      camera.up.set(0, 1, 0);
    }
  }, [view, camera]);

  if (view !== 'orbit') return null;
  return <OrbitControls makeDefault enabled enablePan={false} minDistance={30} maxDistance={170} target={[0, 0, 0]} />;
}

function SceneBridge() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    sandplaySceneApi.resolve = (cx, cy) => resolveClientPoint(cx, cy, camera, gl.domElement);
    return () => {
      sandplaySceneApi.resolve = undefined;
    };
  }, [camera, gl]);
  return null;
}

function SceneContent() {
  const room = useSandplayRoom((s) => s.room);
  const pieces = (room?.pieces ?? []).filter((p) => p.active);
  return (
    <>
      <color attach="background" args={['#F4F0E5']} />
      <hemisphereLight args={[0xfff8ec, 0x8f806f, 1.45]} />
      <directionalLight
        position={[18, 70, 40]}
        intensity={2.0}
        color={0xfff2dc}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-30, 30, -20]} intensity={0.4} color={0xfff6e8} />

      {/* 地面（让盘子的影子有地方落） */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.4, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#F4F0E5" roughness={1} />
      </mesh>

      <Tray />

      {pieces.map((p) => (
        <PieceInstance key={p.id} p={p} />
      ))}

      <SelectionRing />

      <ContactShadows
        position={[0, 0.02, 0]}
        opacity={0.28}
        scale={70}
        blur={2.6}
        far={5}
        resolution={512}
        color="#2a1a0a"
      />

      <CameraRig />
      <SceneBridge />
    </>
  );
}

export default function SandplayScene() {
  const select = useSandplayRoom((s) => s.select);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      camera={{ fov: 40, position: [0, 60, 70], near: 0.1, far: 500 }}
      onPointerMissed={() => select(null)}
      style={{ position: 'absolute', inset: 0 }}
    >
      <SceneContent />
    </Canvas>
  );
}
