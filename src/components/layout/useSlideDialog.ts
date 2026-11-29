import { useCallback, useEffect, useState } from 'react'
import { useModalDialog } from './useModalDialog'
import './dialogMotion.css'

export function useSlideDialog(onClose: () => void) {
  const [closing, setClosing] = useState(false)
  const dialogProps = useModalDialog(requestClose)
  const dialog = dialogProps.ref

  const finishClose = useCallback(() => {
    dialog.current?.close()
    onClose()
  }, [dialog, onClose])

  useEffect(() => {
    if (!closing) return
    const timer = window.setTimeout(finishClose, 200)
    return () => window.clearTimeout(timer)
  }, [closing, finishClose])

  function requestClose() {
    if (closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finishClose()
    else setClosing(true)
  }

  return {
    requestClose,
    dialogProps: {
      ...dialogProps,
      'data-closing': closing || undefined,
    },
  }
}
