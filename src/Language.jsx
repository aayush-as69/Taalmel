import { changeLanguage, hindiEnabled } from './locale'
export default function Language() {
  return (
    <button className="language" onClick={changeLanguage}>
      {hindiEnabled() ? 'English' : 'हिन्दी'}
    </button>
  )
}
