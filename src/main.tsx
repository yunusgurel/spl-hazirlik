import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator && self === top && !document.querySelector('meta[name="tek-dosya"]'))
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
