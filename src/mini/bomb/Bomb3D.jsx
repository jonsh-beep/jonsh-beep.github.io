// Real-time 3D bomb for the TV (react-three-fiber, low-poly, dpr capped). The fuse burns toward the cap as time runs out,
// the whole bomb sways and pulses with the tick rate, shakes on strikes, goes green when defused and bursts into shards on BOOM.
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const CURVE = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(0.12, 1.75, 0), new THREE.Vector3(0.5, 2.0, 0.1), new THREE.Vector3(0.95, 1.85, 0.1)])

function LCD({ text, color }) {
  const cv = useMemo(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 192; return c }, [])
  const tex = useMemo(() => new THREE.CanvasTexture(cv), [cv])
  useEffect(() => {
    const g = cv.getContext('2d'); g.fillStyle = '#12060a'; g.fillRect(0, 0, 512, 192)
    g.shadowColor = color; g.shadowBlur = 28; g.fillStyle = color; g.font = '900 150px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, 256, 100); g.fillText(text, 256, 100); tex.needsUpdate = true
  }, [text, color, cv, tex])
  return <mesh position={[0, 0.2, 1.4]}><planeGeometry args={[1.5, 0.56]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
}

function Fuse({ frac, alive }) {
  const geo = useMemo(() => {
    const f = Math.max(0.04, Math.min(1, frac)), pts = CURVE.getPoints(30).slice(0, Math.max(3, Math.round(30 * f) + 1))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.055, 6, false)
  }, [Math.round(frac * 30)]) // eslint-disable-line
  return <mesh geometry={geo}><meshStandardMaterial color={alive ? '#c9a36a' : '#6b7280'} roughness={0.8} /></mesh>
}

function Spark({ frac }) {
  const g = useRef(), l = useRef(), bits = useRef([])
  const pos = useMemo(() => CURVE.getPoint(Math.max(0.04, Math.min(1, frac))), [Math.round(frac * 30)]) // eslint-disable-line
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    l.current.intensity = 4 + Math.sin(t * 40) * 2 + Math.random() * 2
    g.current.scale.setScalar(1 + Math.sin(t * 30) * 0.25)
    bits.current.forEach((m, i) => { if (!m) return; const k = (t * 2.2 + i / 7) % 1; m.position.set(Math.cos(i * 2.4 + t) * k * 0.45, k * 0.55, Math.sin(i * 2.4) * k * 0.3); m.scale.setScalar(1 - k) })
  })
  return (
    <group position={pos}>
      <group ref={g}><mesh><icosahedronGeometry args={[0.13, 0]} /><meshBasicMaterial color="#fff3a3" toneMapped={false} /></mesh><mesh><icosahedronGeometry args={[0.22, 0]} /><meshBasicMaterial color="#ff8a1f" transparent opacity={0.45} toneMapped={false} /></mesh></group>
      {Array.from({ length: 7 }).map((_, i) => <mesh key={i} ref={(m) => (bits.current[i] = m)}><octahedronGeometry args={[0.05, 0]} /><meshBasicMaterial color={i % 2 ? '#ffd166' : '#ff7a1a'} toneMapped={false} /></mesh>)}
      <pointLight ref={l} color="#ff9a3d" intensity={4} distance={6} />
    </group>
  )
}

function Shards({ boomAt }) {
  const items = useMemo(() => Array.from({ length: 22 }, () => ({ v: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 1, (Math.random() - 0.2) * 5), r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), s: 0.15 + Math.random() * 0.3 })), [])
  const refs = useRef([]), fire = useRef(), light = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime - boomAt.current
    refs.current.forEach((m, i) => { if (!m) return; const it = items[i]; m.position.set(it.v.x * t, it.v.y * t - 4.5 * t * t, it.v.z * t); m.rotation.set(it.r.x * t, it.r.y * t, it.r.z * t); m.scale.setScalar(Math.max(0.01, 1 - t / 2.4)) })
    fire.current.scale.setScalar(0.3 + t * 6); fire.current.material.opacity = Math.max(0, 0.9 - t * 1.6); light.current.intensity = Math.max(0, 60 - t * 90)
  })
  return (
    <group>
      {items.map((it, i) => <mesh key={i} ref={(m) => (refs.current[i] = m)}><icosahedronGeometry args={[it.s, 0]} /><meshStandardMaterial color={i % 3 ? '#232838' : '#ff7a1a'} metalness={0.6} roughness={0.5} emissive={i % 3 ? '#000' : '#ff3d00'} emissiveIntensity={i % 3 ? 0 : 1.2} /></mesh>)}
      <mesh ref={fire}><icosahedronGeometry args={[1, 1]} /><meshBasicMaterial color="#ffb02e" transparent opacity={0.9} toneMapped={false} /></mesh>
      <pointLight ref={light} color="#ff8a3d" intensity={0} distance={25} />
    </group>
  )
}

