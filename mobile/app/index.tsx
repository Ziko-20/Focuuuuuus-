import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  KeyboardAvoidingView,
} from 'react-native'
import Storage from '@react-native-async-storage/async-storage'
import { client, report, Model } from '../runtime'
import { workspace } from '../../shared/workspace'
import Home from '../Home'

export default function Entry() {
  const [id, setId] = useState<string | null | undefined>(
    client ? undefined : null,
  )
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    const sub = client?.auth.onAuthStateChange((_, session) =>
      setId(session?.user.id ?? null),
    )
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') client?.auth.startAutoRefresh()
      else client?.auth.stopAutoRefresh()
    })
    return () => {
      sub?.data.subscription.unsubscribe()
      listener.remove()
    }
  }, [])
  async function login(register: boolean) {
    if (!client)
      return Alert.alert('Add Supabase settings in mobile/.env first.')
    setBusy(true)
    try {
      const credentials = { email: email.trim(), password }
      const { data, error } = register
        ? await client.auth.signUp(credentials)
        : await client.auth.signInWithPassword(credentials)
      if (error) throw error
      setPassword('')
      if (!data.session) Alert.alert('Confirm your email, then sign in.')
    } catch (e) {
      report(e)
    } finally {
      setBusy(false)
    }
  }
  if (id === undefined) return <ActivityIndicator style={{ flex: 1 }} />
  if (id)
    return (
      <Account
        key={id}
        id={id}
        exit={async () => {
          if (id !== 'demo' && client) {
            const { error } = await client.auth.signOut({ scope: 'local' })
            if (error) return report(error)
          }
          setId(null)
        }}
      />
    )
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 28,
        gap: 16,
        backgroundColor: '#f5f3ff',
      }}
    >
      <Text style={{ color: '#6641dd', fontSize: 36, fontWeight: '800' }}>
        FocusFlow
      </Text>
      <Text style={{ fontSize: 18, color: '#39354b' }}>
        Plan your day. Find your focus.
      </Text>
      <TextInput
        style={input}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholderTextColor="#777"
        placeholder="Email"
      />
      <TextInput
        style={input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholderTextColor="#777"
        placeholder="Password"
      />
      {busy ? (
        <ActivityIndicator />
      ) : (
        ['Sign in', 'Create account', 'Local demo'].map((label, i) => (
          <Pressable
            key={label}
            onPress={() => (i === 2 ? setId('demo') : login(i === 1))}
            style={{ ...input, backgroundColor: i ? 'white' : '#704de1' }}
          >
            <Text
              style={{
                textAlign: 'center',
                fontWeight: '600',
                color: i ? '#593aca' : 'white',
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))
      )}
    </KeyboardAvoidingView>
  )
}
const input = {
  padding: 16,
  borderRadius: 15,
  backgroundColor: 'white',
  fontSize: 17,
  color: '#222',
}
function Account({ id, exit }: { id: string; exit: () => void }) {
  const [model, setModel] = useState<Model>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    Storage.getItem('flow-v2:' + id)
      .then((raw) => {
        if (active)
          setModel(workspace(id === 'demo' ? null : client, id, Storage, raw))
      })
      .catch(() => setFailed(true))
    return () => {
      active = false
    }
  }, [id])
  useEffect(() => {
    if (!model) return
    const stop = model.start()
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') model.sync()
    })
    return () => {
      stop()
      listener.remove()
    }
  }, [model])
  if (failed)
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 30 }}>
        <Text>Cannot read device cache. Restart to retry.</Text>
        <Text onPress={exit}>Sign out</Text>
      </View>
    )
  if (!model) return <ActivityIndicator style={{ flex: 1 }} />
  return <Home model={model} account={id} exit={exit} />
}
