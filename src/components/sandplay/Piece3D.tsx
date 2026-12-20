import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { EYE_COLOR, SANDPAY_COLORS, type CatalogItem } from '@/lib/sandplay/catalog';

/* ---------- 程序化细木纹（哑光、低对比，不抢） ---------- */
let grainCache: THREE.Texture | null = null;
function getGrain(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (grainCache) return grainCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 256;
    g.strokeStyle = `rgba(70,45,20,${0.03 + Math.random() * 0.06})`;
    g.lineWidth = 0.8 + Math.random() * 1.4;
    g.beginPath();
    g.moveTo(-4, y);
    g.bezierCurveTo(70, y + Math.random() * 6 - 3, 170, y + Math.random() * 6 - 3, 260, y + Math.random() * 4 - 2);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  grainCache = t;
  return t;
}

const V2 = (a: [number, number][]) => a.map(([x, y]) => new THREE.Vector2(x, y));

const P_STD_CYL = V2([[0, 0], [0.78, 0], [0.86, 0.18], [0.8, 1.0], [0.66, 2.6], [0.5, 3.36], [0.45, 3.5]]);
const P_STD_CONE = V2([[0, 0], [0.9, 0], [0.8, 0.25], [0.55, 1.5], [0.36, 3.3], [0.26, 3.75]]);
const P_CONE = V2([[0, 0], [0.9, 0], [0.78, 0.22], [0.45, 2.4], [0.12, 4.6]]);
const P_POINTY = V2([[0, 0], [0.82, 0], [0.66, 1.1], [0.5, 1.45], [0.52, 1.5]]);

interface Props {
  item: CatalogItem;
}

/**
 * 按《学动序号图》的 5 类造型建模：
 * 标准小人 / 尖锥人 / 戴帽人 / 方块 / 小球
 * 每件**只有一颗黑点**（不是两只眼睛）；无嘴鼻、无颜色以外的性别职业暗示。
 */
export default function Piece3D({ item }: Props) {
  const color = SANDPAY_COLORS[item.color];
  const mat = useMemo(() => {
    const map = getGrain();
    return new THREE.MeshStandardMaterial({
      color: color.hex,
      map: map ?? undefined,
      roughness: 0.9,
      metalness: 0,
    });
  }, [color.hex]);
  const eyeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: EYE_COLOR, roughness: 0.7, metalness: 0 }),
    [],
  );

  const eyes = (pts: [number, number, number][], r = 0.1) =>
    pts.map((p, i) => (
      <mesh key={`e${i}`} position={p} material={eyeMat}>
        <sphereGeometry args={[r, 16, 12]} />
      </mesh>
    ));

  let body: JSX.Element;
  switch (item.kind) {
    case 'stdCyl':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat}>
            <latheGeometry args={[P_STD_CYL, 40]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.92, 0]}>
            <sphereGeometry args={[0.74, 32, 24]} />
          </mesh>
          {eyes([[0, 4.03, 0.73]], 0.17)}
        </>
      );
      break;
    case 'stdCone':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat}>
            <latheGeometry args={[P_STD_CONE, 40]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.95, 0]}>
            <sphereGeometry args={[0.72, 32, 24]} />
          </mesh>
          {eyes([[0, 4.06, 0.70]], 0.17)}
        </>
      );
      break;
    case 'round':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 1.02, 0]} scale={[1.02, 1.05, 1.02]}>
            <sphereGeometry args={[1.02, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.3, 0]}>
            <sphereGeometry args={[0.74, 32, 24]} />
          </mesh>
          {eyes([[0, 3.42, 0.73]], 0.17)}
        </>
      );
      break;
    case 'cone':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat}>
            <latheGeometry args={[P_CONE, 40]} />
          </mesh>
          {eyes([[0, 3.15, 0.33]], 0.14)}
        </>
      );
      break;
    case 'hatWide':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 0.95, 0]}>
            <sphereGeometry args={[0.95, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 1.82, 0]}>
            <cylinderGeometry args={[0.5, 0.56, 0.44, 32]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.5, 0]}>
            <sphereGeometry args={[0.68, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.2, 0]}>
            <cylinderGeometry args={[1.35, 1.35, 0.16, 48]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.55, 0]}>
            <cylinderGeometry args={[0.6, 0.66, 0.52, 32]} />
          </mesh>
          {eyes([[0, 2.6, 0.66]], 0.17)}
        </>
      );
      break;
    case 'hatCap':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 0.95, 0]}>
            <sphereGeometry args={[0.95, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 1.82, 0]}>
            <cylinderGeometry args={[0.48, 0.56, 0.44, 32]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.45, 0]}>
            <sphereGeometry args={[0.68, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.9, 0]} scale={[1, 0.5, 1]}>
            <sphereGeometry args={[0.88, 32, 24]} />
          </mesh>
          {eyes([[0, 2.55, 0.66]], 0.17)}
        </>
      );
      break;
    case 'hatTop':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 0.95, 0]}>
            <sphereGeometry args={[0.95, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 1.82, 0]}>
            <cylinderGeometry args={[0.5, 0.56, 0.44, 32]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.45, 0]}>
            <sphereGeometry args={[0.68, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.22, 0]}>
            <cylinderGeometry args={[0.56, 0.64, 0.72, 32]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.86, 0]}>
            <cylinderGeometry args={[0.7, 0.7, 0.1, 32]} />
          </mesh>
          {eyes([[0, 2.55, 0.66]], 0.17)}
        </>
      );
      break;
    case 'snow':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 0.95, 0]}>
            <sphereGeometry args={[0.95, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.38, 0]}>
            <sphereGeometry args={[0.68, 32, 24]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 3.5, 0]}>
            <sphereGeometry args={[0.5, 32, 24]} />
          </mesh>
          {eyes([[0, 3.58, 0.49]], 0.12)}
        </>
      );
      break;
    case 'pointyHat':
      body = (
        <>
          <mesh castShadow receiveShadow material={mat}>
            <latheGeometry args={[P_POINTY, 40]} />
          </mesh>
          <mesh castShadow material={mat} position={[0, 2.95, 0]}>
            <coneGeometry args={[0.5, 3.0, 32]} />
          </mesh>
          {eyes([[0, 1.8, 0.44]], 0.14)}
        </>
      );
      break;
    case 'block':
      body = (
        <>
          <RoundedBox
            args={[2.45, 3.5, 1.5]}
            radius={0.16}
            smoothness={4}
            position={[0, 1.75, 0]}
            castShadow
            receiveShadow
            material={mat}
          />
          {eyes([[0, 2.2, 0.77]], 0.19)}
        </>
      );
      break;
    case 'ball':
    default:
      body = (
        <>
          <mesh castShadow receiveShadow material={mat} position={[0, 0.92, 0]}>
            <sphereGeometry args={[0.92, 32, 24]} />
          </mesh>
          {eyes([[0, 1.05, 0.90]], 0.15)}
        </>
      );
      break;
  }

  return (
    <group scale={[item.size * item.girth, item.size, item.size * item.girth]}>
      {body}
    </group>
  );
}
