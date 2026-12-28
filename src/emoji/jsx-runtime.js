import { jsx as plain, jsxs as plainMany, Fragment } from 'react/jsx-runtime'
import { withArt } from './swap'

export { Fragment }
export const jsx = (type, props, key) => plain(type, withArt(type, props), key)
export const jsxs = (type, props, key) => plainMany(type, withArt(type, props), key)
