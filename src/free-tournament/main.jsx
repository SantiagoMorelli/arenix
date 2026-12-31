import React from 'react'
import ReactDOM from 'react-dom/client'
import '../index.css'
import FreeTournamentApp from './FreeTournamentApp.jsx'

// Entry of volleyball-tournament-maker.html. Doesn't load the app, so it
// doesn't set the sn_app cookie: "/" keeps showing new visitors the landing.
ReactDOM.createRoot(document.getElementById('tool')).render(
  <React.StrictMode>
    <FreeTournamentApp />
  </React.StrictMode>
)
