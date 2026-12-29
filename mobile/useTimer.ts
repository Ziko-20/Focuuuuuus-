import { useState, useEffect } from 'react'
import { AppState } from 'react-native'
import Storage from '@react-native-async-storage/async-storage'
import * as N from 'expo-notifications'
import { Model, Data, permit, report, schedule } from './runtime'
import { secondsLeft } from '../shared/workspace'
import { generateId } from '../src/utils/taskUtils'
type Timer = {
  end: number | null
  left: number
  duration: number
  startTime: number
  id: string
  taskId: string | null
}
export function useTimer(model: Model, account: string) {
  const key = 'timer-' + account
  const [timer, setTimer] = useState<Timer | null>()
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    Storage.getItem(key)
      .then((v) => {
        const t = v ? JSON.parse(v) : null
        setLeft(t ? secondsLeft(t) : 0)
        setTimer(t)
      })
      .catch(report)
  }, [key])
  useEffect(() => {
    if (!timer?.end) return
    let finished = false
    const tick = () => {
      const remaining = secondsLeft(timer)
      setLeft(remaining)
      if (remaining || finished) return
      finished = true
      const { id, startTime, taskId, duration } = timer
      model.change((d: Data) =>
        d.sessions.some((s) => s.id === id)
          ? d
          : {
              ...d,
              sessions: [
                ...d.sessions,
                { id, startTime, taskId, duration, completed: true },
              ],
            },
      )
      setBusy(true)
      model
        .flush()
        .then(() => Storage.removeItem(key))
        .then(() => setTimer(null))
        .catch(report)
        .finally(() => setBusy(false))
    }
    tick()
    const interval = setInterval(tick, 500)
    const listener = AppState.addEventListener('change', tick)
    return () => {
      clearInterval(interval)
      listener.remove()
    }
  }, [timer, key, model])
  async function update(
    action: 'start' | 'pause' | 'reset',
    duration: number,
    taskId: string | null,
  ) {
    if (timer === undefined || busy) return
    setBusy(true)
    try {
      const now = Date.now()
      const next =
        action === 'reset'
          ? null
          : action === 'pause' && timer
            ? { ...timer, end: null, left: secondsLeft(timer) }
            : {
                ...(timer ?? {
                  duration,
                  left: duration,
                  id: generateId(),
                  taskId,
                  startTime: now,
                }),
                end: now + 1000 * (timer?.left ?? duration),
              }
      if (next) await Storage.setItem(key, JSON.stringify(next))
      else await Storage.removeItem(key)
      setTimer(next)
      setLeft(next ? secondsLeft(next) : 0)
      await N.cancelScheduledNotificationAsync(key)
      if (next?.end) {
        await permit()
        await schedule(key, 'Focus session complete', next.end)
      }
    } catch (e) {
      report(e)
    } finally {
      setBusy(false)
    }
  }
  return { timer, left, busy: busy || timer === undefined, update }
}
