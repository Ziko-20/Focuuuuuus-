import { createContext, useContext, useSyncExternalStore } from 'react'
export const Store = createContext(null)
export const useStore = () => useContext(Store)
export function useSlice(key, reducer) {
  const store = useStore()
  const value = useSyncExternalStore(store.subscribe, () => store.read()[key])
  const wrap = (x) => (key === 'settings' ? x : { [key]: x })
  return [
    wrap(value),
    (action) => {
      try {
        store.change((current) => {
          const next = reducer(wrap(current[key]), action)
          return { ...current, [key]: key === 'settings' ? next : next[key] }
        })
      } catch {
        alert('Could not save. Check text, dates and numeric ranges.')
      }
    },
  ]
}
