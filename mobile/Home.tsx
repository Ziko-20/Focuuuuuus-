import { useState, useSyncExternalStore, useEffect, ReactNode } from 'react'
import {
  Text,
  View,
  Pressable,
  ScrollView,
  TextInput,
  Alert,
  Share,
  KeyboardAvoidingView,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import DatePicker from '@react-native-community/datetimepicker'
import Storage from '@react-native-async-storage/async-storage'
import { Model, Data, report, reminders, permit } from './runtime'
import { useTimer } from './useTimer'
import { generateId, getBestTask, classifyTask } from '../src/utils/taskUtils'
import {
  localDay,
  getTodayString,
  getHabitStreak,
  getCompletionRate,
  DAY_LABELS,
  getTodayHabits,
} from '../src/utils/habitUtils'
import { defaults, empty, importBackup } from '../shared/workspace'
type Task = Data['tasks'][number]
type Habit = Data['habits'][number]
type Note = Data['notes'][number]
const levels = ['low', 'medium', 'high'] as const
const violet = '#704de1'
function put<T extends { id: string }>(items: T[], item: T) {
  return [item, ...items.filter((x) => x.id !== item.id)]
}
function confirmDelete(fn: () => void) {
  Alert.alert(
    'Delete permanently?',
    'This change will sync to your other devices.',
    [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: fn }],
  )
}
export default function Home({
  account,
  model,
  exit,
}: {
  account: string
  model: Model
  exit: () => void
}) {
  const data: Data = useSyncExternalStore(model.subscribe, model.read)
  const status = useSyncExternalStore(model.subscribe, model.status)
  const { tasks, habits, sessions, notes, settings } = data
  const [page, go] = useState('Today'),
    [search, query] = useState(''),
    [filter, filterBy] = useState('Open')
  const [energy, choose] = useState<Task['energyRequired']>('medium')
  const [task, edit] = useState<Task>(),
    [habit, plan] = useState<Habit>(),
    [note, write] = useState<Note>()
  const [selected, select] = useState<string | null>(null)
  const [date, pick] = useState(new Date()),
    [backup, paste] = useState('')
  const [alerts, enable] = useState(false)
  const reminderKey = 'alerts-' + account
  useEffect(() => {
    Storage.getItem(reminderKey)
      .then((x) => enable(x === 'on'))
      .catch(report)
  }, [reminderKey])
  useEffect(() => {
    if (alerts) reminders(account, tasks).catch(report)
  }, [alerts, account, tasks])
  const { timer, left, busy, update } = useTimer(model, account)
  const dark = settings.theme === 'dark',
    ink = dark ? '#f7f6ff' : '#211e30',
    muted = dark ? '#c6bfdc' : '#625d74',
    card = dark ? '#262431' : 'white',
    bg = dark ? '#15141b' : '#f6f5fb'
  const title = { color: ink, fontWeight: '700' as const, fontSize: 18 }
  const body = { color: muted, fontSize: 15, lineHeight: 22 }
  const panel = {
    backgroundColor: card,
    padding: 17,
    gap: 12,
    borderRadius: 20,
  }
  const row = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: 7,
  }
  const button = (text: string, fn: () => void, active = false) => (
    <Pressable
      accessibilityRole="button"
      key={text}
      onPress={fn}
      style={({ pressed }) => ({
        opacity: pressed ? 0.65 : 1,
        paddingHorizontal: 13,
        minHeight: 44,
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: active ? violet : dark ? '#373347' : '#efedfa',
      })}
    >
      <Text
        style={{
          fontWeight: '600',
          color: active
            ? 'white'
            : text === 'Delete'
              ? '#dd485c'
              : dark
                ? '#d4caff'
                : '#5938b9',
        }}
      >
        {text}
      </Text>
    </Pressable>
  )
  const field = (
    placeholder: string,
    value: string,
    onChangeText: (v: string) => void,
    multiline = false,
    numeric = false,
  ) => (
    <TextInput
      {...{ placeholder, value, onChangeText, multiline }}
      keyboardType={numeric ? 'number-pad' : 'default'}
      placeholderTextColor={muted}
      style={{
        fontSize: 16,
        color: ink,
        backgroundColor: bg,
        borderRadius: 13,
        padding: 13,
        minHeight: multiline ? 110 : 46,
      }}
    />
  )
  const section = (name: string, children: ReactNode) => (
    <View key={name} style={panel}>
      <Text style={title}>{name}</Text>
      {children}
    </View>
  )
  const save = (patch: Partial<Data>, done?: () => void) => {
    try {
      model.change((d: Data) => ({ ...d, ...patch }))
      done?.()
    } catch {
      Alert.alert(
        'Check your entries',
        'Enter a name or text and valid whole numbers.',
      )
    }
  }
  const pending = tasks.filter((t) => !t.completed)
  const best = getBestTask(tasks, energy) as Task | null
  const today = getTodayString()
  const taskList = (list: Task[]) =>
    list.length ? (
      list.map((t) => (
        <View key={t.id} style={panel}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: t.completed }}
            onPress={() =>
              save({ tasks: put(tasks, { ...t, completed: !t.completed }) })
            }
          >
            <Text
              style={{
                ...title,
                textDecorationLine: t.completed ? 'line-through' : 'none',
              }}
            >
              {t.completed ? '✓' : '○'} {t.title}
            </Text>
            <Text style={body}>
              P{t.priority} · {t.estimatedTime} min ·{' '}
              {t.deadline
                ? new Date(t.deadline).toLocaleString()
                : 'No deadline'}
            </Text>
          </Pressable>
          {!!t.description && <Text style={body}>{t.description}</Text>}
          <View style={row}>
            {!timer &&
              !t.completed &&
              button(
                'Focus',
                () => {
                  select(t.id)
                  go('Focus')
                },
                true,
              )}
            {button('Edit', () => {
              edit(t)
              go('Tasks')
            })}
            {button('Delete', () =>
              confirmDelete(() =>
                save({ tasks: tasks.filter((x) => x.id !== t.id) }),
              ),
            )}
          </View>
        </View>
      ))
    ) : (
      <Text style={body}>No tasks here.</Text>
    )
  const habitList = (list: Habit[]) =>
    list.length ? (
      list.map((h) => {
        const done = h.completedDates.includes(today)
        return (
          <View key={h.id} style={panel}>
            <Text style={title}>{h.name}</Text>
            <Text style={body}>
              {getHabitStreak(h)} day streak · {getCompletionRate(h)}% this week
            </Text>
            <View style={{ ...row, gap: 3 }}>
              {Array.from({ length: 28 }, (_, i) => {
                const d = new Date()
                d.setDate(d.getDate() + i - 27)
                return (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 18,
                      borderRadius: 3,
                      backgroundColor: h.completedDates.includes(localDay(d))
                        ? violet
                        : bg,
                    }}
                  />
                )
              })}
            </View>
            <View style={row}>
              {button(
                done ? '✓ Done' : 'Check in',
                () =>
                  save({
                    habits: put(habits, {
                      ...h,
                      completedDates: done
                        ? h.completedDates.filter((x) => x !== today)
                        : [...h.completedDates, today],
                    }),
                  }),
                done,
              )}
              {button('Edit', () => {
                plan(h)
                go('Habits')
              })}
              {button('Delete', () =>
                confirmDelete(() =>
                  save({ habits: habits.filter((x) => x.id !== h.id) }),
                ),
              )}
            </View>
          </View>
        )
      })
    ) : (
      <Text style={body}>No habits scheduled.</Text>
    )
  const minutes = Math.round(sessions.reduce((n, s) => n + s.duration, 0) / 60)
  const seconds = timer ? left : settings.focusDuration * 60
  const focusId = timer ? timer.taskId : selected
  const tab = (name: string) => button(name, () => go(name), page === name)
  const screens: Record<string, () => ReactNode> = {
    Today: () => (
      <>
        <View style={{ ...panel, backgroundColor: violet }}>
          <Text style={{ color: 'white', fontSize: 16 }}>
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
          <Text style={{ color: 'white', fontSize: 27, fontWeight: '700' }}>
            {pending.length} open tasks
          </Text>
          <Text style={{ color: 'white' }}>
            {minutes} focus minutes overall
          </Text>
        </View>
        {section(
          'How is your energy?',
          <View style={row}>
            {levels.map((x) => button(x, () => choose(x), energy === x))}
          </View>,
        )}
        <Text style={title}>Suggested next</Text>
        {best ? (
          taskList([best])
        ) : (
          <Text style={body}>
            All clear. Add a task to get a recommendation.
          </Text>
        )}
        <Text style={title}>Today’s habits</Text>
        {habitList(getTodayHabits(habits) as Habit[])}
      </>
    ),
    Tasks: () =>
      task ? (
        section(
          'Task details',
          <>
            {field('Title', task.title, (title) => edit({ ...task, title }))}
            {field(
              'Description',
              task.description,
              (description) => edit({ ...task, description }),
              true,
            )}
            {(['priority', 'difficulty'] as const).map((k) => (
              <View key={k}>
                <Text style={body}>{k}</Text>
                <View style={row}>
                  {[1, 2, 3, 4, 5].map((v) =>
                    button(
                      String(v),
                      () => edit({ ...task, [k]: v }),
                      task[k] === v,
                    ),
                  )}
                </View>
              </View>
            ))}
            <Text style={body}>Energy needed</Text>
            <View style={row}>
              {levels.map((x) =>
                button(
                  x,
                  () => edit({ ...task, energyRequired: x }),
                  task.energyRequired === x,
                ),
              )}
            </View>
            <Text style={body}>Estimated minutes</Text>
            {field(
              'Minutes',
              String(task.estimatedTime || ''),
              (v) => edit({ ...task, estimatedTime: Number(v) }),
              false,
              true,
            )}
            {button(
              'Deep focus',
              () => edit({ ...task, focusRequired: !task.focusRequired }),
              task.focusRequired,
            )}
            {button(task.deadline ? 'Remove deadline' : 'Add deadline', () =>
              edit({
                ...task,
                deadline: task.deadline ? null : Date.now() + 3600000,
              }),
            )}
            {!!task.deadline && (
              <DatePicker
                mode="datetime"
                themeVariant={settings.theme}
                value={new Date(task.deadline)}
                onValueChange={(_, v) =>
                  edit({ ...task, deadline: v.getTime() })
                }
              />
            )}
            <View style={row}>
              {button(
                'Save task',
                () =>
                  save(
                    {
                      tasks: put(tasks, {
                        ...task,
                        completed:
                          tasks.find((t) => t.id === task.id)?.completed ??
                          false,
                      }),
                    },
                    () => edit(undefined),
                  ),
                true,
              )}
              {button('Cancel', () => edit(undefined))}
            </View>
          </>,
        )
      ) : (
        <>
          {button(
            '+ New task',
            () =>
              edit({
                id: generateId(),
                title: '',
                description: '',
                priority: 3,
                difficulty: 3,
                estimatedTime: 30,
                deadline: null,
                focusRequired: false,
                energyRequired: 'medium',
                createdAt: Date.now(),
                completed: false,
              }),
            true,
          )}
          {section(
            'Find tasks',
            <>
              {field('Search', search, query)}
              <View style={row}>
                {['Open', 'Done', 'All'].map((f) =>
                  button(f, () => filterBy(f), filter === f),
                )}
              </View>
            </>,
          )}
          {taskList(
            tasks.filter(
              (t) =>
                (filter === 'All' || t.completed === (filter === 'Done')) &&
                (t.title + ' ' + t.description)
                  .toLowerCase()
                  .includes(search.toLowerCase()),
            ),
          )}
        </>
      ),
    Habits: () =>
      habit ? (
        section(
          'Schedule',
          <>
            {field('Habit name', habit.name, (name) =>
              plan({ ...habit, name }),
            )}
            <View style={row}>
              {DAY_LABELS.map((label, i) =>
                button(
                  label,
                  () =>
                    plan({
                      ...habit,
                      days: habit.days.includes(i)
                        ? habit.days.filter((d) => d !== i)
                        : [...habit.days, i],
                    }),
                  habit.days.includes(i),
                ),
              )}
            </View>
            {button(
              'Save habit',
              () =>
                habit.days.length
                  ? save(
                      {
                        habits: put(habits, {
                          ...habit,
                          completedDates:
                            habits.find((h) => h.id === habit.id)
                              ?.completedDates ?? [],
                          frequency:
                            habit.days.length === 7 ? 'daily' : 'custom',
                        }),
                      },
                      () => plan(undefined),
                    )
                  : Alert.alert('Choose at least one day'),
              true,
            )}
            {button('Cancel', () => plan(undefined))}
          </>,
        )
      ) : (
        <>
          {button(
            '+ New habit',
            () =>
              plan({
                id: generateId(),
                name: '',
                createdAt: Date.now(),
                days: [0, 1, 2, 3, 4, 5, 6],
                frequency: 'daily',
                completedDates: [],
              }),
            true,
          )}
          {habitList(habits)}
        </>
      ),
    Notes: () =>
      note ? (
        section(
          'Note',
          <>
            {field(
              'Write a thought',
              note.content,
              (content) => write({ ...note, content }),
              true,
            )}
            {button(
              'Save note',
              () => save({ notes: put(notes, note) }, () => write(undefined)),
              true,
            )}
            {button('Cancel', () => write(undefined))}
          </>,
        )
      ) : (
        <>
          {button(
            '+ New note',
            () =>
              write({ id: generateId(), createdAt: Date.now(), content: '' }),
            true,
          )}
          {!notes.length && (
            <Text style={body}>Capture your first thought above.</Text>
          )}
          {notes.map((n) => (
            <View key={n.id} style={panel}>
              <Text style={{ ...body, color: ink }}>{n.content}</Text>
              <View style={row}>
                {button('Edit', () => write(n))}
                {button('Delete', () =>
                  confirmDelete(() =>
                    save({ notes: notes.filter((x) => x.id !== n.id) }),
                  ),
                )}
              </View>
            </View>
          ))}
        </>
      ),
    Focus: () => (
      <>
        {section(
          tasks.find((t) => t.id === focusId)?.title || 'Free focus',
          <>
            <Text
              style={{
                fontSize: 68,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
                color: dark ? '#bbacff' : violet,
                textAlign: 'center',
                marginVertical: 32,
              }}
            >
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </Text>
            {!busy && (
              <View style={row}>
                {button(
                  timer?.end ? 'Pause' : timer ? 'Resume' : 'Start',
                  () =>
                    update(timer?.end ? 'pause' : 'start', seconds, focusId),
                  true,
                )}
                {button('Reset', () => update('reset', 0, null))}
              </View>
            )}
          </>,
        )}
        {!timer &&
          section(
            'Link a task',
            <>
              {button('No task', () => select(null), !selected)}
              {pending.map((t) => (
                <View key={t.id}>
                  {button(t.title, () => select(t.id), selected === t.id)}
                </View>
              ))}
            </>,
          )}
        {section(
          'Recent sessions',
          sessions.length ? (
            [...sessions]
              .reverse()
              .slice(0, 8)
              .map((s) => (
                <Text key={s.id} style={body}>
                  {new Date(s.startTime).toLocaleDateString()} ·{' '}
                  {Math.round(s.duration / 60)} min ·{' '}
                  {tasks.find((t) => t.id === s.taskId)?.title || 'Free focus'}
                </Text>
              ))
          ) : (
            <Text style={body}>No sessions yet.</Text>
          ),
        )}
      </>
    ),
    Calendar: () => (
      <>
        {section(
          'Deadlines',
          <DatePicker
            themeVariant={settings.theme}
            mode="date"
            display="inline"
            value={date}
            onValueChange={(_, d) => pick(d)}
          />,
        )}
        {taskList(
          tasks.filter(
            (t) =>
              t.deadline && localDay(new Date(t.deadline)) === localDay(date),
          ),
        )}
      </>
    ),
    Matrix: () =>
      ['Do now', 'Schedule', 'Delegate', 'Eliminate'].map((label, i) => (
        <View key={label} style={{ gap: 10 }}>
          <Text style={title}>{label}</Text>
          {taskList(
            pending.filter((t) => {
              const c = classifyTask(t)
              return (c.important ? 0 : 2) + (c.urgent ? 0 : 1) === i
            }),
          )}
        </View>
      )),
    Analytics: () => (
      <>
        {section(
          'All time',
          <Text style={body}>
            {tasks.length - pending.length} of {tasks.length} tasks complete ·{' '}
            {sessions.length} sessions · {minutes} minutes
          </Text>,
        )}
        {section(
          'Focus minutes · last 7 days',
          Array.from({ length: 7 }, (_, i) => {
            const d = new Date()
            d.setDate(d.getDate() + i - 6)
            const m = Math.round(
              sessions
                .filter((s) => localDay(new Date(s.startTime)) === localDay(d))
                .reduce((a, s) => a + s.duration, 0) / 60,
            )
            return (
              <View key={i}>
                <Text style={body}>
                  {DAY_LABELS[d.getDay()]} · {m} min
                </Text>
                <View
                  style={{
                    width: `${Math.min(100, m / 1.2)}%`,
                    backgroundColor: violet,
                    height: 9,
                    borderRadius: 6,
                  }}
                />
              </View>
            )
          }),
        )}
        {section(
          'Weekly consistency',
          habits.map((h) => (
            <Text key={h.id} style={body}>
              {h.name} · {getCompletionRate(h)}%
            </Text>
          )),
        )}
      </>
    ),
    Settings: () => (
      <>
        {section(
          'Preferences',
          <>
            {button(dark ? 'Use light theme' : 'Use dark theme', () =>
              save({
                settings: { ...settings, theme: dark ? 'light' : 'dark' },
              }),
            )}
            {(['focusDuration', 'shortBreak', 'longBreak'] as const).map(
              (k, i) => (
                <View key={k} style={row}>
                  <Text style={{ ...body, flex: 1 }}>
                    {['Focus', 'Short break', 'Long break'][i]} · {settings[k]}{' '}
                    min
                  </Text>
                  {button('−', () =>
                    save({ settings: { ...settings, [k]: settings[k] - 1 } }),
                  )}
                  {button('+', () =>
                    save({ settings: { ...settings, [k]: settings[k] + 1 } }),
                  )}
                </View>
              ),
            )}
            {button('Restore defaults', () => save({ settings: defaults }))}
            {button(
              alerts ? 'Disable deadline alerts' : 'Enable deadline alerts',
              async () => {
                try {
                  if (!alerts) await permit()
                  else await reminders(account, [])
                  await Storage.setItem(reminderKey, alerts ? 'off' : 'on')
                  enable(!alerts)
                } catch (e) {
                  report(e)
                }
              },
              alerts,
            )}
          </>,
        )}
        {section(
          'Data',
          <>
            {button('Sync now', model.sync)}
            {button('Share backup', () =>
              Share.share({ message: JSON.stringify(data) }).catch(report),
            )}
            {field('Paste a JSON backup', backup, paste, true)}
            {button('Merge backup', () => {
              try {
                save(importBackup(data, JSON.parse(backup)), () => paste(''))
              } catch {
                Alert.alert('Invalid backup')
              }
            })}
            {button('Clear workspace', () => confirmDelete(() => save(empty)))}
            {button('Sign out', async () => {
              try {
                await reminders(account, [])
                exit()
              } catch (e) {
                report(e)
              }
            })}
          </>,
        )}
      </>
    ),
    More: () => (
      <>{['Calendar', 'Matrix', 'Notes', 'Analytics', 'Settings'].map(tab)}</>
    ),
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View
        style={{
          ...row,
          paddingHorizontal: 19,
          paddingVertical: 10,
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ ...title, color: dark ? '#bbaaff' : violet }}>
          FocusFlow
        </Text>
        <Text onPress={model.sync} style={body}>
          {status}
        </Text>
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          key={page + Boolean(task || habit || note)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 60 }}
        >
          <Text style={{ ...title, fontSize: 32 }}>{page}</Text>
          {screens[page]()}
        </ScrollView>
      </KeyboardAvoidingView>
      <View
        style={{
          ...row,
          flexWrap: 'nowrap',
          padding: 6,
          gap: 0,
          backgroundColor: card,
        }}
      >
        {['Today', 'Tasks', 'Focus', 'Habits', 'More'].map((p, i) => (
          <Pressable
            key={p}
            onPress={() => go(p)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 5 }}
          >
            <Text style={{ fontSize: 22, color: page === p ? violet : muted }}>
              {['◈', '✓', '◷', '↻', '•••'][i]}
            </Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: page === p ? violet : muted,
              }}
            >
              {p}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  )
}
