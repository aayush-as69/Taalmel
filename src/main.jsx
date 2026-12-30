import Labs, { active } from './Labs.jsx'
import { createRoot } from 'react-dom/client'
import App from './app/App.jsx'
import './styles/base.css'
import './styles/lesson.css'
import './styles/mobile.css'
import './styles/landing.css'

createRoot(document.getElementById('root')).render(active ? <Labs /> : <App />)
