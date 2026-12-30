import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

if (window.location.hostname === '127.0.0.1') {
  // YouTube refuses to embed most label-owned music on a bare IP address (error 150),
  // while the same tracks play on localhost. Same server, so just switch names.
  const url = new URL(window.location.href)
  url.hostname = 'localhost'
  window.location.replace(url)
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
