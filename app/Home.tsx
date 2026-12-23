'use client'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowRight,
  ArrowDown,
  Rotate3D,
  BriefcaseBusiness,
  Sparkles,
  Coffee,
  Leaf,
  Cookie,
  IceCreamBowl,
  Package,
  Heart,
  Lightbulb,
} from 'lucide-react'
import { Data } from './data'
import Image from 'next/image'
import { motion } from 'motion/react'
const Cup = dynamic(() => import('./Cup'), { ssr: false })
export function Hero({ data }: { data: Data }) {
  const [rotate, set] = useState(false),
    s = data.settings
  return (
    <section className='hero'>
      <div className='copy'>
        <div className='eyebrow'>
          <span />
          The cup you can eat
          <span />
        </div>
        <h1>
          {s.hero.split('|').map((line, i) => (
            <span key={i}>
              {line}
              {i === 3 && (
                <svg viewBox='0 0 350 32'>
                  <motion.path
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1, delay: 0.45 }}
                    d='M4 25 Q150 -5 342 12 Q180 6 66 29'
                    stroke='currentColor'
                    strokeWidth='6'
                    fill='none'
                    strokeLinecap='round'
                  />
                </svg>
              )}
            </span>
          ))}
        </h1>
        <p>{s.intro}</p>
        <div className='actions'>
          <a className='btn' href='/cups'>
            Shop Edible Cups <ArrowRight />
          </a>
          <a className='btn alt' href='/wholesale'>
            <BriefcaseBusiness /> Explore Wholesale
          </a>
        </div>
      </div>
      <div
        className={'productStage ' + (rotate ? 'rotating' : '')}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--x', ((e.clientX - r.left) / r.width - 0.5) * 22 + 'px')
          e.currentTarget.style.setProperty('--y', ((e.clientY - r.top) / r.height - 0.5) * 18 + 'px')
        }}
      >
        {rotate ? (
          <Cup />
        ) : (
          <button className='photo' onClick={() => set(true)} aria-label='Rotate biscuit cup'>
            <img
              src={s.heroImage || '/cup.webp'}
              fetchPriority='high'
              alt='Golden edible biscuit cup lined with chocolate, filled with a latte'
            />
            <i />
            <i />
            <i />
          </button>
        )}
        <button className='rotate' onClick={() => set(!rotate)}>
          <Rotate3D size={20} />
          {rotate ? 'Photo' : 'View in 3D'}
        </button>
        <svg className='seal' viewBox='0 0 120 120' aria-label='Sip it. Enjoy it. Eat it.'>
          <defs>
            <path id='ring' d='M60 60m-40 0a40 40 0 1 1 80 0a40 40 0 1 1 -80 0' />
          </defs>
          <polygon
            points={Array.from({ length: 40 }, (_, i) => {
              const r = i % 2 ? 55 : 60
              return (
                (60 + r * Math.cos((i * Math.PI) / 20)).toFixed(2) +
                ',' +
                (60 + r * Math.sin((i * Math.PI) / 20)).toFixed(2)
              )
            }).join(' ')}
          />
          <text>
            <textPath href='#ring' textLength='248'>
              SIP IT • ENJOY IT • EAT IT •{' '}
            </textPath>
          </text>
          <g stroke='currentColor' fill='none' strokeWidth='3.5' strokeLinecap='round' transform='rotate(-12 60 60)'>
            <path d='M38 46L44 78Q60 84 76 78L82 46M37 44Q60 39 83 44Q60 52 37 44M51 66Q60 77 69 66M52 57v3M68 57v3M54 36l2-5M64 36l2-5' />
          </g>
        </svg>
      </div>
      <a href='#experience' className='scroll'>
        <ArrowDown />
        Scroll to explore
      </a>
    </section>
  )
}
const scenes = [
  'Meet Your New Favourite Cup.',
  'Pour What You Love.',
  'Enjoy Every Sip.',
  'Now, Take A Bite.',
  'Nothing Left But Happiness.',
]
export function Experience() {
  const host = useRef<HTMLElement>(null),
    progress = useRef(0),
    [frame, set] = useState(0)
  useEffect(() => {
    let dispose = () => {},
      alive = true
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (!alive) return
      gsap.registerPlugin(ScrollTrigger)
      const st = ScrollTrigger.create({
        trigger: host.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          progress.current = self.progress
          set(Math.min(4, Math.floor((self.progress + 0.025) * 5)))
        },
      })
      dispose = () => st.kill()
    })
    return () => {
      alive = false
      dispose()
    }
  }, [])
  return (
    <section className='experience' ref={host} id='experience'>
      <div style={{ background: frame === 4 ? '#DDE8CE' : '#f5dfbf' }}>
        <small>0{frame + 1} / 05 · How it works</small>
        <h2 key={frame}>{scenes[frame]}</h2>
        <Cup progress={progress} />
        {frame === 4 ? (
          <a className='btn' href='/cups'>
            Experience CUP2EAT <ArrowRight />
          </a>
        ) : (
          <ArrowDown />
        )}
      </div>
    </section>
  )
}
export function Steps() {
  return (
    <section className='section center'>
      <small>Sip It. Enjoy It. Eat It.</small>
      <h2>Chai Piyo. Cup Khao!</h2>
      <div className='grid3'>
        {['Pour', 'Sip', 'Eat'].map((x, i) => (
          <div key={x}>
            <Image
              width={640}
              height={640}
              sizes='(max-width:620px) 90vw,30vw'
              className='round'
              src={'/step' + i + '.webp'}
              alt={x}
            />
            <h3>
              0{i + 1} — {x}
            </h3>
          </div>
        ))}
      </div>
    </section>
  )
}
export function Features({ data }: { data: Data }) {
  return (
    <section className='section center sage'>
      <h2>Why CUP2EAT?</h2>
      <div className='features'>
        {[
          'Edible biscuit cups',
          'Delicious flavours',
          'An alternative to disposables',
          'Tea & coffee rituals',
          'Dessert presentation',
          'Bulk enquiries',
          'Indian startup innovation',
          'A memorable last bite',
        ].map((x, i) => {
          const Icon = [Cookie, Sparkles, Leaf, Coffee, IceCreamBowl, Package, Lightbulb, Heart][i]
          return (
            <span key={x}>
              <Icon />
              {x}
            </span>
          )
        })}
      </div>
      {data.settings.badges && (
        <div className='actions'>
          {data.settings.badges.split('|').map((x) => (
            <span className='chip' key={x}>
              {x}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
