function storyText(user: string): string {
  const recent = user.split(/Recent story:\s*/i).pop() ?? user
  return recent.replace(/\s+/g, ' ').trim()
}

function lastMatch(text: string, pattern: RegExp): string | undefined {
  const matches = [...text.matchAll(pattern)]
  return matches.at(-1)?.[0]
}

export function demoAgentReply(agentId: string, user: string): string {
  const story = storyText(user)
  const excerpt = story.slice(-320).replace(/^\S*\s/, '').trim()
  if (agentId === 'quests') {
    return JSON.stringify({
      quests: [{
        id: 'demo-quest-lantern',
        title: /lantern/i.test(story) ? 'Recover the Ashen Lantern' : 'Follow the current lead',
        status: /complete/i.test(story) ? 'complete' : 'active',
        objectives: ['Learn what the scene is asking of the party', 'Act on the latest story beat'],
        notes: excerpt || 'The demo tracker is waiting for a live model.',
      }],
    })
  }
  if (agentId === 'relationships') {
    return JSON.stringify({
      relationships: [{
        fromName: 'Wanderer',
        toName: 'Lyria',
        label: 'watchful',
        score: 1,
        notes: 'The demo tracker records a cautious alliance until a live model is connected.',
      }],
    })
  }
  if (agentId === 'state') {
    return JSON.stringify({
      location: lastMatch(story, /Ashen Gate|harbor|quay|camp|tower/gi) ?? 'Ashen Gate',
      time: lastMatch(story, /dawn|morning|noon|evening|night|midnight/gi) ?? 'Evening',
      weather: (lastMatch(story, /rain|storm|snow|fog|wind|clear/gi) ?? 'clear').toLowerCase(),
      present: ['Wanderer', 'Lyria'],
      inventory: /lantern/i.test(story) ? 'Lantern, travel cloak' : 'Travel cloak',
      notes: 'Demo scene state. Connect a live model for story-accurate tracking.',
    })
  }
  if (agentId === 'summarizer') {
    return JSON.stringify({
      summary: excerpt
        ? `Demo summary: ${excerpt}`
        : 'Demo summary: the party is still at the opening scene.',
    })
  }
  if (agentId === 'lorekeeper') {
    return JSON.stringify({
      drafts: [{
        action: 'create',
        entryId: '',
        keys: ['Ashen Gate', 'lantern'],
        content: excerpt || 'The Ashen Gate remembers travelers who carry a lantern.',
        comment: 'Ashen Gate',
      }],
    })
  }
  if (agentId === 'cyoa') {
    const guided = /guided the next choices|player guided/i.test(user)
    return JSON.stringify({
      choices: [
        { label: guided ? 'Follow the guide' : 'Step through the gate', text: guided ? 'I follow the direction I just gave and move with purpose.' : 'I step through the Ashen Gate and keep my lantern high.' },
        { label: 'Ask who waits beyond', text: 'I call out and ask who is waiting on the other side.' },
        { label: 'Search the stones', text: 'I search the wet stones for a mark, a key, or a warning.' },
        { label: 'Hold and listen', text: 'I hold still and listen before I commit to a path.' },
        { label: 'Turn back for now', text: 'I turn back, but I keep the gate in sight.' },
      ],
    })
  }
  if (agentId === 'dice') {
    const latest = story.split('\n').at(-1) ?? story
    return JSON.stringify({
      needsRoll: /roll|check|attack|save/i.test(latest) && !/table rolled|honest d20|Result:/i.test(latest),
      expression: '1d20',
      reason: 'Demo referee: resolve the uncertain action with an honest d20.',
      check: 'Perception',
      dc: 12,
      skill: 'perception',
      enemyTurn: /combat|enemy|initiative/i.test(story),
    })
  }
  if (agentId === 'maps') {
    const place = lastMatch(story, /Ashen Gate|harbor|quay|camp|tower/gi) ?? 'Ashen Gate'
    return JSON.stringify({
      pins: [{ name: place, notes: 'Demo map pin proposed from the latest story beat.', x: 42, y: 36 }],
    })
  }
  return JSON.stringify({ ok: true, excerpt })
}
