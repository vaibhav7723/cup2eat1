import '@fontsource-variable/fraunces/index.css'
import '@fontsource-variable/dm-sans/index.css'
import 'lenis/dist/lenis.css'
import './global.css'
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en-IN'>
      <body>{children}</body>
    </html>
  )
}
