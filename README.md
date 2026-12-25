![Vespera Quill](./public/assets/vespera-quill-banner.jpg)

# Vespera Quill — The Open, Modular AI Roleplay Studio

Vespera Quill is a local-first roleplay studio for novel, visual novel, and messenger play. It keeps a living Story Bible, honest dice, D&D SRD 5.2.1 tools, and a connector hub for local and online models. The app runs immediately with sample data and a demo AI responder. No API key is required to start.

## Quick start

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The sample campaign **The Broken North** loads with cast, Story Bible cards, a character sheet, and demo narration.

```bash
npm test
npm run build
npm run preview
```

Desktop packaging is wired through Tauri v2:

```bash
npm run tauri:dev
npm run tauri:build
```

Native installers are produced by `.github/workflows/release.yml` on version tags (`v*`) or manual `workflow_dispatch`.

## Phase 1 features

- **3-zone workspace:** resizable Cast / Story Bible / World Packs dock, center stage, and Character Sheet / Dice / Director / Dials dock.
- **View modes:** Novel, Visual Novel, and Messenger, switchable from the top bar.
- **Themes:** Vespera Midnight, Parchment Chronicle, Cyber Neon, and Velvet Dusk.
- **AI dials:** pacing, prose richness, GM strictness, drama, reply length, narration vs dialogue, and content boundary (including Mature / Unfiltered).
- **Power-user drawer:** temperature, top-p, max tokens, context budget, and system prompt override.
- **Layout presets:** save, switch, export, and import JSON presets.
- **Story Bible:** Characters, World & Lore, Plot Timeline, and Quests / Clues / Items, with Pinned, Smart-Triggered, and Archived states.
- **Who Knows What:** per-card and per-secret visibility injected into prompt assembly.
- **Scene Director:** Auto-Director plus tap-to-cue on a character.
- **Honest dice:** a code-driven parser for `1d20+5`, `2d6+3`, advantage/disadvantage, keep/drop, crits, and fumbles. The model never invents totals.
- **Tactical combat:** initiative order, enemy HP, round counter, and an OOC GM whisper toggle.
- **SRD 5.2.1 compendium:** species, classes, subclasses, backgrounds, feats, spells, equipment, conditions, and sample monsters, plus Story-Light / D&D 5.2.1 / Custom rulesets.
- **Homebrew creator:** custom species, classes, spells, items, and monsters saved to the active world or exported in a World Pack.
- **World Packs:** browse, activate, export `.vqpack.json`, and import community packs.
- **In-app search:** Brave or Tavily keys, or a direct JSON / GitHub raw URL.

## Connector hub

Text: Demo/Mock, KoboldCpp, Ollama, LM Studio, llama.cpp, NovelAI, OpenRouter, xAI (Grok), OpenAI, Anthropic, Google Gemini, DeepSeek, Groq, and any OpenAI-compatible endpoint.

Image: ComfyUI, Automatic1111 / Forge, InvokeAI, NovelAI Image, Flux, Replicate, Fal, xAI.

Video: ComfyUI Video, Runway, Kling, Luma, Fal, xAI.

Dual-model routing keeps a fast memory model for Story Bible capture and a primary creative model for prose. If no key is configured, the demo responder keeps the studio playable. Connection tests ping the selected provider. Local URLs are called directly in the browser and through a Tauri proxy on desktop.

## Marinara Engine and card migration

Use **Import Cards** to bring an existing library across:

1. Drop Marinara Engine character or persona files (`.json`, `.marinara`, or PNG with embedded metadata).
2. Drop standard Character Card V2 / V3 files (`chara` or `ccv3` PNG tEXt chunks, or raw JSON).
3. Review the field-mapping screen: name, description, personality, backstory, appearance, scenario, greeting, example dialogue, system prompt, and lore/worldbook entries.
4. Tweak any custom fields, then import the batch.

Embedded lorebooks become Smart-Triggered Story Bible cards. Avatars from PNG cards are preserved as portraits.

## Storage

The web preview persists to IndexedDB, with a localStorage fallback. The storage adapter interface is ready for Tauri SQLite and optional Supabase sync.

## SRD attribution

See [NOTICE-SRD.md](./NOTICE-SRD.md). This work includes material from the System Reference Document 5.2.1 by Wizards of the Coast LLC, licensed under CC BY 4.0.

## License

Application code is MIT licensed. SRD content remains CC BY 4.0.
