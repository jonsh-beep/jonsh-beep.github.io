import { jsxDEV as plain, Fragment } from 'react/jsx-dev-runtime'
import { withArt } from './swap'

export { Fragment }
export const jsxDEV = (type, props, ...rest) => plain(type, withArt(type, props), ...rest)
