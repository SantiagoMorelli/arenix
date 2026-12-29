import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './lib/appEntry' // capture the entry pathname before any lazy route loads
import './lib/pwaTuneup' // reload after a deploy, keep offline data, status bar colour
import { AuthProvider } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import AppRouter from './AppRouter.jsx'

// Marks this browser as one that uses the app: from now on "/" opens the app
// instead of the landing page for new visitors (middleware.js reads it).
try {
  document.cookie = 'sn_app=1; Max-Age=31536000; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '')
} catch { /* cookies blocked: "/" shows the landing page, which links into the app */ }

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
