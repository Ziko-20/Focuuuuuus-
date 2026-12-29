import {
  createContext,
  useContext,
  useState,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { createClient } from '@supabase/supabase-js'
import { workspace } from '../../shared/workspace'
import { Store } from './store'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const client = url && key ? createClient(url, key) : null
const demoUser = { id: 'demo', name: 'Demo' }
const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

function Account({ user, children }) {
  const [store] = useState(() =>
    workspace(
      user?.email ? client : null,
      user?.id,
      localStorage,
      user ? localStorage.getItem('flow-v2:' + user.id) : null,
    ),
  )
  useEffect(() => store.start(), [store])
  const status = useSyncExternalStore(store.subscribe, store.status)
  return (
    <Store.Provider value={store}>
      {children}
      {user && (
        <div
          role="status"
          className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-1 right-2 bg-card rounded px-2 text-xs text-muted-foreground"
        >
          {status}
        </div>
      )}
    </Store.Provider>
  )
}
export function AuthProvider({ children }) {
  const [user, setUser] = useState(
    client ? undefined : sessionStorage.getItem('flow-demo') ? demoUser : null,
  )
  useEffect(() => {
    if (!client) return
    const sub = client.auth.onAuthStateChange((_, session) => {
      const u = session?.user
      setUser(
        u
          ? {
              id: u.id,
              email: u.email,
              name:
                typeof u.user_metadata?.name === 'string'
                  ? u.user_metadata.name
                  : u.email,
            }
          : sessionStorage.getItem('flow-demo')
            ? demoUser
            : null,
      )
    })
    return () => sub.data.subscription.unsubscribe()
  }, [])
  async function auth(email, password, name) {
    if (!client)
      return { error: 'Configure Supabase in .env or use the local demo.' }
    try {
      const credentials = { email: email.trim(), password }
      const { data, error } = name
        ? await client.auth.signUp({
            ...credentials,
            options: { data: { name } },
          })
        : await client.auth.signInWithPassword(credentials)
      if (error) return { error: error.message }
      sessionStorage.removeItem('flow-demo')
      if (!data.session)
        return {
          error: 'Check your email to confirm your account, then sign in.',
        }
      return { success: true }
    } catch {
      return { error: 'Unable to connect. Try again.' }
    }
  }
  const logout = async () => {
    sessionStorage.removeItem('flow-demo')
    if (user.email) {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) return alert(error.message)
    }
    setUser(null)
  }
  if (user === undefined) return <p>Loading FocusFlow...</p>
  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        login: auth,
        register: (name, email, password) => auth(email, password, name),
        logout,
        demo: () => {
          sessionStorage.setItem('flow-demo', '1')
          setUser(demoUser)
        },
      }}
    >
      <Account key={user?.id || 'guest'} user={user}>
        {children}
      </Account>
    </AuthContext.Provider>
  )
}
