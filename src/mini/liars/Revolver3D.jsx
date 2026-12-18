// Low-poly 3D revolver cylinder (react-three-fiber). Spins, lands on chamber `pull`, and on a fatal chamber
// flashes muzzle light and shakes. Loaded lazily on the TV only; dpr capped for performance.
import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'

const SPIN_S = 1.4, FIRE_AT = 1.7
function Gun({ pull, dead }) {
  const cyl = useRef(), grp = useRef(), light = useRef(), bullet = useRef(), t = useRef(0)
  const final = -((pull - 1) * Math.PI) / 3 - 4 * Math.PI
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    const p = Math.min(1, t.current / SPIN_S), e = 1 - Math.pow(1 - p, 3)
    cyl.current.rotation.z = final * e
    if (bullet.current) bullet.current.visible = dead && t.current > SPIN_S
    const f = t.current - FIRE_AT
    if (dead && f > 0 && f < 0.7) { const k = 1 - f / 0.7; grp.current.position.x = Math.sin(f * 90) * 0.12 * k; grp.current.position.y = Math.cos(f * 70) * 0.08 * k; light.current.intensity = 40 * k }
    else { grp.current.position.x = 0; grp.current.position.y = 0; light.current.intensity = 0 }
  })
  const ch = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 3; return [Math.cos(a) * 0.68, Math.sin(a) * 0.68, i] })
  return (
    <group ref={grp} rotation={[-0.3, -0.5, 0]}>
      <mesh position={[0, 0, -0.85]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.28, 1.28, 0.3, 28]} /><meshStandardMaterial color="#3a4052" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0, 1.35, -0.2]}><boxGeometry args={[0.6, 0.55, 2.3]} /><meshStandardMaterial color="#596177" metalness={0.85} roughness={0.3} /></mesh>
      <mesh position={[0, 1.7, -1.1]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.32, 0.7, 0.3]} /><meshStandardMaterial color="#2b3040" metalness={0.8} roughness={0.4} /></mesh>
      <group ref={cyl}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.1, 1.1, 1.5, 32]} /><meshStandardMaterial color="#9aa3b5" metalness={0.9} roughness={0.28} /></mesh>
        <mesh position={[0, 0, 0.752]}><circleGeometry args={[0.2, 20]} /><meshStandardMaterial color="#c9a227" metalness={0.9} roughness={0.3} /></mesh>
        {ch.map(([x, y, i]) => (
          <group key={i} position={[x, y, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.27, 0.27, 1.54, 20]} /><meshStandardMaterial color="#10121a" roughness={0.9} /></mesh>
            {i === pull - 1 && <mesh ref={bullet} position={[0, 0, 0.7]} rotation={[Math.PI / 2, 0, 0]} visible={false}><cylinderGeometry args={[0.22, 0.22, 0.2, 16]} /><meshStandardMaterial color="#ffb02e" emissive="#ff5a1f" emissiveIntensity={1.4} metalness={0.9} roughness={0.2} /></mesh>}
          </group>
        ))}
      </group>
      <mesh position={[0, 1.62, 0.7]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.16, 0.3, 3]} /><meshStandardMaterial color="#ffd166" emissive="#ffb703" emissiveIntensity={0.8} /></mesh>
      <pointLight ref={light} position={[0, 0.2, 2.2]} color="#ff9a3d" intensity={0} distance={12} />
    </group>
  )
}
export default function Revolver3D({ pull, dead }) {
  return (
    <Canvas resize={{ scroll: false, offsetSize: true }} dpr={[1, 2]} camera={{ position: [0, 0.2, 3.7], fov: 42 }} gl={{ antialias: true, alpha: true }} style={{ width: '100%', height: '100%' }}>
      <ambientLight intensity={0.9} /><directionalLight position={[3, 4, 5]} intensity={2.6} color="#fff1d6" /><directionalLight position={[-4, -1, 2]} intensity={0.8} color="#7aa8ff" />
      <Gun pull={pull} dead={dead} />
    </Canvas>
  )
}
