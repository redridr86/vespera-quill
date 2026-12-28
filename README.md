![Vespera Quill](./public/assets/vespera-quill-banner.jpg)

# Vespera Quill — The Open, Modular AI Roleplay Studio

**v0.1.2**

Vespera Quill is a local-first roleplay studio for novel, visual novel, and messenger play. It keeps a living Story Bible, honest dice, D&D SRD 5.2.1 tools, an unlimited Library, and a connector hub for local and online models. The app runs immediately with sample data and a demo AI responder. No API key is required to start.

## Quick start from a GitHub clone

```bash
git clone https://github.com/redridr86/vespera-quill.git
cd vespera-quill
```

**Windows**

1. Install [Node.js](https://nodejs.org) if needed.
2. Double-click `install.bat` (or run it from Command Prompt). This installs dependencies, creates `library\characters`, `library\personas`, `library\images`, and `compendium-art`, tries to download the optional GitHub Release art pack, and builds the app.
3. Double-click `start-windows.bat`. The local server opens `http://127.0.0.1:4173` and writes Library items into per-item folders under `library/`.
4. Later, double-click `update.bat` to update an existing install in place. Git checkouts run `git pull`. Zip installs can overlay a new release folder with `update.bat C:\path\to\new-release`. User settings, Library characters/personas, chats, lorebooks, presets, local Compendium art, Backgrounds, maps, and the embedding model cache stay put.

**macOS / Linux**

```bash
chmod +x start.sh
./start.sh
```

`start.sh` creates the library folders, runs `npm install && npm run build` if needed, tries to download the optional compendium art pack, starts the local server with the `/api/library` and `/api/compendium-art` bridges, and opens `http://127.0.0.1:4173`.

**Developers**

```bash
npm install
npm run dev
```

`npm run dev` also mounts the `/api/library` filesystem bridge.

```bash
npm test
npm run build
npm run serve
```

### Install as a Windows desktop app (PWA)

1. Launch Vespera Quill in Edge or Chrome.
2. Use the **Install App** button in the top bar when it appears, or the install icon in the address bar.
3. Vespera Quill opens in a standalone window, like a desktop app.

The same PWA install works on macOS and Linux Chromium browsers.

Desktop packaging is also wired through Tauri v2:

```bash
npm run tauri:dev
npm run tauri:build
```

Native installers are produced by `.github/workflows/release.yml` on version tags (`v*`) or manual `workflow_dispatch`.

## v0.1.2 features

- Agent calls use larger per-agent token budgets, retry with a bigger budget when a model stops for length, and salvage truncated JSON. Lorebook Keeper drafts stay compact.
- Independent post-reply agents run in parallel with a configurable concurrency limit. The dock shows per-agent progress, and the composer stays available while agents finish.
- xAI image requests send `aspect_ratio` and the other supported Imagine parameters. Failed live image calls show an error and save nothing. Demo placeholders appear only in Demo Mode.
- Embedding model names are never taken from the API URL path. Settings can pick or type a model. If a provider has no embedding models, the app falls back to local MiniLM and labels the lexical last resort in Active Context.
- The dice referee offers a roll prompt prefilled from the sheet, then sends the honest result back to the DM. Referee instructions follow the world's DM strictness.
- 3D dice use convex polyhedron physics. The face that lands up is the recorded result.
- World Maps is an AI agent that proposes pins and notes for newly mentioned places. You approve each pin.

## v0.1.1 features

- Quest Tracker, Relationship Tracker, State tracker, Summarizer, Lorebook Keeper, CYOA Choices, and the dice referee call the configured text model (xAI grok-4.7, OpenAI-compatible, KoboldCpp, NovelAI text) with per-agent prompts, JSON validation and retry, run timing, context size, and optional model override.
- Lorebook Keeper drafts wait for approval before they are saved. CYOA keeps Edit, Reroll, Guided, and the send-or-insert setting.
- Semantic lorebook search uses a local `all-MiniLM-L6-v2` model cached under `library/embeddings/`, or a provider `/embeddings` endpoint. Keyword matching stays the default. Active Context shows semantic scores.
- Dice use three.js and cannon-es so d4–d20 and d100 tumble across the table, then move into the draggable tray.
- Headless live test: set `XAI_API_KEY` and start the server. The app reads `/api/env-connection` and the local proxy injects the key. Never commit keys.

```bash
export XAI_API_KEY=your-key
npm run build
npm run serve
```

Then open `http://127.0.0.1:4173`, turn Demo Mode off if needed, enable the agents, and send a story beat.

## v0.1.0 features

- Character greeting images appear in that card's gallery after they are saved.
- Clicking an image opens it fitted to the window. Generated images keep their positive and negative prompts, and the viewer dropdown shows both.
- Chat swipes can be deleted with a trash icon and confirm. Card greeting swipes can be hidden in a chat without deleting them from the card.
- Settings can turn off automatically opening the browser on start. The default stays on, and `update.bat` preserves the setting.
- Agents: Illustrator, Summarizer, State tracker, Dice referee, Quest Tracker, Relationship Tracker, CYOA Choices, Lorebook Keeper, and World Maps.
- D&D play: animated dice tray or physical dice entry, live sheet rolls, combat tracker, Compendium drop-in, AI DM strictness, and party control.
- Chat folders, branches, Active Context, JSONL/text/Markdown/HTML export, and a per-chat model menu.
- Optional semantic lorebook search, scene backgrounds with weather, a Backgrounds library, and a side image panel for tall Visual Novel pictures.

## v0.0.9 features

- Chat greetings render saved Library images, remote images, markdown images, HTML `<img>` tags, bare image URLs, and GIFs on every greeting swipe.
- Greeting images are sanitized to `img` with `src` / `alt` / `title`, limited to http(s), `/api/library`, and `data:image` URLs, sized to the message width, and open in the zoom viewer.
- Existing chats refresh unedited greeting swipes from the current card so images saved after the chat started still appear.

## v0.0.8 features

- Built-in Illustrator, not an add-on: a text model writes a scene prompt, then the image connection draws the picture.
- Automatic post-reply illustration with a default interval of 5 messages, plus manual Illustrate actions in Gallery and on each message.
- Optional prompt review dialog, named prompt modes (Illustration, Comic Page, Colored Manga, B&W Manga, Background, Selfie), and global plus per-chat settings.
- xAI writer and image models (`grok-4.7`, `grok-imagine-image`) and NovelAI writer/image support, including native NovelAI negatives, tag-weight preservation, and 832×1216 / 1216×832 / 1024×1024 sizes.
- Active lorebook entries reach the prompt writer. Providers without a native negative field receive an `Avoid:` clause.

## v0.0.7 features

- Creator notes live in a collapsed, sanitized panel at the bottom of the card. The header shows name, creator, and the real title only.
- Cast and Persona rows show one clamped line: D&D class and level, plus Title/comment. Importers never copy creator notes into `title`.
- Lorebooks import SillyTavern numbered-object and array entries, including `extensions` flags, and run with Marinara-style scan depth, whole words, secondary logic, budget, recursion, placement, sticky/cooldown/delay, groups, and filters.
- New chats open with the character greeting and alternate-greeting swipes. Library characters appear in the New Story / Chat wizard.

## v0.0.6 features

- Library character and persona imports now land in the live studio store, so selecting a newly imported card opens the editor instead of a blank screen.
- Cards imported in v0.0.5 rehydrate from Library metadata when opened, and the card editor always offers a Back button if a card cannot be loaded.

## v0.0.5 features

- In-app AI web search with a free DuckDuckGo + Wikipedia backend, optional Tavily / Brave / SearXNG providers, per-chat toggle, Search button, `/search`, and collapsible Sources pills.
- Character-card greeting image and GIF scan, preview, and Download to Library with local URL rewrite so remote links cannot rot.
- Per-swipe chat image binding, swipe navigation, and Copy image to another swipe.
- Dense Library thumbnail galleries for Images, Characters, and Personas.
- Marinara-style Greetings & dialogue editor, alternate-greeting import/export, and AI helper popovers.
- Chat Prompt Presets rebuilt around `marinara_preset` v1 sections, groups, variables, wrap formats, and Roleplay / Conversation / Game modes.

## v0.0.4 features

- In-place Windows updater (`update.bat`) for git and zip installs, preserving Library, chats, lorebooks, presets, and Compendium art.
- Local Text AI providers and localhost URLs can leave Demo mode without an API key. Settings includes an explicit Demo Mode toggle, and live/local failures surface the real error instead of silently falling back.
- Exact Marinara `marinara_character` / `marinara_persona` import and lossless re-export, including nested `data.data`, colors, aliases, lorebooks, and 5e sheet data.
- Marinara-style Colors editor with avatar extraction, name gradients, dialogue highlighting, and message-box colors.
- Character and persona portraits render across the studio, with a draggable avatar focal point and live Help fill via the active Text AI.
- Dedicated Lorebooks tab with multi-book stacking and SillyTavern / Marinara / CCv2-CCv3 import-export.
- Chat Presets manager with global defaults plus world/chat overrides, preserving toggles and dropdowns.
- Native React 2024-style 5e sheet with creator, level-up, importer, parchment theme, custom sheet visual, roll-to-chat modes, and fillable PDF export.
- Compendium prompt-pack cleanup for glossary titles, leftover stat-block cues, recycled templates, and holy/utility spell style tags.

## v0.0.3 features

- 1,400-entry NovelAI visual prompt pack in `src/data/compendium-prompts.json`, with shared `dark_fantasy_anime` and `fantasy_anime` style presets.
- Compendium Generate Art uses each entry’s tailored visual prompt by default, and you can still edit it, switch styles, Search Web, or Send to Lil.
- Resumable `generate-compendium-art.bat` / `.sh` pipeline that writes `1024×1024` WebP files into `compendium-art/`.
- Preinstalled WebP art loads automatically, while custom generated or uploaded covers still override it. Use **Use preinstalled art** to switch back.
- `install.bat` and `start.sh` try to download `compendium-art-pack.zip` from the latest GitHub Release and continue if no pack has been uploaded yet.

## v0.0.2 features

- Inline image generation in Novel, Visual Novel, and Messenger chats, with prompt preview, library save, and Visual Novel backdrop / portrait assignment.
- NovelAI and other image connectors use a two-column generation setup with model search, sampler defaults, style plates, and provider test images.
- Marinara-style Character and Persona card maker with Profile, Game Stats, and Ruleset Sheets.
- Create, switch, rename, and delete Novel, Visual Novel, and Messenger chats. New chats copy starting 5e sheets and Tracker Custom Fields.
- SRD 5.2.1 entries are selectable and editable, with reset, homebrew duplicate, and apply-to-sheet / inventory / spell / combat actions.
- Every chat exposes live-editable 5e sheets for the active persona and every character in the cast.

## Phase 1 features

- **3-zone workspace:** resizable Cast / Story Bible / World Packs dock, center stage, and Character Sheet / Dice / Director / Dials dock.
- **View modes:** Novel, Visual Novel, and Messenger, switchable from the top bar.
- **Library:** unlimited Characters, Personas, and Images. Items persist in IndexedDB and, when running locally, in `library/characters/<id>/`, `library/personas/<id>/`, and `library/images/<id>/`.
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
- **PWA:** installable on Windows, macOS, and Linux with a service worker and maskable icons.

## Connector hub

Text: Demo/Mock, KoboldCpp, Ollama, LM Studio, llama.cpp, NovelAI, OpenRouter, xAI (Grok), OpenAI, Anthropic, Google Gemini, DeepSeek, Groq, and any OpenAI-compatible endpoint.

Image: ComfyUI, Automatic1111 / Forge, InvokeAI, NovelAI Image, Flux, Replicate, Fal, xAI.

Video: ComfyUI Video, Runway, Kling, Luma, Fal, xAI.

Dual-model routing keeps a fast memory model for Story Bible capture and a primary creative model for prose. If no key is configured, the demo responder keeps the studio playable. Connection tests ping the selected provider. Local URLs are called directly in the browser and through a Tauri proxy on desktop.

## Marinara Engine and card migration

Use **Import Cards** or the Library tab to bring an existing library across:

1. Drop Marinara Engine character or persona files (`.json`, `.marinara`, or PNG with embedded metadata).
2. Drop standard Character Card V2 / V3 files (`chara` or `ccv3` PNG tEXt chunks, or raw JSON).
3. Review the field-mapping screen: name, description, personality, backstory, appearance, scenario, greeting, example dialogue, system prompt, and lore/worldbook entries.
4. Tweak any custom fields, then import the batch.

Embedded lorebooks become Smart-Triggered Story Bible cards. Avatars from PNG cards are preserved as portraits. Batch imports write each character or persona into its own Library folder when the local bridge is running.

## Storage

The web preview persists campaign state and Library blobs to IndexedDB, with no 5MB `localStorage` cap for portraits, personas, or high-res images. When launched with `start-windows.bat`, `start.sh`, `npm run dev`, or `npm run serve`, Library creates, imports, edits, and deletes also read and write `library/` folders. If the app is opened as static files, the Library falls back to IndexedDB.

## Compendium art pack

1. Edit prompts or style headers in `src/data/compendium-prompts.json` if you want.
2. Set `NOVELAI_API_KEY`, put the key in `.env.local`, or paste it when `generate-compendium-art.bat` asks.
3. Run `generate-compendium-art.bat` on Windows or `./generate-compendium-art.sh` on macOS/Linux.
4. Useful flags: `--category monsters`, `--limit 10`, `--dry-run`, `--overwrite`, `--model nai-diffusion-5-full`, `--steps 28`.
5. Pack a release asset with `npm run art:pack`, then upload `compendium-art-pack.zip` to GitHub Releases as `compendium-art-pack.zip`.

`install.bat` looks for `https://github.com/redridr86/vespera-quill/releases/latest/download/compendium-art-pack.zip` and skips the download if the release is missing.

## SRD attribution

See [NOTICE-SRD.md](./NOTICE-SRD.md). This work includes material from the System Reference Document 5.2.1 by Wizards of the Coast LLC, licensed under CC BY 4.0.

## Character sheet attribution

The native React 5e character sheet is modeled after [Majsnic/OneDnD-Character-sheet](https://github.com/Majsnic/OneDnD-Character-sheet), used under the MIT License.

## Marinara Engine attribution

Lorebook, greeting, creator-notes, and new-chat behavior in v0.0.7 is modeled on [Marinara Engine](https://github.com/Pasta-Devs/Marinara-Engine) v2.5.4. Illustrator behavior in v0.0.8 is modeled on Marinara Engine's Illustrator agent v1.0.4. Marinara Engine is licensed under AGPLv3; Vespera Quill reimplements the observed behavior in original MIT-licensed code and does not copy Marinara source.

## License

Application code is MIT licensed. SRD content remains CC BY 4.0. The OneDnD character sheet reference is MIT licensed; see LICENSE.
