import { Component } from 'react'
import { useT } from './i18n'
import RunningCat from './components/RunningCat'
import { recordCrash, dropSavedGame } from './recovery'

const PAUSE = 3000 // long enough to read what happened

function Notice({ stopped, message }) {
  const { t } = useT()
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
      <RunningCat />
      <h1 className="text-3xl">{stopped ? t('这个画面一直出错', 'This screen keeps failing') : t('出了点问题，马上自动恢复…', 'Something went wrong. Recovering…')}</h1>
      {stopped && <button className="btn bg-amber-400 text-black" onClick={() => location.reload()}>{t('重新加载', 'Reload')}</button>}
      <p className="text-xs opacity-50 max-w-lg break-words">{message}</p>
    </div>
  )
}

export default class Recover extends Component {
  state = { error: null, stopped: false }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch() {
    const step = recordCrash()
    if (step === 'stop') return this.setState({ stopped: true })
    this.timer = setTimeout(() => {
      if (step === 'lobby' && this.props.mainTV) dropSavedGame() // done at the last moment, so nothing saves over it
      location.reload()
    }, PAUSE)
  }
  componentWillUnmount() { clearTimeout(this.timer) }
  render() {
    const { error, stopped } = this.state
    return error ? <Notice stopped={stopped} message={String(error?.message || error).slice(0, 200)} /> : this.props.children
  }
}
