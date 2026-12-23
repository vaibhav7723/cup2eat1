'use client'
import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, ContactShadows, OrbitControls, Gltf } from '@react-three/drei'
import * as T from 'three'
function biscuit(bite: boolean) {
  const pos = [],
    uv = [],
    ind = [],
    n = 220,
    m = 88
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI,
        b = j / m,
        d = Math.abs(a - 1.32)
      const y = 2.36 * b - 1.18 - (bite && d < 0.59 ? (Math.sqrt(0.35 - d * d) + 0.045 * Math.cos(32 * d)) * b ** 5 : 0)
      const groove = Math.max(
        0,
        Math.min(
          Math.abs(Math.sin(((i / n) * 28 + b * 11) * Math.PI)),
          Math.abs(Math.sin(((i / n) * 28 - b * 11) * Math.PI)),
        ) - 0.32,
      )
      const r = 0.76 + 0.34 * b - 0.058 * groove + Math.random() * 0.014
      pos.push(r * Math.cos(a), y, r * Math.sin(a))
      uv.push(i / n, b)
      const k = j * (n + 1) + i
      if (i < n && j < m) ind.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ind)
  geo.computeVertexNormals()
  return geo
}
function Steam({ progress }: { progress?: React.RefObject<number> }) {
  const mesh = useRef<T.Mesh>(null!)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ clock }) => {
    const p = progress?.current ?? 0.43
    mesh.current.visible = p > 0.33 && p < 0.6
    uniforms.time.value = clock.elapsedTime
  })
  return (
    <mesh ref={mesh} position={[0, 1.82, 0]}>
      <planeGeometry args={[1.6, 1.85]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 st;uniform float time;void main(){
 float y=st.y,x=st.x-.5;float mist=0.;
 for(int i=0;i<4;i++){
 float a=float(i);float k=x+.14*sin(y*6.-time*1.3+a)+.055*sin(y*12.-time*2.4+a*2.)+a*.098-.15;
 mist+=exp(-k*k*400.)*(.16+.06*sin(y*18.-time*3.+a));
 }
 gl_FragColor=vec4(1.,.96,.87,mist*smoothstep(.05,.24,y)*(1.-smoothstep(.26,1.,y)));
 }`}
      />
    </mesh>
  )
}
function coffeeMap() {
  const el = document.createElement('canvas')
  el.width = el.height = 512
  const ctx = el.getContext('2d')!
  const g = ctx.createRadialGradient(250, 240, 10, 256, 256, 260)
  g.addColorStop(0, '#7e370e')
  g.addColorStop(0.73, '#a85516')
  g.addColorStop(0.96, '#de9443')
  g.addColorStop(1, '#5e2305')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 1300; j++) {
    const a = Math.random() * 6.28,
      r = 190 + Math.random() * 65
    ctx.fillStyle = j % 2 ? '#fff5c164' : '#6a301982'
    ctx.beginPath()
    ctx.arc(256 + r * Math.cos(a), 256 + r * Math.sin(a), Math.random() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 12; i++) {
    ctx.save()
    ctx.translate(256, 226 + i * 9)
    ctx.scale(1 - i * 0.078, 1 - i * 0.076)
    ctx.fillStyle = '#fff0c3'
    ctx.beginPath()
    ctx.moveTo(0, 159)
    ctx.bezierCurveTo(-315, -8, -104, -188, 0, -77)
    ctx.bezierCurveTo(104, -188, 315, -8, 0, 159)
    ctx.fill()
    ctx.strokeStyle = '#bb6929'
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.restore()
  }
  const texture = new T.CanvasTexture(el)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
function Mesh({ flavour, progress, model }: { flavour: string; progress?: React.RefObject<number>; model?: string }) {
  const cup = useRef<T.Group>(null!),
    fluid = useRef<T.Mesh>(null!),
    stream = useRef<T.Mesh>(null!),
    crumbs = useRef<T.Group>(null!),
    whole = useRef<T.Group>(null!),
    bit = useRef<T.Mesh>(null!),
    ripples = useRef<T.Mesh>(null!)
  const [normal, bitten, texture, rocks] = useMemo(() => {
    const data = new Uint8Array(256 * 256 * 4)
    for (let i = 0; i < data.length; i += 4) {
      const x = Math.random() * 82 + 168
      data.set([x, x, x, 255], i)
    }
    const tex = new T.DataTexture(data, 256, 256)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.repeat.set(3, 2)
    tex.needsUpdate = true
    return [
      biscuit(false),
      biscuit(true),
      tex,
      Array.from({ length: 70 }, () => [Math.random() * 6.28, Math.random(), Math.random()]),
    ] as const
  }, [])
  const latte = useMemo(coffeeMap, [])
  const birth = useRef<number | null>(null)
  const color = flavour === 'chocolate' ? '#ce762e' : flavour === 'vanilla' ? '#ffbe64' : '#e7973b'
  const material = (
    <meshStandardMaterial color={color} map={texture} bumpMap={texture} bumpScale={0.026} side={T.DoubleSide} />
  )
  useFrame(({ clock, pointer }) => {
    const p = progress?.current ?? 0.42,
      t = clock.elapsedTime,
      c = cup.current
    if (!c) return
    birth.current ??= t
    c.rotation.y = progress
      ? p < 0.6
        ? p * 6
        : 3.6 * (1 - Math.min(1, (p - 0.6) / 0.1))
      : Math.sin(t * 0.6) * 0.24 + pointer.x * 0.3 + Math.max(0, 1 - (t - birth.current) * 1.4) ** 3 * 3.8
    c.rotation.z = 0.045 * Math.sin(t) + pointer.y * 0.045
    const bite = p > 0.68,
      end = Math.max(0, (p - 0.82) / 0.18)
    c.scale.setScalar((1 + Math.max(0, 1 - Math.abs(p - 0.53) * 9) * 0.12) * (1 - Math.min(end * 4, 1)))
    whole.current.visible = !bite
    bit.current.visible = bite
    const fill = T.MathUtils.clamp(Math.min((p - 0.18) * 5, (0.64 - p) * 6), 0, 1)
    fluid.current.position.y = fill * 2.04 - 1.03
    fluid.current.scale.setScalar(0.67 + 0.318 * fill)
    fluid.current.visible = fill > 0
    stream.current.visible = !!progress && p > 0.18 && p < 0.41
    ripples.current.visible = stream.current.visible
    ripples.current.position.y = fluid.current.position.y + 0.03
    ripples.current.scale.setScalar(((t * 1.8) % 1) * 0.8 + 0.05)
    crumbs.current.children.forEach((o, i) => {
      const [a, b, d] = rocks[i],
        f = end || (p - 0.68) * 6
      o.visible = end > 0 || (bite && i < 14)
      o.scale.setScalar((end ? 0.06 + b * 0.18 : 0.025 + b * 0.048) * (1 - Math.min(1, f ** 3)))
      o.position.set(
        Math.cos(a) * (end ? 1 + f * d * 3 : 0.42),
        (end ? b * 2 - 1 : 1) + d * f * 2 - 6 * f * f,
        end ? Math.sin(a) * (1 + f) : 1,
      )
      o.rotation.set(a + f * 8, b + f * 5, d)
    })
  })
  return (
    <>
      <Steam progress={progress} />
      <group ref={cup}>
        <group visible={!model}>
          <group ref={whole}>
            <mesh geometry={normal}>{material}</mesh>
            <mesh position-y={1.18} rotation-x={Math.PI / 2}>
              <torusGeometry args={[1.045, 0.078, 16, 96]} />
              {material}
            </mesh>
            <mesh position-y={1.11} rotation-x={Math.PI / 2}>
              <torusGeometry args={[1.045, 0.069, 16, 96]} />
              <meshStandardMaterial color={flavour === 'vanilla' ? '#fff2cf' : '#4a1c0e'} roughness={0.27} />
            </mesh>
          </group>
          <mesh geometry={bitten} ref={bit}>
            {material}
          </mesh>
          <mesh position-y={-1.15}>
            <cylinderGeometry args={[0.77, 0.74, 0.1, 80]} />
            {material}
          </mesh>
          <mesh ref={fluid}>
            <cylinderGeometry args={[1, 1, 0.045, 96]} />
            <meshStandardMaterial map={latte} roughness={0.23} />
          </mesh>
          <mesh ref={ripples} rotation-x={Math.PI / 2}>
            <torusGeometry args={[1, 0.012, 8, 80]} />
            <meshStandardMaterial color='#e3ad70' />
          </mesh>
        </group>
        {model && (
          <Suspense>
            <Gltf src={model} />
          </Suspense>
        )}
      </group>
      <mesh ref={stream} position={[0, 1.95, 0]}>
        <cylinderGeometry args={[0.085, 0.056, 6, 24]} />
        <meshStandardMaterial color='#853512' roughness={0.2} />
      </mesh>
      <group ref={crumbs}>
        {rocks.map((_, i) => (
          <mesh key={i}>
            <dodecahedronGeometry args={[1]} />
            {material}
          </mesh>
        ))}
      </group>
      {!progress &&
        rocks.slice(0, 7).map(([a, b], i) => (
          <Float key={i} speed={2} rotationIntensity={3}>
            <mesh
              position={[1.58 * Math.cos(a), 1.4 * Math.sin(a), b - 0.5]}
              scale={flavour === 'elaichi' ? [0.084, 0.19, 0.09] : [0.15, 0.09, 0.15]}
            >
              {flavour === 'chocolate' ? <boxGeometry args={[1.5, 1, 1.5]} /> : <sphereGeometry />}
              <meshStandardMaterial
                color={flavour === 'elaichi' ? '#78853c' : flavour === 'vanilla' ? '#fff6cf' : '#502012'}
              />
            </mesh>
          </Float>
        ))}
    </>
  )
}
export default function Cup({
  flavour = 'chocolate',
  progress,
  model,
}: {
  flavour?: string
  progress?: React.RefObject<number>
  model?: string
}) {
  const host = useRef<HTMLDivElement>(null),
    [active, set] = useState(false)
  useEffect(() => {
    if (
      !document.createElement('canvas').getContext('webgl2') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const io = new IntersectionObserver(([e]) => set(e.isIntersecting))
    io.observe(host.current!)
    return () => io.disconnect()
  }, [progress])
  return (
    <div ref={host} className='viewer' aria-label='3D edible cup'>
      {active ? (
        <Canvas dpr={[1, 1.35]} camera={{ position: [0, 2.3, 5.8], fov: 39 }} gl={{ alpha: true }}>
          <ambientLight intensity={1.3} />
          <directionalLight position={[-4, 6, 3]} intensity={2.6} />
          <directionalLight position={[4, 1, -3]} intensity={2} />
          <Mesh key={flavour} flavour={flavour} progress={progress} model={model} />
          <ContactShadows frames={1} position-y={-1.52} scale={6} blur={3} opacity={0.38} />
          {!progress && <OrbitControls enableZoom={false} enablePan={false} />}
        </Canvas>
      ) : (
        <img src={'/' + flavour + '.webp'} alt={flavour + ' biscuit cup'} />
      )}
    </div>
  )
}
