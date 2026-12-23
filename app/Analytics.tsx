'use client'
import { useState, useEffect } from 'react'
import Script from 'next/script'
export default function Analytics() {
  const ga = process.env.NEXT_PUBLIC_GA_ID,
    pixel = process.env.NEXT_PUBLIC_META_PIXEL
  const [consent, set] = useState<string | null>(null)
  useEffect(() => {
    if (!location.search && !['/track', '/account', '/checkout'].includes(location.pathname))
      set(localStorage.getItem('analytics') || 'ask')
  }, [])
  if ((!ga && !pixel) || !consent) return null
  function choose(value: string) {
    localStorage.setItem('analytics', value)
    set(value)
    if (value === 'no' && consent === 'yes') location.reload()
  }
  return consent === 'ask' ? (
    <aside className='consent'>
      Allow optional analytics and advertising cookies? <button onClick={() => choose('yes')}>Allow</button>
      <button onClick={() => choose('no')}>Decline</button>
    </aside>
  ) : (
    <>
      <button onClick={() => choose(consent === 'yes' ? 'no' : 'ask')}>
        {consent === 'yes' ? 'Disable analytics' : 'Cookie settings'}
      </button>
      {consent === 'yes' && (
        <>
          {ga && /^G-[A-Z0-9]+$/.test(ga) && (
            <>
              <Script src={'https://www.googletagmanager.com/gtag/js?id=' + ga} />
              <Script id='ga'>{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');`}</Script>
            </>
          )}
          {pixel && /^\d+$/.test(pixel) && (
            <>
              <Script id='fb'>{`window.fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments)};fbq.queue=[];fbq.version='2.0';fbq('init','${pixel}');fbq('track','PageView')`}</Script>
              <Script src='https://connect.facebook.net/en_US/fbevents.js' />
            </>
          )}
        </>
      )}
    </>
  )
}
