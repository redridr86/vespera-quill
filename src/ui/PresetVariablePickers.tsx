import type { ChatPreset } from '../types'

export function PresetVariablePickers({
  preset,
  values,
  onChange,
}: {
  preset?: ChatPreset
  values: Record<string, string>
  onChange: (next: Record<string, string>) => void
}) {
  const blocks = preset?.choiceBlocks ?? []
  if (!blocks.length) return null
  return (
    <div className="preset-vars">
      <div className="section-label">Preset variables</div>
      {blocks.map((block) => {
        const current = values[block.variableName] ?? preset?.defaultChoices?.[block.variableName] ?? block.options[0]?.value ?? ''
        return (
          <div key={block.id} className="widget" style={{ marginBottom: 8 }}>
            <b>#{block.variableName}</b>
            <div className="small muted">{block.question}</div>
            {block.displayMode === 'dropdown' ? (
              <select value={current} onChange={(e) => onChange({ ...values, [block.variableName]: e.target.value })}>
                {block.options.map((option) => <option key={option.id} value={option.value}>{option.label}</option>)}
              </select>
            ) : (
              <div className="pill-row" style={{ marginTop: 8 }}>
                {block.options.map((option) => (
                  <button
                    key={option.id}
                    className={`chip ${current === option.value ? 'active' : ''}`}
                    onClick={() => onChange({ ...values, [block.variableName]: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
