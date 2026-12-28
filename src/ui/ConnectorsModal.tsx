import { useMemo, useState } from 'react'
import { RefreshCw, Star } from 'lucide-react'
import { useAppStore } from '../store'
import type { ConnectorConfig, ImageGenSettings } from '../types'
import { IMAGE_PROVIDERS, TEXT_PROVIDERS, VIDEO_PROVIDERS, testConnector } from '../lib/ai'
import {
  DANBOORU_NEGATIVE,
  DANBOORU_PREFIX,
  defaultImageSettings,
  defaultModelForProvider,
  ensureImageSettings,
  modelsForProvider,
  NOISE_SCHEDULES,
  SAMPLERS,
  STYLE_PROFILES,
  UC_PRESETS,
} from '../lib/imageSettings'
import { testImageConnector } from '../lib/imageGen'
import { ImageSizeSelector } from './ImageSizeSelector'
import { XaiSizeNote } from './XaiSizeNote'
import { ZoomableImage } from './Lightbox'

export function ConnectorsModal() {
  const connectors = useAppStore((s) => s.connectors)
  const selectedConnectorId = useAppStore((s) => s.selectedConnectorId)
  const setSelectedConnectorId = useAppStore((s) => s.setSelectedConnectorId)
  const updateConnector = useAppStore((s) => s.updateConnector)
  const selected = connectors.find((item) => item.id === selectedConnectorId) ?? connectors[0]
  const [status, setStatus] = useState('')
  const [preview, setPreview] = useState<string | null>(null)

  return (
    <div className="connectors-layout">
      <div className="connector-list">
        {connectors.map((connector) => (
          <button key={connector.id} className={`list-card ${selected?.id === connector.id ? 'active' : ''}`} onClick={() => { setSelectedConnectorId(connector.id); setStatus(''); setPreview(null) }}>
            <div>
              <b>{connector.name ?? connector.label}</b>
              <div className="small muted">{connector.kind} · {connector.provider}</div>
            </div>
          </button>
        ))}
      </div>
      {selected && selected.kind === 'image' ? (
        <ImageConnectorEditor
          connector={selected}
          status={status}
          preview={preview}
          onChange={(patch) => updateConnector(selected.id, patch)}
          onStatus={setStatus}
          onPreview={setPreview}
        />
      ) : selected ? (
        <SimpleConnectorEditor connector={selected} status={status} onChange={(patch) => updateConnector(selected.id, patch)} onTest={async () => {
          const result = await testConnector(selected)
          setStatus(result.detail)
        }} />
      ) : null}
    </div>
  )
}

