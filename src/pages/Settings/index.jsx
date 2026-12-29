import { useStore } from '../../context/store'
import { empty, importBackup } from '../../../shared/workspace'
import { useState } from 'react'
import { Moon, Sun, RotateCcw, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSettings } from '@/context/SettingsContext'
import { cn } from '@/utils/cn'

export default function Settings() {
  const { state } = useSettings()
  return (
    <SettingsForm
      key={[state.focusDuration, state.shortBreak, state.longBreak].join()}
    />
  )
}
function SettingsForm() {
  const store = useStore()
  const { state, updateSettings, resetSettings } = useSettings()
  const [focusDuration, setFocusDuration] = useState(state.focusDuration)
  const [shortBreak, setShortBreak] = useState(state.shortBreak || 5)
  const [longBreak, setLongBreak] = useState(state.longBreak || 15)

  const handleSave = (e) => {
    e.preventDefault()
    updateSettings({
      focusDuration: Number(focusDuration),
      shortBreak: Number(shortBreak),
      longBreak: Number(longBreak),
    })
  }

  const handleImport = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result)
        store.change((current) => importBackup(current, data))
        alert('Imported. Existing IDs were kept.')
      } catch {
        alert('Invalid backup file format.')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Customize your experience
        </p>
      </div>

      {/* Theme */}
      <div className="bg-card rounded-xl border border-border shadow-soft p-4">
        <h3 className="text-sm font-semibold mb-3">Appearance</h3>
        <div className="flex items-center gap-4">
          <p className="text-sm text-muted-foreground flex-1">Color scheme</p>
          <div className="flex rounded-md border border-border overflow-hidden">
            <button
              onClick={() => updateSettings({ theme: 'light' })}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors duration-200',
                state.theme === 'light'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent',
              )}
              id="theme-light-btn"
            >
              <Sun className="w-4 h-4" strokeWidth={1.75} />
              Light
            </button>
            <button
              onClick={() => updateSettings({ theme: 'dark' })}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors duration-200',
                state.theme === 'dark'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent',
              )}
              id="theme-dark-btn"
            >
              <Moon className="w-4 h-4" strokeWidth={1.75} />
              Dark
            </button>
          </div>
        </div>
      </div>

      {/* Focus durations */}
      <div className="bg-card rounded-xl border border-border shadow-soft p-4">
        <h3 className="text-sm font-semibold mb-3">Focus Timer</h3>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="focus-duration">Focus (min)</Label>
              <Input
                id="focus-duration"
                type="number"
                min={1}
                max={120}
                value={focusDuration}
                onChange={(e) => setFocusDuration(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="short-break">Short break (min)</Label>
              <Input
                id="short-break"
                type="number"
                min={1}
                max={30}
                value={shortBreak}
                onChange={(e) => setShortBreak(e.target.value)}
              />
            </div>

            <label>
              Long break (min)
              <Input
                type="number"
                min={1}
                max={120}
                value={longBreak}
                onChange={(e) => setLongBreak(e.target.value)}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" id="settings-save-btn">
              <Save className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
              Save
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetSettings()
                setFocusDuration(25)
                setShortBreak(5)
                setLongBreak(15)
              }}
              id="settings-reset-btn"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
              Reset
            </Button>
          </div>
        </form>
      </div>

      {/* Data */}
      <div className="bg-card rounded-xl border border-border shadow-soft p-4 space-y-3">
        <h3 className="text-sm font-semibold">Data</h3>
        <p className="text-sm text-muted-foreground">
          Backups include settings. Import keeps existing records with matching
          IDs and applies imported settings.
        </p>
        <Button
          variant="outline"
          onClick={() => {
            if (
              !confirm(
                'Old browser data may include entries from other people. Import into this workspace?',
              )
            )
              return
            try {
              const backup = Object.fromEntries(
                Object.keys(empty).map((k) => [
                  k,
                  JSON.parse(
                    localStorage.getItem('productivity_' + k) || 'null',
                  ),
                ]),
              )
              if (!Object.values(backup).some(Boolean)) throw Error()
              store.change((current) => importBackup(current, backup))
              alert('Imported browser data.')
            } catch {
              alert('Missing or invalid browser data.')
            }
          }}
        >
          Import legacy browser data
        </Button>
        <input
          type="file"
          accept=".json"
          id="import-data-input"
          className="hidden"
          onChange={handleImport}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => document.getElementById('import-data-input').click()}
            id="import-data-btn"
          >
            Import Data
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const data = store.read()
              const blob = new Blob([JSON.stringify(data, null, 2)], {
                type: 'application/json',
              })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'mindflow-backup.json'
              a.click()
              URL.revokeObjectURL(url)
            }}
            id="export-data-btn"
          >
            Export Data
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              if (
                confirm(
                  'This will delete ALL your data permanently. Are you sure?',
                )
              ) {
                store.change(() => empty)
              }
            }}
            id="clear-data-btn"
          >
            Clear All Data
          </Button>
        </div>
      </div>
    </div>
  )
}
