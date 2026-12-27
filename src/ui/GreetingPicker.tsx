import { greetingPreview, greetingTitle } from '../lib/greetings'

export function GreetingPicker({
  greetings,
  activeIndex,
  onPick,
  onClose,
}: {
  greetings: string[]
  activeIndex: number
  onPick: (index: number) => void
  onClose: () => void
}) {
  const current = greetings[activeIndex] ?? greetings[0] ?? ''
  return (
    <div className="greeting-picker-backdrop" onClick={onClose}>
      <div className="greeting-picker" onClick={(event) => event.stopPropagation()}>
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <b>Greetings</b>
          <button className="icon-btn" onClick={onClose}>×</button>
        </div>
        <p className="small muted">{greetings.length} greeting{greetings.length === 1 ? '' : 's'}</p>
        <div className="greeting-picker-body">
          <div className="greeting-picker-list">
            {greetings.map((text, index) => (
              <button
                key={`${index}-${text.slice(0, 24)}`}
                className={`greeting-picker-row ${index === activeIndex ? 'active' : ''}`}
                onClick={() => onPick(index)}
              >
                <b>{index + 1}. {greetingTitle(text, index)}</b>
                <span className="small muted">{greetingPreview(text)}</span>
              </button>
            ))}
          </div>
          <div className="greeting-picker-preview">
            <div className="small muted">{activeIndex + 1} / {greetings.length}</div>
            <h3>{greetingTitle(current, activeIndex)}</h3>
            <pre>{current}</pre>
            {activeIndex === greetings.length - 1 || activeIndex === 0 ? <span className="chip active">Current</span> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
