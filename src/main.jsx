import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Site } from './Site'

import './workspace.css'
document.documentElement.dataset.theme = localStorage.getItem('nivra-theme') === 'light' ? 'light' : 'dark'
createRoot(document.getElementById('root')).render(
  <StrictMode>
    {import.meta.env.PROD || import.meta.env.VITE_SITE_MODE === 'public' ? <Site /> : <App />}
  </StrictMode>,
)
