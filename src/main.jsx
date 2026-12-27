import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Site } from './Site'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {import.meta.env.PROD || import.meta.env.VITE_SITE_MODE === 'public' ? <Site /> : <App />}
  </StrictMode>,
)