function Scene({ clock, frac, speed, strikes, state }) {
  const grp = useRef(), body = useRef(), red = useRef(), shake = useRef(0), prevStrikes = useRef(strikes), boomAt = useRef(0), prevState = useRef(state)
  const color = state === 'defused' ? '#4ade80' : state === 'urgent' ? '#ff2d2d' : '#ff6b3b'
  const stars = useMemo(() => { const p = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) { p[i * 3] = (Math.random() - 0.5) * 16; p[i * 3 + 1] = (Math.random() - 0.5) * 9; p[i * 3 + 2] = -2 - Math.random() * 6 } return p }, [])
  const starRef = useRef()
  useFrame(({ clock: c }, dt) => {
    const t = c.elapsedTime
    if (strikes > prevStrikes.current) shake.current = 1
    prevStrikes.current = strikes
    if (state === 'boom' && prevState.current !== 'boom') boomAt.current = t
    prevState.current = state
    shake.current = Math.max(0, shake.current - dt * 2.2)
    if (starRef.current) starRef.current.rotation.y = t * 0.02
    if (!grp.current) return
    const urgent = state === 'urgent', beat = Math.sin(t * Math.PI * 2 * Math.min(4, speed) * (urgent ? 1.6 : 1))
    grp.current.rotation.y = Math.sin(t * 0.6) * 0.32 + shake.current * Math.sin(t * 60) * 0.12
    grp.current.rotation.x = Math.sin(t * 0.45) * 0.1 + shake.current * Math.cos(t * 55) * 0.08
    grp.current.position.y = Math.sin(t * 1.1) * 0.08 + (urgent ? Math.random() * 0.02 : 0)
    grp.current.position.x = shake.current * (Math.random() - 0.5) * 0.4
    const s = 1 + (state === 'run' || urgent ? Math.max(0, beat) * (urgent ? 0.045 : 0.02) : 0)
    grp.current.scale.setScalar(s)
    red.current.intensity = urgent ? 3 + beat * 3 : state === 'defused' ? 2 : 0.6
  })
  const alive = state === 'run' || state === 'urgent'
  return (
    <>
      <ambientLight intensity={0.55} /><directionalLight position={[3, 5, 4]} intensity={2.4} color="#fff1d6" /><directionalLight position={[-5, 2, -3]} intensity={1.2} color="#6aa0ff" />
      <pointLight ref={red} position={[0, 0.2, 2.6]} color={color} distance={9} />
      <points ref={starRef}><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry><pointsMaterial size={0.05} color="#ffd9a0" transparent opacity={0.6} /></points>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.75, 0]}><circleGeometry args={[2.1, 32]} /><meshBasicMaterial color="#000" transparent opacity={0.35} /></mesh>
      {state === 'boom' ? <Shards boomAt={boomAt} /> : (
        <group ref={grp}>
          <mesh ref={body}><sphereGeometry args={[1.2, 32, 24]} /><meshStandardMaterial color="#1b2030" metalness={0.75} roughness={0.32} emissive={state === 'defused' ? '#16a34a' : '#000'} emissiveIntensity={state === 'defused' ? 0.5 : 0} /></mesh>
          <mesh position={[0, 1.22, 0]}><cylinderGeometry args={[0.32, 0.4, 0.3, 16]} /><meshStandardMaterial color="#9aa3b5" metalness={0.9} roughness={0.25} /></mesh>
          <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.18, 0.1, 10, 48]} /><meshStandardMaterial color="#facc15" metalness={0.3} roughness={0.5} /></mesh>
          <mesh position={[0, -0.7, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.08, 0.06, 10, 48]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, 0.2, 1.28]}><boxGeometry args={[1.75, 0.78, 0.22]} /><meshStandardMaterial color="#0b0d14" metalness={0.8} roughness={0.3} /></mesh>
          <LCD text={clock} color={color} />
          {[-0.95, 0.95].map((x) => <mesh key={x} position={[x * 0.9, 0.62, 1.3]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.2} /></mesh>)}
          <Fuse frac={alive ? frac : 0.35} alive={alive} />
          {alive && <Spark frac={frac} />}
        </group>)}
    </>
  )
}

export default function Bomb3D(props) {
  return (
    <Canvas resize={{ scroll: false, offsetSize: true }} dpr={[1, 2]} camera={{ position: [0, 0.3, 5.4], fov: 45 }} gl={{ antialias: true, alpha: true }} style={{ width: '100%', height: '100%' }}>
      <Scene {...props} />
    </Canvas>
  )
}
