<p align="center">
  <img src="public/assets/vespera-quill-banner.jpg" alt="Vespera Quill — The Open, Modular AI Roleplay Studio" width="100%" />
</p>

# Vespera Quill

**The Open, Modular AI Roleplay Studio**

Vespera Quill is a local-first studio for long-form AI roleplay, visual novel scenes, and tabletop-style campaigns. Phase 1 ships a three-zone desktop workspace, Story Bible memory, honest dice, SRD 5.2.1 tools, card import, world packs, and a connector hub that still works when no API key is configured.

## Quick start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. The sample campaign **The Broken North** loads automatically, and the **Demo / Mock Responder** continues the scene with no keys.

```bash
npm test
npm run build
```

Desktop packaging is scaffolded with Tauri v2:

```bash
npm run tauri:dev
npm run tauri:build
```

## Features

- **3-zone workspace:** Cast / Story Bible / World Packs on the left, the Roleplay Stage in the center, and Character Sheet / Combat / Scene Director / AI Dials on the right. Sidebars resize and collapse.
- **View modes:** Novel, Visual Novel, and Messenger, switched from the top bar.
- **Themes:** Vespera Midnight (default), Parchment Chronicle, Cyber Neon, and Velvet Dusk.
- **AI dials:** Pacing, Prose Richness, GM Strictness, Drama, Content Boundary (including Mature / Unfiltered), plus a power-user drawer for temperature, top-p, max tokens, context budget, and system prompt overrides.
- **Layout presets:** Save, switch, export, and import JSON layouts.
- **Story Bible:** Characters, World & Lore, Plot Timeline, and Quests / Clues / Items. Cards can be Pinned, Smart-Triggered, or Archived. Secrets use **Who Knows What** visibility.
- **Cast & Scene Director:** Multi-character scenes with Auto-Director and tap-to-cue.
- **RPG tools:** Bundled SRD 5.2.1 compendium, Story-Light / D&D 5.2.1 / Custom rulesets, homebrew creator, live character sheets, inventory, and Tactical Combat Mode with initiative, enemy HP, round tracking, and an OOC GM whisper.
- **Honest dice:** A code-driven parser rolls `1d20+5`, `2d6+3`, advantage, disadvantage, criticals, and fumbles. The model never invents the math.
- **Card importer:** Marinara Engine cards, Character Card V2/V3 PNG/JSON, and persona JSON, with a field-mapping review screen and batch drag-and-drop.
- **World Packs:** Activate, import, and export `.vqpack.json` packs. Search inside the app with Brave or Tavily keys, or fetch a direct JSON / GitHub raw URL.

## Connector hub

Text: Demo / Mock, KoboldCpp, Ollama, LM Studio, llama.cpp, NovelAI, OpenRouter, xAI (Grok), OpenAI, Anthropic, Google Gemini, DeepSeek, Groq, and any OpenAI-compatible endpoint.

Image: ComfyUI, Automatic1111 / Forge, InvokeAI, NovelAI Image, Flux, Replicate, Fal, xAI.

Video: ComfyUI Video, Runway, Kling, Luma, Fal, xAI.

Dual-model routing lets you pick a fast memory model for Story Bible capture and a separate creative model for prose. Connection tests ping the selected provider. If a live call fails, the studio falls back to the demo narrator.

Keys stay in local storage on your machine. Browser calls to local servers may need CORS enabled on KoboldCpp, Ollama, LM Studio, or llama.cpp.

## Marinara Engine migration

1. In Marinara, export a character or persona as **Marinara Native** (`.marinara.json`), Compatible JSON, or a PNG card.
2. In Vespera Quill, open **Cards** and drop one file or a whole batch.
3. Review the mapped fields: name, description, personality, backstory, appearance, scenario, first message, example dialogue, system prompt, tags, and lorebook entries.
4. Confirm the import. Characters join the active cast. Lorebook entries become Smart-Triggered Story Bible cards. Persona files become player personas.

Standard Character Card V2 / V3 files work the same way. PNG cards are read from `chara` or `ccv3` text chunks.

## SRD 5.2.1

Compendium JSON lives in `src/data/srd-5.2.1/` and covers species, classes, subclasses, backgrounds, spells, equipment, feats, conditions, and monsters.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at [dndbeyond.com/srd](https://www.dndbeyond.com/srd). The SRD 5.2.1 is licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode).

## Architecture

- React, TypeScript, Tailwind CSS, and Vite
- Zustand state with a storage adapter (`IndexedDB` in the web preview, interface ready for Tauri SQLite and optional Supabase sync)
- `src-tauri/` Tauri v2 desktop shell

## License

Application code is MIT. SRD data remains CC BY 4.0 as noted above.
