import { jsx, jsxs } from 'react/jsx-runtime'
import { EMOJI, artFor } from './art'

const base = import.meta.env?.BASE_URL || './'
const picture = (emoji, key) => jsx('img', { src: `${base}assets/${artFor(emoji)}.webp`, alt: emoji, className: 'emo', draggable: false }, key)

// One child of an element. Text with emoji becomes a single span, so flex rows keep their spacing.
function swap(child, key) {
  if (Array.isArray(child)) return child.map((c, i) => swap(c, `e${i}`))
  if (typeof child !== 'string') return child
  const parts = child.split(EMOJI)
  if (parts.length < 2) return child
  return jsxs('span', { children: parts.map((part, i) => (i % 2 ? picture(part, i) : part)) }, key)
}

export const withArt = (type, props) => (props.children == null || type === 'option' ? props : { ...props, children: swap(props.children) })
