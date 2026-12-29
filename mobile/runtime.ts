import 'react-native-url-polyfill/auto'
import { createClient, processLock } from '@supabase/supabase-js'
import * as Secure from 'expo-secure-store'
import * as N from 'expo-notifications'
import { Alert } from 'react-native'
import { schema, workspace } from '../shared/workspace'
export type Data = ReturnType<typeof schema.parse>
export type Model = ReturnType<typeof workspace>
const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const client =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: {
            getItem: Secure.getItemAsync,
            setItem: Secure.setItemAsync,
            removeItem: Secure.deleteItemAsync,
          },
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          lock: processLock,
        },
      })
    : null
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})
export function report(e: unknown) {
  Alert.alert('FocusFlow', e instanceof Error ? e.message : String(e))
}
export async function permit() {
  const permission = await N.requestPermissionsAsync()
  if (!permission.granted)
    throw Error('Enable notifications for FocusFlow in iOS Settings.')
}
export async function schedule(identifier: string, title: string, end: number) {
  if (end <= Date.now()) return
  await N.scheduleNotificationAsync({
    identifier,
    content: { title, sound: 'default' },
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(end) },
  })
}
export async function reminders(account: string, tasks: Data['tasks']) {
  const prefix = 'due-' + account + '-'
  const scheduled = await N.getAllScheduledNotificationsAsync()
  const wanted = new Map<string, number>()
  for (const t of tasks)
    if (!t.completed && t.deadline && t.deadline > Date.now())
      wanted.set(prefix + t.id + '-' + t.deadline, t.deadline)
  for (const n of scheduled)
    if (n.identifier.startsWith(prefix)) {
      if (!wanted.delete(n.identifier))
        await N.cancelScheduledNotificationAsync(n.identifier)
    }
  for (const [id, time] of wanted)
    await schedule(id, 'A FocusFlow task is due', time)
}
