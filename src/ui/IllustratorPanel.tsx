import { useState } from 'react'
import { useAppStore } from '../store'
import type { ChatIllustratorOverrides, IllustratorPromptOption, IllustratorSettings } from '../types'
import { duplicatePromptOption } from '../lib/illustrator/templates'
import { resolveIllustratorSettings } from '../lib/illustrator/defaults'
import { ensureImageSettings } from '../lib/imageSettings'
import { illustratorBaseSize } from '../lib/illustrator/size'
import { XaiSizeNote } from './XaiSizeNote'

export function IllustratorGlobalSettings() {
  const illustrator = useAppStore((s) => s.illustrator)
  const setIllustrator = useAppStore((s) => s.setIllustrator)
  const connectors = useAppStore((s) => s.connectors)
  const textConnectors = connectors.filter((item) => item.kind === 'text')
  const imageConnectors = connectors.filter((item) => item.kind === 'image')
  const imageConnector = (illustrator.imageConnectorId ? connectors.find((item) => item.id === illustrator.imageConnectorId) : undefined)
    ?? connectors.find((item) => item.id === 'image-primary')
    ?? imageConnectors[0]
  const imageProvider = imageConnector?.provider
  const connectionImage = imageConnector ? ensureImageSettings(imageConnector) : null
  const connectionSizeLabel = connectionImage ? `${connectionImage.width}×${connectionImage.height}` : ''
  const baseSize = illustratorBaseSize(illustrator, connectionImage)
  const [editingId, setEditingId] = useState(illustrator.defaultTemplateId)

  function patch(next: Partial<IllustratorSettings>) {
    setIllustrator({ ...illustrator, ...next })
  }

  const editing = illustrator.promptTemplates.find((item) => item.id === editingId) ?? illustrator.promptTemplates[0]

  function updateTemplate(id: string, next: Partial<IllustratorPromptOption>) {
    patch({
      promptTemplates: illustrator.promptTemplates.map((item) => item.id === id ? { ...item, ...next } : item),
    })
  }

  return (
    <div data-testid="illustrator-global-settings">
      <div className="section-label">Illustrator</div>
      <p className="small muted">Built-in scene illustration. A text model writes the image prompt, then the image connection draws the picture.</p>
      <label className="small"><input type="checkbox" checked={illustrator.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Enable automatic Illustrator</label>
      <label className="field">Image run interval (messages)
        <input type="number" min={0} value={illustrator.runInterval} onChange={(e) => patch({ runInterval: Number(e.target.value) })} />
      </label>
      <p className="small muted">0 means manual only. If the writer skips a beat, the timer does not reset. Default: 5.</p>
      <label className="field">Prompt writer connection
        <select value={illustrator.writerConnectorId} onChange={(e) => patch({ writerConnectorId: e.target.value })}>
          <option value="">Agent default, then chat connection</option>
          {textConnectors.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.model}</option>)}
        </select>
      </label>
      <label className="field">Prompt writer model override
        <input value={illustrator.writerModel} onChange={(e) => patch({ writerModel: e.target.value })} placeholder="Leave empty to use the connection model" />
      </label>
      <label className="field">Image connection override
        <select value={illustrator.imageConnectorId} onChange={(e) => patch({ imageConnectorId: e.target.value })}>
          <option value="">Default Images connection</option>
          {imageConnectors.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.model}</option>)}
        </select>
      </label>
      <label className="field">Image model override
        <input value={illustrator.imageModel} onChange={(e) => patch({ imageModel: e.target.value })} placeholder="Leave empty to use the connection model" />
      </label>
      <label className="field">Positive tags
        <textarea rows={2} value={illustrator.positiveTags} onChange={(e) => patch({ positiveTags: e.target.value })} />
      </label>
      <label className="field">Negative tags
        <textarea rows={2} value={illustrator.negativeTags} onChange={(e) => patch({ negativeTags: e.target.value })} />
      </label>
      <label className="small"><input type="checkbox" checked={illustrator.sendAvatarReferences} onChange={(e) => patch({ sendAvatarReferences: e.target.checked })} /> Send matching character/persona avatars as reference images</label>
      <label className="small"><input type="checkbox" checked={illustrator.attachAppearance} onChange={(e) => patch({ attachAppearance: e.target.checked })} /> Attach matching character appearance descriptions</label>
      <label className="small"><input type="checkbox" checked={illustrator.generateBackgrounds} onChange={(e) => patch({ generateBackgrounds: e.target.checked })} /> Generate scene backgrounds when the location changes</label>
      <label className="small"><input type="checkbox" checked={illustrator.reviewPrompts} onChange={(e) => patch({ reviewPrompts: e.target.checked })} /> Review image prompts</label>
      <label className="small"><input type="checkbox" checked={illustrator.reasonToasts} onChange={(e) => patch({ reasonToasts: e.target.checked })} /> Show a toast when the writer decides not to generate</label>
      <div className="grid-2">
        <label className="field">Context size (messages)
          <input type="number" min={1} value={illustrator.contextSize} onChange={(e) => patch({ contextSize: Number(e.target.value) })} />
        </label>
        <label className="field">Max output tokens
          <input type="number" min={256} value={illustrator.maxOutputTokens} onChange={(e) => patch({ maxOutputTokens: Number(e.target.value) })} />
        </label>
      </div>
      <label className="field">Image style profile
        <select value={illustrator.styleProfile} onChange={(e) => patch({ styleProfile: e.target.value })}>
          {['Auto', 'Anime', 'Photorealistic', 'Painterly', 'Fantasy Illustration', 'Cinematic', 'Ink Wash'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="field">Images per generation
        <input type="number" min={1} value={illustrator.imagesPerGeneration} onChange={(e) => patch({ imagesPerGeneration: Number(e.target.value) })} />
      </label>
      <label className="small"><input type="checkbox" data-testid="illustrator-use-connection-size" checked={illustrator.useConnectionImageSize !== false} onChange={(e) => patch({ useConnectionImageSize: e.target.checked })} /> Use connection image size</label>
      <p className="small muted">
        {illustrator.useConnectionImageSize !== false
          ? `Illustrations use the image size from the image connection in Settings${connectionSizeLabel ? ` (currently ${connectionSizeLabel})` : ''}. Portrait, landscape and square turn that size to match.`
          : 'Illustrations use the override width and height below instead of the image connection size. Portrait, landscape and square turn that size to match.'}
      </p>
      {imageProvider === 'xai-image' && baseSize ? (
        <XaiSizeNote width={baseSize.width} height={baseSize.height} />
      ) : null}
      <div className="grid-2">
        <label className="field">Override width
          <input type="number" min={64} max={1440} step={64} data-testid="illustrator-override-width" disabled={illustrator.useConnectionImageSize !== false} value={illustrator.illustrationWidth} onChange={(e) => patch({ illustrationWidth: Number(e.target.value) })} />
        </label>
        <label className="field">Override height
          <input type="number" min={64} max={1440} step={64} data-testid="illustrator-override-height" disabled={illustrator.useConnectionImageSize !== false} value={illustrator.illustrationHeight} onChange={(e) => patch({ illustrationHeight: Number(e.target.value) })} />
        </label>
      </div>
      {illustrator.useConnectionImageSize !== false ? <p className="small muted">Uncheck "Use connection image size" to use these override values.</p> : null}
      <div className="section-label">Context sources</div>
      <label className="small"><input type="checkbox" checked={illustrator.contextSources.chatHistory} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, chatHistory: e.target.checked } })} /> Chat history</label>
      <label className="field">Characters
        <select value={illustrator.contextSources.characters} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, characters: e.target.value as IllustratorSettings['contextSources']['characters'] } })}>
          <option value="off">Off</option>
          <option value="full">Full card</option>
          <option value="public">Public Face</option>
        </select>
      </label>
      <label className="field">Persona
        <select value={illustrator.contextSources.persona} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, persona: e.target.value as IllustratorSettings['contextSources']['persona'] } })}>
          <option value="off">Off</option>
          <option value="full">Full card</option>
          <option value="public">Public Face</option>
        </select>
      </label>
      <label className="field">Activated lorebook entries
        <select value={illustrator.contextSources.lorebook} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, lorebook: e.target.value as IllustratorSettings['contextSources']['lorebook'] } })}>
          <option value="off">Off</option>
          <option value="before">Before chat</option>
          <option value="after">After chat</option>
        </select>
      </label>
      <label className="small"><input type="checkbox" checked={illustrator.contextSources.chatSummary} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, chatSummary: e.target.checked } })} /> Chat summary</label>
      <label className="small"><input type="checkbox" checked={illustrator.contextSources.authorNotes} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, authorNotes: e.target.checked } })} /> Author notes</label>
      <label className="field">Tracker data
        <select value={illustrator.contextSources.tracker} onChange={(e) => patch({ contextSources: { ...illustrator.contextSources, tracker: e.target.value as IllustratorSettings['contextSources']['tracker'] } })}>
          <option value="off">Off</option>
          <option value="all">All</option>
          <option value="pick">Pick</option>
        </select>
      </label>
      <div className="section-label">Prompt templates</div>
      <label className="field">Default template
        <select value={illustrator.defaultTemplateId} onChange={(e) => { patch({ defaultTemplateId: e.target.value }); setEditingId(e.target.value) }}>
          {illustrator.promptTemplates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="toolbar">
        {illustrator.promptTemplates.map((item) => (
          <button key={item.id} className={`chip ${editingId === item.id ? 'active' : ''}`} onClick={() => setEditingId(item.id)}>{item.name}</button>
        ))}
        <button className="chip" onClick={() => {
          const created: IllustratorPromptOption = { id: `custom-${crypto.randomUUID()}`, name: 'New option', description: '', promptTemplate: editing?.promptTemplate ?? '', builtIn: false }
          patch({ promptTemplates: [...illustrator.promptTemplates, created] })
          setEditingId(created.id)
        }}>Add option</button>
        {editing && <button className="chip" onClick={() => {
          const copy = duplicatePromptOption(editing)
          patch({ promptTemplates: [...illustrator.promptTemplates, copy] })
          setEditingId(copy.id)
        }}>Duplicate</button>}
      </div>
      {editing && (
        <>
          <label className="field">Option name
            <input value={editing.name} onChange={(e) => updateTemplate(editing.id, { name: e.target.value })} />
          </label>
          <label className="field">Description
            <input value={editing.description} onChange={(e) => updateTemplate(editing.id, { description: e.target.value })} />
          </label>
          <label className="field">Template
            <textarea rows={10} value={editing.promptTemplate} onChange={(e) => updateTemplate(editing.id, { promptTemplate: e.target.value })} />
          </label>
        </>
      )}
    </div>
  )
}

