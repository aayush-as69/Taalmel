import { hindiEnabled } from './locale'
import Labs, { active } from './Labs.jsx'
import { createRoot } from 'react-dom/client'
import App from './app/App.jsx'
import './styles/base.css'
import './styles/lesson.css'
import './styles/mobile.css'
import './styles/landing.css'

const root = createRoot(document.getElementById('root'))
function render() {
  document.documentElement.lang = hindiEnabled() ? 'hi' : 'en'
  root.render(active ? <Labs /> : <App />)
}
window.addEventListener('taalmel-language', render)
render()
