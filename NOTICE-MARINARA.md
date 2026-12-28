# Marinara Engine attribution

Vespera Quill v0.0.7 models lorebook import and activation, creator-notes presentation, greeting swipes, and new-chat setup on Marinara Engine v2.5.4 (commit `c917bd8`, https://github.com/Pasta-Devs/Marinara-Engine).

Vespera Quill v0.0.8 models the built-in Illustrator feature on Marinara Engine's Illustrator agent v1.0.4, including the two-stage prompt-writer and image pipeline, prompt modes, review dialog, and gallery illustration flow observed in Marinara Engine v2.5.4.

Vespera Quill v0.1.0 models CYOA choice buttons, Quest and Relationship trackers, Lorebook Keeper drafts, World Maps, chat branching, chat folders, Active Context, chat export, per-chat model switching, and scene backgrounds with weather on Marinara Engine v2.5.4. Those behaviors were reimplemented in original MIT code.

Vespera Quill v0.1.1 replaces the v0.1.0 tracker stand-ins with AI agents whose public behavior follows Marinara Engine's Quest Tracker, Relationship Tracker, World State / State tracker, Summarizer, Lorebook Keeper, and CYOA Choices (including Edit, Reroll, Guided, and insert-versus-send). The prompts, JSON contracts, and runtime are original MIT code. Marinara Engine remains AGPLv3; no Marinara source or prompt-template text is copied.

Vespera Quill v0.1.2 keeps those Marinara-inspired agent behaviors and adds original runtime work: larger per-agent token budgets, truncated-JSON salvage, parallel agent scheduling, a dice-referee roll prompt, convex 3D dice, and World Maps pin proposals. No Marinara source is copied.

Marinara Engine source is licensed under the GNU Affero General Public License v3. Vespera Quill does not vendor or copy Marinara source files or prompt-template text. The matching behavior was reimplemented for this MIT-licensed project.

SillyTavern World Info field names and numeric selective-logic values are interoperability conventions used by both engines.
