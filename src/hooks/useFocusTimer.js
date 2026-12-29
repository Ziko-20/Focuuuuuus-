import { useState, useEffect, useEffectEvent } from 'react'
import { generateId } from '../utils/taskUtils'
import { secondsLeft } from '../../shared/workspace'

export function useFocusTimer(account, duration, initialTask, onComplete) {
  const key = 'flow-timer:' + account
  const [timer, setTimer] = useState(() =>
    JSON.parse(localStorage.getItem(key) || 'null'),
  )
  const [selectedTaskId, setSelectedTaskId] = useState(
    timer?.taskId ?? initialTask,
  )
  const [now, setNow] = useState(Date.now)
  const remaining = timer ? secondsLeft(timer, now) : duration
  const save = (value) => {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
    setTimer(value)
  }
  const tick = useEffectEvent(() => {
    const time = Date.now()
    setNow(time)
    if (timer?.end && time >= timer.end) {
      const { id, taskId, startTime, duration } = timer
      const stored = JSON.parse(localStorage.getItem(key) || 'null')
      if (stored?.id === id && stored.end === timer.end) {
        onComplete({ id, taskId, startTime, duration, completed: true })
        save(null)
      } else setTimer(stored)
    }
  })
  useEffect(() => {
    if (!timer?.end) return
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [timer])
  function start() {
    const time = Date.now()
    setNow(time)
    save({
      ...timer,
      id: timer?.id ?? generateId(),
      taskId: selectedTaskId,
      startTime: timer?.startTime ?? time,
      duration: timer?.duration ?? duration,
      end: time + remaining * 1000,
    })
  }
  return {
    selectedTaskId,
    setSelectedTaskId,
    sessionStart: timer?.startTime,
    isRunning: !!timer?.end,
    start,
    pause: () => save({ ...timer, left: secondsLeft(timer), end: null }),
    reset: () => save(null),
    formattedTime: [Math.floor(remaining / 60), remaining % 60]
      .map((x) => String(x).padStart(2, '0'))
      .join(':'),
    progress: 100 * (1 - remaining / (timer?.duration ?? duration)),
  }
}