export function IllustratorChatSettings() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const illustrator = useAppStore((s) => s.illustrator)
  const setChatIllustrator = useAppStore((s) => s.setChatIllustrator)
  const connectors = useAppStore((s) => s.connectors)
  const chat = chats.find((item) => item.id === activeChatId)
  if (!chat) return null
  const overrides = chat.illustrator ?? {}
  const resolved = resolveIllustratorSettings(illustrator, overrides)
  const textConnectors = connectors.filter((item) => item.kind === 'text')
  const imageConnectors = connectors.filter((item) => item.kind === 'image')

  function patch(next: ChatIllustratorOverrides) {
    setChatIllustrator({ ...overrides, ...next })
  }

  return (
    <div data-testid="illustrator-chat-settings">
      <div className="section-label">Illustrator</div>
      <p className="small muted">Creates images from the current scene. Chat choices do not change the global default.</p>
      <label className="small"><input type="checkbox" checked={resolved.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Enabled for this chat</label>
      <label className="field">Prompt
        <select value={resolved.promptTemplateId} onChange={(e) => patch({ promptTemplateId: e.target.value })}>
          {illustrator.promptTemplates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="field">Prompt model
        <select value={overrides.writerConnectorId ?? ''} onChange={(e) => patch({ writerConnectorId: e.target.value })}>
          <option value="">Using agent default</option>
          {textConnectors.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.model}</option>)}
        </select>
      </label>
      <label className="field">Image model
        <select value={overrides.imageConnectorId ?? ''} onChange={(e) => patch({ imageConnectorId: e.target.value })}>
          <option value="">Using agent default</option>
          {imageConnectors.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.model}</option>)}
        </select>
      </label>
      <label className="field">Image run interval
        <input type="number" min={0} value={resolved.runInterval} onChange={(e) => patch({ runInterval: Number(e.target.value) })} />
      </label>
      <label className="small"><input type="checkbox" checked={resolved.generateBackgrounds} onChange={(e) => patch({ generateBackgrounds: e.target.checked })} /> Generate scene backgrounds</label>
      <label className="small"><input type="checkbox" checked={resolved.attachAppearance} onChange={(e) => patch({ attachAppearance: e.target.checked })} /> Attach card appearance</label>
      <label className="small"><input type="checkbox" checked={resolved.sendAvatarReferences} onChange={(e) => patch({ sendAvatarReferences: e.target.checked })} /> Send avatar references</label>
    </div>
  )
}
