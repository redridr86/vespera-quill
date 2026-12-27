import { useAppStore } from '../store'
import { weatherClass } from '../lib/backgrounds'

export function WeatherOverlay() {
  const enabled = useAppStore((s) => s.appSettings.weatherEnabled)
  const intensity = useAppStore((s) => s.appSettings.weatherIntensity)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const chat = chats.find((item) => item.id === activeChatId)
  const kind = chat?.weather ?? chat?.sceneState?.weather
  const cls = weatherClass(kind, enabled)
  if (!cls) return null
  return <div className={`weather-overlay ${cls}`} style={{ opacity: Math.max(0.15, intensity / 100) }} data-testid="weather-overlay" />
}
