import { useAppStore } from '../store'

export function ModelMenu() {
  const connectors = useAppStore((s) => s.connectors)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const starred = useAppStore((s) => s.appSettings.starredModels)
  const setChatModel = useAppStore((s) => s.setChatModel)
  const toggleStarredModel = useAppStore((s) => s.toggleStarredModel)
  const chat = chats.find((item) => item.id === activeChatId)
  const text = connectors.filter((item) => item.kind === 'text')
  const models = Array.from(new Set([
    ...starred,
    ...text.map((item) => item.model).filter(Boolean),
    'grok-4.7',
  ]))
  return (
    <label className="chip" data-testid="chat-model-menu">
      Model
      <select
        value={chat?.textModel || text[0]?.model || ''}
        onChange={(e) => setChatModel(chat?.textConnectorId || 'text-primary', e.target.value)}
      >
        {models.map((model) => <option key={model} value={model}>{starred.includes(model) ? `★ ${model}` : model}</option>)}
      </select>
      <button className="ghost" type="button" onClick={() => toggleStarredModel(chat?.textModel || text[0]?.model || '')}>★</button>
    </label>
  )
}
