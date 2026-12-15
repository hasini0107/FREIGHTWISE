import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import axios from 'axios'

// Optional shared API key (backend FREIGHTWISE_API_KEY). A key in a browser bundle is a shared secret, not user auth.
if (import.meta.env.VITE_API_KEY) {
  axios.defaults.headers.common['X-API-Key'] = import.meta.env.VITE_API_KEY
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