function SimpleConnectorEditor({ connector, onChange, onTest, status }: { connector: ConnectorConfig; onChange: (patch: Partial<ConnectorConfig>) => void; onTest: () => void; status?: string }) {
  const providers = connector.kind === 'text' ? TEXT_PROVIDERS : VIDEO_PROVIDERS
  return (
    <div className="widget">
      <b>{connector.label}</b>
      <div className="field"><span className="small muted">Provider</span>
        <select value={connector.provider} onChange={(e) => {
          const provider = providers.find((p) => p.id === e.target.value)
          onChange({ provider: e.target.value, baseUrl: provider && 'defaultUrl' in provider ? provider.defaultUrl : connector.baseUrl, model: provider && 'defaultModel' in provider ? String(provider.defaultModel) : connector.model })
        }}>
          {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
        </select>
      </div>
      <div className="field"><span className="small muted">Base URL</span><input value={connector.baseUrl} onChange={(e) => onChange({ baseUrl: e.target.value })} /></div>
      <div className="field"><span className="small muted">API key</span><input type="password" value={connector.apiKey} onChange={(e) => onChange({ apiKey: e.target.value })} /></div>
      <div className="field"><span className="small muted">Model</span><input value={connector.model} onChange={(e) => onChange({ model: e.target.value })} /></div>
      <button className="chip" onClick={onTest}>Test connection</button>
      {status && <div className="small muted" style={{ marginTop: 6 }}>{status}</div>}
    </div>
  )
}

function ImageConnectorEditor({
  connector,
  onChange,
  status,
  preview,
  onStatus,
  onPreview,
}: {
  connector: ConnectorConfig
  onChange: (patch: Partial<ConnectorConfig>) => void
  status: string
  preview: string | null
  onStatus: (value: string) => void
  onPreview: (value: string | null) => void
}) {
  const settings = ensureImageSettings(connector)
  const [query, setQuery] = useState('')
  const models = useMemo(() => {
    const list = modelsForProvider(connector.provider)
    const q = query.trim().toLowerCase()
    const filtered = q ? list.filter((item) => item.name.toLowerCase().includes(q) || item.id.includes(q)) : list
    return [...filtered].sort((a, b) => Number(settings.favoriteModels.includes(b.id)) - Number(settings.favoriteModels.includes(a.id)))
  }, [connector.provider, query, settings.favoriteModels])

  function patchImage(patch: Partial<ImageGenSettings>) {
    onChange({ image: { ...settings, ...patch } })
  }

  const provider = IMAGE_PROVIDERS.find((item) => item.id === connector.provider)

  return (
    <div className="image-connector">
      <div className="image-connector-head">
        <b>{connector.name ?? provider?.label ?? 'Image connector'}</b>
        <div className="small muted">{connector.baseUrl.replace(/^https?:\/\//, '')} · {connector.model}</div>
      </div>
      <div className="grid-2 image-connector-cols">
        <div>
          <div className="section-label">Used for</div>
          <div className="pill-row">
            <button className={`chip ${settings.usedFor.includes('images') ? 'active' : ''}`} onClick={() => patchImage({ usedFor: settings.usedFor.includes('images') ? settings.usedFor.filter((item) => item !== 'images') : [...settings.usedFor, 'images'] })}>Images</button>
            <button className="chip">Use for...</button>
          </div>
          <label className="field">Name<input value={connector.name ?? connector.label} onChange={(e) => onChange({ name: e.target.value, label: e.target.value })} /></label>
          <label className="field">Provider
            <select value={connector.provider} onChange={(e) => {
              const next = IMAGE_PROVIDERS.find((item) => item.id === e.target.value)
              onChange({
                provider: e.target.value,
                baseUrl: next?.defaultUrl ?? connector.baseUrl,
                model: defaultModelForProvider(e.target.value),
                image: defaultImageSettings(e.target.value),
              })
            }}>
              {IMAGE_PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <div className="provider-badge">{provider?.label ?? connector.provider}<div className="small muted">{connector.baseUrl}</div></div>
          <label className="field">API key<input type="password" value={connector.apiKey} onChange={(e) => onChange({ apiKey: e.target.value })} /></label>
          <div className="section-label">Model ID</div>
          <div className="small muted">Models · {provider?.label}</div>
          <div className="toolbar">
            <input className="search" placeholder="Search or enter model ID..." value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) onChange({ model: query.trim() })
            }} />
            <button className="icon-btn" title="Refresh models" onClick={() => setQuery('')}><RefreshCw size={14} /></button>
          </div>
          <div className="model-list">
            {models.map((model) => (
              <div key={model.id} className={`list-card ${connector.model === model.id ? 'active' : ''}`} onClick={() => onChange({ model: model.id })}>
                <div style={{ flex: 1 }}>
                  <b>{model.name}</b>
                  <div className="small muted">{model.id}</div>
                </div>
                {connector.model === model.id && <span>✓</span>}
                <button className="icon-btn" onClick={(e) => {
                  e.stopPropagation()
                  const favoriteModels = settings.favoriteModels.includes(model.id)
                    ? settings.favoriteModels.filter((id) => id !== model.id)
                    : [...settings.favoriteModels, model.id]
                  patchImage({ favoriteModels })
                }}><Star size={14} fill={settings.favoriteModels.includes(model.id) ? 'currentColor' : 'none'} /></button>
              </div>
            ))}
          </div>
          <label className="field">Image prompting instructions
            <textarea rows={3} placeholder="Example: use comma-separated tags, add quality tokens, and keep negative terms separate." value={settings.promptingInstructions} onChange={(e) => patchImage({ promptingInstructions: e.target.value })} />
          </label>
          <label className="field">Transparent backgrounds
            <select value={settings.transparentBackgrounds} onChange={(e) => patchImage({ transparentBackgrounds: e.target.value as ImageGenSettings['transparentBackgrounds'] })}>
              <option value="automatic">Automatic (supported)</option>
              <option value="off">Off</option>
              <option value="always">Always</option>
            </select>
          </label>
          <label className="field">Custom Parameters
            <textarea rows={6} value={settings.customParameters} onChange={(e) => patchImage({ customParameters: e.target.value })} />
          </label>
          <div className="small muted">Accepts strings, numbers, booleans, null, arrays, and nested objects. Bare string values are saved as strings.</div>
        </div>
        <div>
          <div className="section-label">Local image defaults</div>
          <b>{provider?.label ?? 'Image'} generation setup</b>
          <div className="small muted">Prompt prefixes, sampler, scheduler, steps, guidance, seed, clip skip, and denoise.</div>
          <div className="small muted">Seed -1 keeps generation random. Any non-negative seed is reused exactly for this provider.</div>
          <div className="grid-2">
            <label className="field">Seed
              <div className="toolbar">
                <input type="number" value={settings.seed} onChange={(e) => patchImage({ seed: Number(e.target.value) })} />
                <button className="chip" onClick={() => patchImage({ seed: -1 })}>Reset</button>
              </div>
            </label>
            <label className="field">Style profile
              <div className="toolbar">
                <select value={settings.styleProfile} onChange={(e) => patchImage({ styleProfile: e.target.value })}>
                  {STYLE_PROFILES.map((item) => <option key={item}>{item}</option>)}
                </select>
                <button className="chip" onClick={() => patchImage({ useDanbooru: true, styleProfile: 'Anime', promptPrefix: DANBOORU_PREFIX, negativePrefix: DANBOORU_NEGATIVE })}>Use Danbooru / Illustrious</button>
              </div>
            </label>
            <label className="field">Steps<input type="number" value={settings.steps} onChange={(e) => patchImage({ steps: Number(e.target.value) })} /></label>
            <label className="field">Prompt guidance<input type="number" value={settings.promptGuidance} onChange={(e) => patchImage({ promptGuidance: Number(e.target.value) })} /></label>
            <label className="field">Guidance rescale<input type="number" step="0.1" value={settings.guidanceRescale} onChange={(e) => patchImage({ guidanceRescale: Number(e.target.value) })} /></label>
            <label className="field">UC preset
              <select value={settings.ucPreset} onChange={(e) => patchImage({ ucPreset: e.target.value })}>
                {UC_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <label className="field">Prompt prefix<textarea rows={3} value={settings.promptPrefix} onChange={(e) => patchImage({ promptPrefix: e.target.value })} /></label>
          <label className="field">Negative prefix<textarea rows={3} value={settings.negativePrefix} onChange={(e) => patchImage({ negativePrefix: e.target.value })} /></label>
          <div className="grid-2">
            <label className="field">Sampler
              <select value={settings.sampler} onChange={(e) => patchImage({ sampler: e.target.value })}>
                {SAMPLERS.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="field">Noise schedule
              <select value={settings.noiseSchedule} onChange={(e) => patchImage({ noiseSchedule: e.target.value })}>
                {NOISE_SCHEDULES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
          <ImageSizeSelector width={settings.width} height={settings.height} onChange={({ width, height }) => patchImage({ width, height })} />
          {connector.provider === 'xai-image' ? (
            <XaiSizeNote
              width={settings.width}
              height={settings.height}
              onPick={({ width, height }) => patchImage({ width, height })}
            />
          ) : null}
          <label className="check-row"><input type="checkbox" checked={settings.chooseResolutionFromCharacterCount} onChange={(e) => patchImage({ chooseResolutionFromCharacterCount: e.target.checked })} /> Choose resolution from character count
            <div className="small muted">Uses portrait for one subject, square for two, and landscape for three or more. Free-form prompts without a detectable count keep the requested size.</div>
          </label>
          <label className="check-row"><input type="checkbox" checked={settings.backgroundDataset} onChange={(e) => patchImage({ backgroundDataset: e.target.checked })} /> Background dataset for backgrounds
            <div className="small muted">Starts background pictures (gallery, chat, illustrate and game backgrounds) with NovelAI's "background dataset" tag on V4.5 and V5 models.</div>
          </label>
          <label className="check-row"><input type="checkbox" checked={settings.characterReferencesWithoutArtStyle} onChange={(e) => patchImage({ characterReferencesWithoutArtStyle: e.target.checked })} /> Character references without their art style
            <div className="small muted">V5 only. Sends avatars and outfit pictures as NovelAI Character Reference instead of Character & Style, so your prompt's style tags and the pictures only carry who the character is and what they wear.</div>
          </label>
          <div className="section-label">NovelAI style plate</div>
          <div className="small muted">A persistent style-only reference applied first to every V4.5 and V5 generation, including scenes without characters.</div>
          {settings.stylePlate ? <ZoomableImage className="style-plate" src={settings.stylePlate} alt="Style plate" title="Style plate" /> : <div className="empty-note">No style plate uploaded.</div>}
          <div className="toolbar">
            <label className="chip">Replace
              <input type="file" accept="image/*" hidden onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => patchImage({ stylePlate: String(reader.result ?? '') })
                reader.readAsDataURL(file)
              }} />
            </label>
            <button className="chip" onClick={() => patchImage({ stylePlate: undefined })}>Remove</button>
          </div>
          <div className="grid-2">
            <label className="field">Style strength<input type="number" step="0.1" min={0} max={1} value={settings.styleStrength} onChange={(e) => patchImage({ styleStrength: Number(e.target.value) })} /></label>
            <label className="field">Style fidelity (V4.5 only)<input type="number" step="0.1" min={0} max={1} value={settings.styleFidelity} onChange={(e) => patchImage({ styleFidelity: Number(e.target.value) })} /></label>
          </div>
          <label className="field">Reference pictures per image
            <input value={settings.referencePicturesPerImage == null ? 'No limit' : String(settings.referencePicturesPerImage)} onChange={(e) => {
              const raw = e.target.value.trim()
              patchImage({ referencePicturesPerImage: !raw || raw.toLowerCase() === 'no limit' ? null : Number(raw) })
            }} />
          </label>
          <div className="section-label">Provider tests</div>
          <button className="chip" onClick={() => {
            onStatus('Generating test image…')
            void testImageConnector(connector).then((result) => {
              onPreview(result.dataUrl)
              onStatus(result.detail)
            }).catch((error: unknown) => onStatus(error instanceof Error ? error.message : 'Test failed'))
          }}>Test image</button>
          {status && <div className="small muted" style={{ marginTop: 6 }}>{status}</div>}
          {preview && <ZoomableImage className="library-hero" src={preview} alt="Test generation" title="Test generation" />}
        </div>
      </div>
      <div className="toolbar" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
        <button className="chip" onClick={() => onChange({ image: settings })}>Save</button>
        <button className="violet-btn" onClick={() => useAppStore.getState().setModal(null)}>Done</button>
      </div>
    </div>
  )
}
