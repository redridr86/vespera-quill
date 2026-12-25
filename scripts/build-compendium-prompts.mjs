#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const srdDir = path.join(root, 'src/data/srd-5.2.1')
const outFile = path.join(root, 'src/data/compendium-prompts.json')

export const STYLE_PRESETS = {
  dark_fantasy_anime: {
    label: 'Dark Fantasy Anime',
    prompt:
      'dramatic dark fantasy anime key visual, moody chiaroscuro lighting, rich ink linework, atmospheric shadows, gothic/eldritch fantasy aesthetic, masterpiece illustration, no text, no watermark',
    negativePrompt:
      'lowres, bad anatomy, bad hands, text, letters, words, title, caption, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, jpeg artifacts, signature, watermark, username, blurry, UI, stat block, dice, numbers, logo, frame, border text',
  },
  fantasy_anime: {
    label: 'Fantasy Anime',
    prompt:
      'vibrant high-fantasy anime illustration, crisp cel-shaded painterly finish, luminous magical lighting, evocative fantasy worldbuilding, masterpiece key visual, no text, no watermark',
    negativePrompt:
      'lowres, bad anatomy, bad hands, text, letters, words, title, caption, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, jpeg artifacts, signature, watermark, username, blurry, UI, stat block, dice, numbers, logo, frame, border text',
  },
}

const COLLECTIONS = [
  ['backgrounds', 'backgrounds'],
  ['classes', 'classes'],
  ['subclasses', 'subclasses'],
  ['species', 'species'],
  ['monsters', 'monsters'],
  ['spells', 'spells'],
  ['magicItems', 'magic-items'],
  ['equipment', 'equipment'],
  ['feats', 'feats'],
  ['conditions', 'conditions'],
  ['rules', 'rules'],
  ['glossary', 'glossary'],
]

const DISPLAY_NAMES = {
  'spells-the-staff-has-10-charges-while-holding-the': 'Staff of Frost Spell Table',
  'when-you-are-hit-by-an-attack-while-holding-the': 'Quarterstaff of the Acrobat Parry',
  'when-you-hit-a-fiend-or-an-undead-with-this-magic': 'Mace of Disruption Radiance',
  'when-you-hit-with-an-attack-roll-using-this-magic': 'Frost Brand',
}

const DARK_CONDITIONS = new Set([
  'blinded',
  'exhaustion',
  'frightened',
  'incapacitated',
  'paralyzed',
  'petrified',
  'poisoned',
  'stunned',
  'unconscious',
])

const BENIGN_NECROMANCY = new Set([
  'spare-the-dying',
  'gentle-repose',
  'raise-dead',
  'resurrection',
  'true-resurrection',
  'revivify',
  'reincarnate',
])

const DARK_SPELLS = new Set([
  'animate-dead',
  'bestow-curse',
  'black-tentacles',
  'blight',
  'chill-touch',
  'circle-of-death',
  'cloudkill',
  'contagion',
  'create-undead',
  'darkness',
  'eldritch-blast',
  'eyebite',
  'false-life',
  'fear',
  'finger-of-death',
  'harm',
  'hellish-rebuke',
  'hex',
  'inflict-wounds',
  'magic-jar',
  'phantasmal-killer',
  'poison-spray',
  'power-word-kill',
  'ray-of-enfeeblement',
  'ray-of-sickness',
  'speak-with-dead',
  'stinking-cloud',
  'vampiric-touch',
  'weird',
])

const DARK_ITEMS = new Set([
  'armor-of-vulnerability',
  'bag-of-devouring',
  'berserker-axe',
  'dagger-of-venom',
  'demon-armor',
  'efreeti-bottle',
  'mace-of-terror',
  'mysterious-deck',
  'nine-lives-stealer',
  'pipes-of-haunting',
  'potion-of-poison',
  'rod-of-lordly-might',
  'sphere-of-annihilation',
  'staff-of-withering',
  'talisman-of-ultimate-evil',
  'wand-of-fear',
  'wand-of-paralysis',
])

const ICONIC = {
  'classes:barbarian':
    'A fierce barbarian champion mid-charge, wild braided hair whipping in the wind, fur-trimmed hide armor over scarred muscle, a massive greataxe raised overhead, war paint across the cheeks, primal rage glowing in the eyes, rocky highland battlefield with storm clouds and distant clan banners, dynamic low-angle action composition',
  'classes:bard':
    'A charismatic bard on a moonlit tavern stage, embroidered traveling coat and feathered cap, lute cradled against the chest, one hand casting a ribbon of golden song-magic, confident smile, candlelit hall with dancing patrons and floating musical motes, three-quarter heroic portrait',
  'classes:cleric':
    'A devoted cleric in polished ceremonial plate and a sunburst holy symbol, white-and-gold vestments, one palm raised as radiant healing light pours downward, calm resolute expression, cathedral nave with stained glass and drifting incense, centered sacred key visual',
  'classes:druid':
    'A wild druid with leaf-woven hair and bark-textured robes, wooden staff sprouting living vines, a hawk circling overhead, bare feet on mossy roots, ancient grove with towering trees, fireflies, and a circle of standing stones, serene full-body composition',
  'classes:fighter':
    'A disciplined fighter in battle-worn plate and a kite shield, longsword held in a ready guard, short practical hair, focused eyes, muddy tournament yard with banners and weapon racks, strong three-quarter stance, heroic key visual',
  'classes:monk':
    'A serene monk in layered saffron-and-indigo robes, prayer beads at the wrist, balanced on one foot atop a temple stair, open-palm martial stance with faint ki light tracing the limbs, mountain monastery at dawn, mist and cherry petals, elegant full-body pose',
  'classes:paladin':
    'A radiant paladin in gleaming plate chased with sacred filigree, kite shield bearing a sun crest, longsword blazing with holy light, cape snapping in a divine wind, ruined chapel battlefield with golden rays breaking storm clouds, noble low-angle composition',
  'classes:ranger':
    'A keen-eyed ranger in forest leathers and a hooded cloak, longbow drawn with a glowing arrow, wolf companion at the heel, quiver of fletched arrows, misty pine ridge overlooking a river valley, tracking pose, adventurous wilderness key visual',
  'classes:rogue':
    'A nimble rogue crouched on a rain-slick rooftop, dark leather armor and a half-mask, twin daggers catching lantern light, lockpicks at the belt, thieves-guild cityscape of chimneys and hanging signs, sly sidelong glance, cinematic night composition',
  'classes:sorcerer':
    'A sorcerer whose veins glow with innate magic, ornate coat over traveling clothes, both hands wreathed in spiraling arcane fire and frost, hair lifted by raw power, shattered courtyard with floating debris, intense close three-quarter portrait',
  'classes:warlock':
    'A warlock bound to a distant patron, dark elegant coat with occult embroidery, pact tome chained at the hip, one hand offering a swirling violet eldritch sigil, otherworldly eyes, candlelit sanctum with hanging charms and a starless window, mysterious three-quarter portrait',
  'classes:wizard':
    'A scholarly wizard in deep blue robes lined with silver constellations, tall staff crowned with a crystal, spellbook open and pages lifting, geometric glyphs orbiting the free hand, tower library with floating candles and star charts, classic arcane key visual',

  'subclasses:champion':
    'A Champion fighter, peak athlete in gleaming half-plate, two-handed sword mid critical swing, sweat and grit, arena dust exploding around the boots, roaring crowd banners blurred behind, triumphant action composition',
  'subclasses:circle-of-the-land':
    'A Circle of the Land druid whose cloak shifts with terrain, one side autumn forest and the other desert gold, staff planted in mixed soil of moss and sand, standing stones of many biomes behind, grounded mystical portrait',
  'subclasses:college-of-lore':
    'A College of Lore bard surrounded by floating story-scrolls and whispered legends, ink-stained gloves, violin and satchel of maps, grand archive hall with towering shelves, curious bright eyes, storytelling key visual',
  'subclasses:draconic-sorcery':
    'A Draconic Sorcery sorcerer with faint scales along the cheekbones and slit pupils, dragon-wing aura of colored energy, clawed gauntlets, volcanic cliff and distant dragon silhouette, proud draconic stance',
  'subclasses:evoker':
    'An Evoker wizard sculpting a controlled sphere of fire between careful hands, protective wards circling allies as faint rings, scorched practice yard, intense concentration, explosive magical key visual',
  'subclasses:fiend-patron':
    'A Fiend Patron warlock sealing a pact, elegant dark attire with ember-red lining, a horned shadow looming behind without fully revealing the patron, infernal contract glowing, obsidian hall, tense occult portrait',
  'subclasses:hunter':
    'A Hunter ranger kneeling over tracks, specialized arrows fanned in the hand, trophy cloak of monster hide, dense woodland ambush light, focused predator gaze, tactical wilderness composition',
  'subclasses:life-domain':
    'A Life Domain cleric pouring golden restoration light over a fallen ally, white vestments and a blooming holy symbol, gentle determined face, battlefield triage under dawn sun, compassionate sacred scene',
  'subclasses:oath-of-devotion':
    'An Oath of Devotion paladin kneeling to renew a vow, sword planted point-down, white cloak and polished armor, chapel candles and a shaft of holy light, solemn noble composition',
  'subclasses:path-of-the-berserker':
    'A Path of the Berserker barbarian in a frenzy, dual axes, torn furs, bloodless battle fury in the eyes, shattered shields at the feet, storm-lashed ridge, wild unstoppable action shot',
  'subclasses:thief':
    'A Thief rogue mid-heist, climbing gloves, satchel of stolen relics, one hand catching a falling gem, museum skylight and rope descent, agile acrobatic composition',
  'subclasses:warrior-of-the-open-hand':
    'A Warrior of the Open Hand monk delivering an open-palm strike that ripples the air, bare feet, wrapped fists, dojo courtyard with falling leaves, precise martial key visual',

  'species:dragonborn':
    'A proud dragonborn adventurer with polished scales, draconic snout and swept horns, breath-weapon glow gathering in the throat, ornate scale-mail, clan tattoos, mountain hold backdrop, noble three-quarter portrait',
  'species:dwarf':
    'A stout dwarf artisan-warrior with a braided beard clasped in metal rings, heavy plate and a rune-etched hammer, gemstone lantern light, underground hall of carved pillars, sturdy heroic portrait',
  'species:elf':
    'An elegant elf with long ears and luminous eyes, flowing layered robes over light armor, slender longbow, moonlit forest canopy and silver leaves, graceful poised portrait',
  'species:gnome':
    'A bright-eyed gnome inventor-mage, colorful layered clothes, oversized goggles pushed up, tiny clockwork familiar on the shoulder, cluttered whimsical workshop, cheerful close portrait',
  'species:goliath':
    'A towering goliath with stone-like skin markings, mountain furs and climbing harness, massive frame against snowy peaks, calm endurance in the expression, epic scale portrait',
  'species:halfling':
    'A cheerful halfling traveler with curly hair and bare feet, patched cloak and a short sword, lucky charm necklace, rolling green hills and a round-door cottage, warm adventurous portrait',
  'species:human':
    'A versatile human adventurer in mixed travel gear, determined expression, sword and satchel, crossroads town at golden hour, grounded heroic portrait representing countless cultures',
  'species:orc':
    'A powerful orc warrior with prominent tusks and ritual scars, hide-and-iron armor, greataxe resting on the shoulder, windswept steppe camp, fierce dignified portrait',
  'species:tiefling':
    'A striking tiefling with curved horns, a tapering tail, and ember-colored eyes, stylish dark coat with gold trim, faint infernal freckles, lantern-lit city street, charismatic mysterious portrait',

  'backgrounds:acolyte':
    'A young acolyte in simple temple robes carrying a prayer book and holy symbol, candlelit shrine, incense smoke, humble devoted expression, quiet sacred interior',
  'backgrounds:criminal':
    'A streetwise criminal contact in a hooded cloak, coded letter and lockpicks, rain-dark alley with wanted posters blurred beyond reading, wary glance over the shoulder, noir fantasy composition',
  'backgrounds:sage':
    'A sage researcher buried in maps and star charts, ink-stained fingers, spectacles, towering library stacks and a brass orrery, thoughtful scholarly portrait',
  'backgrounds:soldier':
    'A veteran soldier in campaign armor with a unit cloak, spear and shield, muddy camp with cookfires and stacked pikes, steady watchful stance, grounded military portrait',

  'monsters:aboleth':
    'An ancient aboleth rising from black subterranean water, vast eel-like body plated in mucus-slick scales, three vertical eyes glowing with alien intellect, four lashing tentacles, ruined cyclopean pillars half-drowned, telepathic ripples distorting the air, oppressive Far Realm atmosphere',
  'monsters:air-elemental':
    'A living air elemental, a towering cyclone of translucent wind and storm-silk ribbons, faint humanoid suggestion in the vortex, debris and leaves spiraling, open sky over shattered cliffs, dynamic elemental key visual',
  'monsters:balor':
    'A balor demon of living flame and shadow, enormous bat wings, whip of fire and lightning sword, molten cracks across obsidian hide, abyss-lit battlefield, overwhelming fiendish presence',
  'monsters:black-dragons':
    'A black dragon coiled in a swamp ruin, glossy acid-pitted scales, swept horns and a skull-like face, venom dripping from the jaws, dead trees and green fog, menacing low-angle dragon portrait',
  'monsters:chuul':
    'A chuul aberration, lobster-like chitin shell, four clawed arms and paralyzing tentacles around a circular maw, dripping from a flooded temple pool, cold alien menace',
  'monsters:cloaker':
    'A cloaker unfurling like a living manta of shadow-leather, pale underside with a fanged maw and red eyes, clinging to a cavern ceiling, dungeon gloom',
  'monsters:couatl':
    'A couatl, winged feathered serpent of iridescent plumage and gold scales, gentle radiant eyes, jungle temple sky, celestial guardian composition',
  'monsters:deva':
    'A deva angel in silvered robes and vast white wings, gentle stern face, mace of light, clouds and cathedral spires, celestial key visual',
  'monsters:gelatinous-cube':
    'A gelatinous cube filling a dungeon corridor, nearly transparent jelly with suspended bones, coins, and a half-dissolved shield, torchlight refracting through the mass, uncanny dungeon horror',
  'monsters:goblins':
    'A pack of goblins with sharp ears, yellow eyes, patchwork leather and crude blades, sneaky grins, torchlit cave mouth, mischievous dark fantasy group portrait',
  'monsters:lich':
    'A lich in rotting royal robes, skeletal face with pinprick soul-lights in the sockets, phylactery glow at the throat, staff of bone and crystal, throne of a ruined necropolis, cold undead majesty',
  'monsters:mimic':
    'A mimic revealing its true form as a treasure chest splits into a toothy maw and sticky pseudopods, dungeon vault, startled torchlight, classic trap-monster horror',
  'monsters:owlbear':
    'An owlbear rearing in a moonlit forest, bear bulk with an owl head, hooked beak and round furious eyes, feathers and fur mixed, broken branches, wild monstrous portrait',
  'monsters:red-dragons':
    'An ancient red dragon perched on a mountain of gold, crimson scales like furnace plates, vast wings blotting the sky, smoke curling from the nostrils, volcanic cavern throne, apocalyptic dragon key visual',
  'monsters:tarrasque':
    'The tarrasque, a gargantuan living siege-beast with a spiked carapace, countless horns, and city-crushing claws, ruined battlements under its feet, dust storm and fleeing banners, overwhelming kaiju-scale composition',
  'monsters:vampires':
    'A vampire aristocrat in a high-collared black coat, pale elegant features, crimson eyes, one hand offering a goblet, gothic castle balcony under a swollen moon, seductive undead menace',
  'monsters:mind-flayer':
    'A mind flayer with a glistening octopus head, four facial tentacles, pupil-less pale eyes, flowing dark robes, psionic rings distorting the air, alien colony gloom',
  'monsters:beholder':
    'A beholder-like aberration, a floating orb of armored flesh with a central eye and writhing eyestalks, cavern of carved stone faces, eldritch gaze beams, surreal horror portrait',
  'monsters:kraken':
    'A kraken erupting from a storm sea, titanic tentacles crushing a galleon, barnacled hide and a baleful eye, lightning and spray, oceanic apocalypse composition',
  'monsters:medusa':
    'A medusa with living serpent hair, scaled shoulders, a veiled gaze, petrified statues of adventurers in a ruined temple, tragic monstrous beauty',
  'monsters:unicorn':
    'A unicorn in a sacred grove, pearl-white coat, spiraled horn glowing softly, mane like moonlight, flowers blooming at its hooves, serene celestial beast portrait',
  'monsters:solar':
    'A solar angel in radiant armor, four shining wings, bow of sunlight, sky citadel and dawn clouds, awe-inspiring celestial champion',
  'monsters:pit-fiend':
    'A pit fiend devil, towering crimson fiend with vast wings, flaming mace, iron crown, infernal citadel of brass and fire, tyrannical hellish portrait',
  'monsters:ghost':
    'A ghost drifting through a ruined hall, translucent period clothing, hollow sorrowful face, cold blue light and floating dust, haunting undead presence',
  'monsters:skeletons':
    'Animated skeletons in rusted mail, empty sockets lit by necromantic sparks, broken weapons, crypt fog, rattling undead advance',
  'monsters:zombies':
    'Shambling zombies with torn burial clothes, pallid flesh, grasping hands, graveyard mist and crooked stones, relentless undead horde',
  'monsters:fire-elemental':
    'A fire elemental, a roaring humanoid of living flame and ember veins, heat shimmer, scorched stone circle, intense elemental action',
  'monsters:earth-elemental':
    'An earth elemental of stacked boulders and crystal seams, massive fists, cracked canyon floor, slow unstoppable elemental might',
  'monsters:water-elemental':
    'A water elemental, a surging humanoid wave with foam crest and deep blue core, flooded shrine, crashing elemental motion',
  'monsters:green-hag':
    'A green hag with swamp-weed hair, clawed hands, tattered shawl, bubbling cauldron and hanging charms, wicked grin, bog cottage horror',
  'monsters:night-hag':
    'A night hag in a soul-bag cloak, elongated features, nightmare steed silhouette, moonless moor, dream-invasion horror',
  'monsters:otyugh':
    'An otyugh in a refuse pit, bloated body, three tentacles, stalked eyes and a toothy maw, dungeon waste horror',
  'monsters:roper':
    'A roper disguised as a stalagmite, rocky hide splitting to reveal a fanged maw and grasping tendrils, cavern ambush',
  'monsters:purple-worm':
    'A purple worm bursting from desert stone, segmented violet hide, circular lamprey maw, sand geyser, subterranean kaiju',
  'monsters:hydra':
    'A hydra with many serpent heads, swamp water exploding around the necks, regenerating stumps steaming, mythic monster battle',
  'monsters:chimera':
    'A chimera with lion, goat, and dragon heads, mismatched wings, rocky nest of bones, chaotic monstrous silhouette',
  'monsters:manticore':
    'A manticore with a lion body, humanoid face, bat wings, and a tail of iron spikes, cliffside hunt, savage monster portrait',
  'monsters:griffon':
    'A griffon with eagle head and lion body, gold-brown plumage, wings spread on a mountain aerie, noble beast portrait',
  'monsters:pegasus':
    'A pegasus in flight, white coat and feathered wings, dawn clouds, graceful celestial steed',
  'monsters:treant':
    'A treant, walking oak with a bearded face in the bark, root feet, forest canopy, ancient plant guardian',
  'monsters:dryad':
    'A dryad stepping from an oak, bark-smooth skin, leaf hair, gentle wild eyes, sun-dappled grove',
  'monsters:sprite':
    'A tiny sprite with dragonfly wings, leaf clothing, mischievous glow, oversized flowers, fey sparkle',
  'monsters:satyr':
    'A satyr with goat legs, curling horns, pan pipes, revel cloak, twilight woodland feast',
  'monsters:djinni':
    'A djinni of air and storm-silk, towering elegant form, swirling lower body of cloud, brass lamp glow, sky palace',
  'monsters:efreeti':
    'An efreeti of brass and flame, towering muscular genie, smoke beard, molten jewelry, City of Brass glow',
  'monsters:salamander':
    'A salamander elemental, humanoid torso over a serpent of living magma, spear of fire, volcanic forge',
  'monsters:azer-sentinel':
    'An azer sentinel of brass skin and flame hair, bronze armor, forge hammer, elemental smithy',
  'monsters:clay-golem':
    'A clay golem, hulking unfinished statue of wet earth, glowing rune on the brow, temple vault',
  'monsters:flesh-golem':
    'A flesh golem of stitched limbs, heavy brow, iron collar, lightning-lit laboratory, tragic construct horror',
  'monsters:iron-golem':
    'An iron golem, massive riveted metal giant, furnace glow in the chest, castle gate guardian',
  'monsters:stone-golem':
    'A stone golem carved as a temple sentinel, cracked granite body, slow crushing stride, ancient hall',
  'monsters:shield-guardian':
    'A shield guardian construct, stone-and-metal protector with a control amulet glow, loyal stance beside an empty master’s chair',
  'monsters:animated-objects':
    'Animated objects in a wizard’s hall, flying swords, a marching rug, and a leaping candelabra, chaotic magical mischief',
  'monsters:awakened-plants':
    'Awakened plants, a walking shrub and vine-limbed tree with simple carved faces, overgrown garden, gentle uncanny life',
  'monsters:fungi':
    'Monstrous fungi, towering mushrooms with spore clouds and grasping mycelium, bioluminescent cavern',
  'monsters:black-pudding':
    'A black pudding, glossy tar-like ooze dissolving stone, dungeon corridor, corrosive horror',
  'monsters:gray-ooze':
    'A gray ooze indistinguishable from wet stone until a pseudopod rises, dungeon floor trap, quiet horror',
  'monsters:ochre-jelly':
    'An ochre jelly, translucent amber ooze climbing a wall, trapped coins inside, dungeon seep',
  'monsters:gibbering-mouther':
    'A gibbering mouther, amorphous flesh with countless mouths and eyes, whispering cavern, body-horror aberration',
  'monsters:darkmantle':
    'A darkmantle clinging like a living cloak of shadow, tentacles dangling, cave ceiling ambush',
  'monsters:grick':
    'A grick, wormlike body with a beak and four tentacles, rocky burrow, sudden predator strike',
  'monsters:phase-spider':
    'A phase spider flickering between planes, translucent legs, ethereal web, dungeon blink-horror',
  'monsters:ettercap':
    'An ettercap, spider-humanoid with spinnerets and web-wrapped prey, silk-choked forest',
  'monsters:drider':
    'A drider, drow torso fused to a giant spider body, twin blades, underdark silk cathedral',
  'monsters:spirit-naga':
    'A spirit naga, humanoid face on a serpent body, dark magic glow, ruined temple coils',
  'monsters:guardian-naga':
    'A guardian naga, serene humanoid face, jeweled serpent coils, sacred vault protector',
  'monsters:lamia':
    'A lamia with a regal humanoid upper body and lion lower body, desert ruins, predatory elegance',
  'monsters:harpy':
    'A harpy with a woman’s face, vulture wings, and talons, cliff nest, storm wind, cruel song',
  'monsters:basilisk':
    'A basilisk, eight-legged reptile with a petrifying stare, cracked statues nearby, rocky waste',
  'monsters:cockatrice':
    'A cockatrice, rooster-serpent hybrid with a petrifying peck, farmyard ruin, uncanny monster',
  'monsters:gorgon':
    'A gorgon, iron-plated bull exhaling petrifying vapor, statues of warriors, forge-smoke field',
  'monsters:bulette':
    'A bulette, land shark bursting from soil, armored hide, farmland upheaval, charging monster',
  'monsters:ankheg':
    'An ankheg, giant burrowing insect with acid mandibles, cracked farmland, ambush from below',
  'monsters:umber-hulk':
    'A hulking insectoid tunneler with mandibles and confusing gaze, freshly carved tunnel, underdark laborer-horror',
  'monsters:mind-flayers':
    'Mind flayers in a colony, tentacled faces, psionic robes, elder brain glow in the distance, alien horror tableau',
  'monsters:illithid':
    'An illithid, glistening cephalopod head, four tentacles, levitating slightly, psionic distortion, underdark gloom',
  'monsters:doppelganger':
    'A doppelganger mid-shift, features melting between two faces, gray skin, mirror-lined chamber, identity horror',
  'monsters:oni':
    'An oni, blue-skinned ogre mage with horns, tiger-hide robe, iron club, night raid on a village gate',
  'monsters:ogre':
    'An ogre brute with a tree-trunk club, hide armor, broken cart, roadside ambush, brutish menace',
  'monsters:troll':
    'A troll with rubbery green hide, long arms, regenerating wounds steaming, bridge lair, ravenous posture',
  'monsters:ettin':
    'An ettin with two arguing heads, mismatched armor, twin clubs, rocky hill fort',
  'monsters:hill-giant':
    'A hill giant, huge crude figure in skins, sack of stolen livestock, rolling hills, lumbering might',
  'monsters:stone-giant':
    'A stone giant, gray skin like granite, hide tunic, hurling a boulder from a mountain ledge',
  'monsters:frost-giant':
    'A frost giant in furs and ice-rimed mail, greataxe, blizzard peak, frozen breath',
  'monsters:fire-giant':
    'A fire giant smith in blackened plate, molten hammer, volcanic forge, towering industrial might',
  'monsters:cloud-giant':
    'A cloud giant in flowing sky-robes, castle among clouds, elegant enormous silhouette',
  'monsters:storm-giant':
    'A storm giant with sea-green skin, coral ornaments, lightning in the fist, tempest coast',
  'monsters:cyclops':
    'A one-eyed giant herder with a massive club, rocky isle, crude strength',
  'monsters:minotaur-of-baphomet':
    'A minotaur of Baphomet, bull head, labyrinth axe, blood-red ritual markings, maze of black stone',
  'monsters:gnoll-warrior':
    'A gnoll warrior, hyena head, scavenged armor, spear, laughing pack on a savanna ridge',
  'monsters:hobgoblins':
    'Hobgoblin soldiers in disciplined ranks, iron helms, polearms, war camp banners, martial menace',
  'monsters:bugbears':
    'Bugbears, hulking goblinoids with morningstars, ambush in a ruined farmhouse, brutal stealth',
  'monsters:kobold-warrior':
    'A kobold warrior, small draconic reptilian, trap kit and spear, candlelit mine, scrappy defiance',
  'monsters:lizardfolk':
    'Lizardfolk warriors with bone jewelry, swamp spears, reed village, cold reptilian eyes',
  'monsters:sahuagin-warrior':
    'A sahuagin warrior, shark-like head, coral armor, trident, underwater ruin raid',
  'monsters:merrow':
    'A merrow, monstrous merfolk with a harpoon, kelp hair, drowned coastline',
  'monsters:merfolk-skirmisher':
    'A merfolk skirmisher with iridescent scales, coral spear, sunlit reef city, agile aquatic warrior',
  'monsters:kuo-toa':
    'A kuo-toa, fish-headed humanoid with bulging eyes, crude idol, flooded underdark shrine',
  'monsters:grimlock':
    'A grimlock, eyeless underdark hunter, stone blade, pale skin, echoing cavern',
  'monsters:troglodyte':
    'A troglodyte, reptilian cave dweller with stench haze, stone club, dripping tunnels',
  'monsters:yuan-ti':
    'A yuan-ti, serpent-human hybrid with scaled elegance, ritual dagger, jungle ziggurat',
  'monsters:yuan-ti-abomination':
    'A yuan-ti abomination, fully serpentine lower body, humanoid arms, temple of scales',
  'monsters:naga':
    'A naga coiled around a treasure dais, jeweled hood, hypnotic eyes, ancient vault',
  'monsters:rakshasa':
    'A rakshasa, tiger-headed fiend in royal silks, backwards hands, palace of illusions, smiling menace',
  'monsters:succubus':
    'A succubus with bat wings and a charming smile, elegant dark gown, moonlit balcony, dangerous allure',
  'monsters:incubus':
    'An incubus with dark wings and a disarming smile, tailored night attire, candlelit chamber, fiendish charm',
  'monsters:imp':
    'An imp, tiny red fiend with bat wings and a barbed tail, perched on a wizard’s skull, mischievous malice',
  'monsters:quasit':
    'A quasit, tiny clawed demon with a wicked grin, perched on a bubbling cauldron, chaotic familiar',
  'monsters:dretch':
    'A dretch, squat pale demon with a slack jaw, abyss muck, pathetic yet vicious fiend',
  'monsters:hezrou':
    'A hezrou, toadlike demon with a huge maw, swamp of the abyss, hulking fiend',
  'monsters:vrock':
    'A vrock, vulture demon with spore clouds, ruined battlefield, screeching wings',
  'monsters:glabrezu':
    'A glabrezu, four-armed demon with pincers and a canine face, ruined city, brutal cunning',
  'monsters:nalfeshnee':
    'A nalfeshnee, boar-headed demon with tiny wings, judging dais of the abyss, grotesque authority',
  'monsters:marilith':
    'A marilith, six-armed serpent demon wielding many blades, battlefield whirlwind, elegant slaughter',
  'monsters:barbed-devil':
    'A barbed devil, green hide covered in spines, hellfire spear, iron fortress of the hells',
  'monsters:bearded-devil':
    'A bearded devil with a saw-toothed glaive, infernal beard of tendrils, hellish barracks',
  'monsters:bone-devil':
    'A bone devil, skeletal fiend with a stinger tail, bone hook, ossuary of the hells',
  'monsters:chain-devil':
    'A chain devil wrapped in animated chains and hooks, torture vault, clattering menace',
  'monsters:horned-devil':
    'A horned devil with a forked tail and infernal spear, flying over a hellscape of iron',
  'monsters:ice-devil':
    'An ice devil, insectile fiend of frozen hell, spear of ice, blue-white infernal cold',
  'monsters:erinyes':
    'An erinyes, fallen angel devil with black wings and a flaming sword, storm sky, vengeful beauty',
  'monsters:lemure':
    'A lemure, melted soul-blob of the hells, barely humanoid, river of lost faces',
  'monsters:hell-hound':
    'A hell hound, black canine with fire in the jaws, smoke mane, infernal hunt',
  'monsters:nightmare':
    'A nightmare steed, black horse with flaming mane and hooves, smoke trail, night sky gallop',
  'monsters:shadow':
    'A living shadow, two-dimensional undead silhouette peeling off a wall, cold dread, dungeon dark',
  'monsters:specter':
    'A specter, tattered ghost with a life-draining touch, ruined chapel, cold blue hunger',
  'monsters:wraith':
    'A wraith, crowned shadow of a fallen king, necrotic aura, throne room ruin',
  'monsters:wight':
    'A wight in ancient armor, glowing eyes, barrow mound, life-draining undead lord',
  'monsters:ghoul':
    'A ghoul, emaciated undead with grave dirt and claws, crypt feast, feral hunger',
  'monsters:ghast':
    'A ghast, more cunning ghoul with a stench aura, noble rags, catacomb court',
  'monsters:mummies':
    'Mummies wrapped in funerary linen, gold death masks, desert tomb, cursed procession',
  'monsters:will-o-wisp':
    'A will-o’-wisp, hovering orb of hungry light over a marsh, drowned path, deceptive glow',
  'monsters:banshee':
    'A banshee, wailing spirit in tattered gown, ruined keep, sonic grief made visible',
  'monsters:death-knight':
    'A death knight in blackened plate, burning eyes, cursed sword, ruined chapel of a broken oath',
  'monsters:death-dog':
    'A death dog, two-headed hound with diseased jaws, graveyard path, savage undead beast',
  'monsters:flameskull':
    'A flameskull, floating human skull wreathed in green fire, spell sparks, wizard tomb',
  'monsters:demilich':
    'A demilich, jeweled skull hovering with soul gems in the sockets, dust of ages, ultimate undead relic',
  'monsters:dracolich':
    'A dracolich, skeletal dragon with necrotic fire in the ribcage, ruined hoard, undead wyrm majesty',
  'monsters:vampire-spawn':
    'Vampire spawn, pale hunters in torn finery, red eyes, crypt stairs, pack of lesser undead',
  'monsters:werewolf':
    'A werewolf mid-transformation, torn clothes, wolf head and clawed hands, full moon forest',
  'monsters:werebear':
    'A werebear, massive bear-human hybrid, forest guardian fury, moonlight clearing',
  'monsters:wereboar':
    'A wereboar, tusked hybrid charging through underbrush, broken fence, savage curse',
  'monsters:wererat':
    'A wererat, rat-human hybrid with a dagger, sewer lantern, cunning curse',
  'monsters:weretiger':
    'A weretiger, striped hybrid with feline grace, jungle night, predatory curse',
  'monsters:worg':
    'A worg, oversized evil wolf with intelligent eyes, goblin saddle, night hunt',
  'monsters:winter-wolf':
    'A winter wolf, frost-white fur and ice breath, snowfield, cold pack hunter',
  'monsters:dire-wolf':
    'A dire wolf, huge gray wolf with scarred muzzle, pine forest, primal predator',
  'monsters:owlbear-cub':
    'A young owlbear, fluffy feathers and oversized paws, forest den, dangerous cuteness',
  'monsters:axe-beak':
    'An axe beak, giant flightless bird with a hatchet-like beak, grassland sprint',
  'monsters:hippogriff':
    'A hippogriff, eagle forequarters and horse hindquarters, cliff nest, proud hybrid beast',
  'monsters:roc':
    'A roc, titanic bird of prey blotting the sun, mountain nest of shipwrecks, sky kaiju',
  'monsters:wyvern':
    'A wyvern, two-legged dragon with a venomous tail stinger, cliff dive, savage lesser dragon',
  'monsters:dragon-turtle':
    'A dragon turtle, island-sized shell and draconic head, steaming breath, ocean surface',
  'monsters:behir':
    'A behir, serpentine many-legged storm beast, lightning in the jaws, mountain cave',
  'monsters:remorhaz':
    'A remorhaz, arctic insectoid horror with heated dorsal plates, ice tunnel melt',
  'monsters:purple-worm-young':
    'A young purple worm, smaller segmented burrower, desert sinkhole, hungry maw',
  'monsters:xorn':
    'A xorn, three-armed earth elemental with a top-facing mouth, gem-strewn tunnel, stone swimmer',
  'monsters:invisible-stalker':
    'An invisible stalker suggested by swirling dust and bent grass, faint humanoid outline, summoned wind assassin',
  'monsters:mephits':
    'Mephits, tiny elemental imps of mixed elements, wings and mischievous faces, planar crossroads',
  'monsters:magmin':
    'A magmin, small magma humanoid with a rocky shell, volcanic vent, playful fire elemental',
  'monsters:gargoyle':
    'A gargoyle waking from stone, bat wings and horned head, cathedral ledge, sudden motion',
  'monsters:homunculus':
    'A homunculus, tiny alchemical servant with bat wings, perched on a flask, loyal construct',
  'monsters:pseudodragon':
    'A pseudodragon, tiny dragon with a stinger tail, perched on a wizard’s shoulder, curious eyes',
  'monsters:faerie-dragon':
    'A faerie dragon, butterfly-winged tiny dragon, iridescent scales, fey glade sparkle',
  'monsters:blink-dog':
    'A blink dog mid-teleport, canine form dissolving into motes, forest path, loyal fey beast',
  'monsters:centaur-trooper':
    'A centaur trooper, humanoid torso over a horse body, lance and shield, grassland charge',
  'monsters:pixie':
    'A pixie, tiny fey with insect wings and a wand of dust, moonlit flower, mischievous glow',
  'monsters:sea-hag':
    'A sea hag, drowned features and kelp hair, tidal cave, illusory beauty flickering',
  'monsters:annis-hag':
    'An annis hag, iron-clawed giant hag, mountain hut of bones, crushing strength',
  'monsters:bheur-hag':
    'A bheur hag, winter hag with a graystaff, blizzard hut, frozen cruelty',
  'monsters:green-dragons':
    'A green dragon in a poisoned forest, emerald scales, swept horns, toxic fog, cunning predator',
  'monsters:blue-dragons':
    'A blue dragon on desert dunes, sapphire scales, single horn, lightning crackling, arid majesty',
  'monsters:white-dragons':
    'A white dragon in a glacier cave, pale scales, frost breath, primal ice hunter',
  'monsters:brass-dragons':
    'A brass dragon in a desert canyon, warm metallic scales, talkative bright eyes, sunlit hoard',
  'monsters:bronze-dragons':
    'A bronze dragon on a coastal cliff, sea-green metallic scales, storm light, noble watcher',
  'monsters:copper-dragons':
    'A copper dragon on a rocky highland, warm copper scales, playful grin, hillside cave',
  'monsters:gold-dragons':
    'A gold dragon, radiant metallic scales and a wise ancient face, mountain temple, benevolent majesty',
  'monsters:silver-dragons':
    'A silver dragon, gleaming scales and a noble crest, cloud peak, graceful metallic wyrm',
  'monsters:half-dragon':
    'A half-dragon warrior, humanoid with draconic wings, scales, and a breath glow, battlefield hybrid',
  'monsters:young-red-dragon':
    'A young red dragon, still growing but already fierce, smaller wings, volcanic nest, hungry arrogance',
  'monsters:ancient-red-dragon':
    'An ancient red dragon, colossal crimson wyrm, mountain of gold, wings like storm clouds, world-ending presence',
  'monsters:adult-red-dragon':
    'An adult red dragon, fully grown crimson wyrm, volcanic throne, smoke and gold, tyrant of the peaks',
  'monsters:planetar':
    'A planetar angel, towering celestial in radiant armor, greatsword of light, sky battlefield',
  'monsters:ki-rin':
    'A ki-rin, celestial horse with a golden mane and a single horn, clouds and sacred peaks',
  'monsters:empyrean':
    'An empyrean, titanic celestial demigod, radiant weapons, sky palace, divine scale',
  'monsters:deva-of-the-dawn':
    'A dawn deva, softer gold light, morning wings, temple steps, hopeful celestial',
  'monsters:animated-armor':
    'Animated armor, empty plate walking with a sword, visor glowing faintly, castle hall',
  'monsters:flying-sword':
    'A flying sword, lone enchanted blade hovering point-first, dusty armory, uncanny motion',
  'monsters:rug-of-smothering':
    'A rug of smothering rearing up like a living carpet, patterned fabric wrapping the air, parlor trap',
  'monsters:scarecrow':
    'A scarecrow construct, stitched burlap and a carved grin, cornfield dusk, harvest horror',
  'monsters:crawling-claws-swarm-of':
    'A swarm of crawling claws, severed hands scuttling across crypt stones, necromantic leftovers',
  'monsters:troll-limb':
    'A severed troll limb still twitching and regenerating, dungeon floor, grotesque leftover horror',
  'monsters:gas-spore':
    'A gas spore, floating fungal orb mimicking a beholder silhouette, cavern, deceptive horror',
  'monsters:shrieker':
    'A shrieker fungus, tall mushroom vibrating with a silent scream, underdark path, alarm organism',
  'monsters:violet-fungus':
    'Violet fungus, rotting stalks with lashing tendrils, cavern rot, fungal predator',
  'monsters:myconid':
    'A myconid, walking mushroom person with a gentle fungal face, spore language glow, underdark colony',
  'monsters:shambling-mound':
    'A shambling mound, heap of vines and swamp matter with a hungry core, bog, plant horror',
  'monsters:awakened-tree':
    'An awakened tree, oak with a solemn face and branch arms, forest road, living guardian',
  'monsters:blight-twig':
    'A twig blight, bundle of hostile twigs with a tiny wooden face, forest floor ambush',
  'monsters:needle-blight':
    'A needle blight, humanoid of thorny wood, pine needles like quills, dark forest',
  'monsters:vine-blight':
    'A vine blight, tangle of strangling vines with a wooden maw, overgrown ruin',
  'monsters:assassin':
    'An assassin in dark leathers, poisoned blade, rooftop silhouette, cold professional focus',
  'monsters:bandits':
    'Bandits in mismatched leathers, bows and clubs, forest road ambush, ragged menace',
  'monsters:berserker':
    'A berserker with twin axes, fur cloak, battle fury, snowy raid, wild human warrior',
  'monsters:commoner':
    'A commoner in simple work clothes, basket and tools, village square, ordinary fantasy life',
  'monsters:cultists':
    'Cultists in hooded robes around a dark altar, candles and occult chalk, secret rite',
  'monsters:druid':
    'An NPC druid in leaf-cloak and wooden sickle, animal companion, grove shrine',
  'monsters:gladiator':
    'A gladiator in arena armor, net and trident, sand and cheering stands, showfighter stance',
  'monsters:guards':
    'Town guards in mail and tabards, spears, gatehouse, watchful civic soldiers',
  'monsters:knight':
    'A knight in full plate with a heraldic shield, warhorse implied, tournament field',
  'monsters:mages':
    'Battle mages in travel robes, staffs and component pouches, ruined courtyard spell duel',
  'monsters:noble':
    'A noble in fine court dress and a signet, palace balcony, composed authority',
  'monsters:pirates':
    'Pirates on a deck, cutlasses and bandanas, storm sea, boarding action',
  'monsters:priests':
    'Priests in temple vestments, holy symbols, candlelit nave, communal rite',
  'monsters:scout':
    'A scout in camouflage cloak, shortbow, ridge overlook, quiet reconnaissance',
  'monsters:spy':
    'A spy in ordinary clothes with a hidden blade, crowded market, watchful eyes',
  'monsters:toughs':
    'Street toughs with clubs, alley lantern, rough clothes, urban menace',
  'monsters:warriors':
    'Warriors in practical armor, spears and shields, village militia line',
  'monsters:warrior-infantry':
    'Infantry warriors in ranked formation, pikes and shields, muddy field',
  'monsters:warrior-veteran':
    'A veteran warrior with scarred armor and a well-used sword, campfire, experienced calm',
  'monsters:archmage':
    'An archmage, ancient wizard in layered robes, floating tomes, observatory of stars',
  'monsters:mage':
    'A traveling mage, staff and spellbook, roadside inn yard, practical arcane adventurer',
  'monsters:priest':
    'A priest in vestments, mace and holy symbol, village shrine, steady faith',
  'monsters:acolyte':
    'An acolyte assisting at a shrine, simple robes, incense, earnest youth',
  'monsters:bandit-captain':
    'A bandit captain in better leathers, saber, camp of stolen goods, confident outlaw',
  'monsters:cult-fanatic':
    'A cult fanatic with a ritual dagger, fevered eyes, hidden shrine, dangerous devotion',
  'monsters:tribal-warrior':
    'A tribal warrior with painted skin, spear and hide shield, campfire circle',
  'monsters:kobold':
    'A kobold, small reptilian with a sling, mine tunnel, wary clever eyes',
  'monsters:goblin-warrior':
    'A goblin warrior with a scimitar and shield, cave camp, sharp-toothed grin',
  'monsters:goblin-boss':
    'A goblin boss in oversized stolen armor, crude crown, cave throne of junk',
  'monsters:hobgoblin-warrior':
    'A hobgoblin warrior in disciplined armor, longsword, war camp, martial goblinoid',
  'monsters:bugbear-warrior':
    'A bugbear warrior, hulking and hairy, morningstar, ambush crouch',
  'monsters:orc-warrior':
    'An orc warrior with a greataxe, war paint, raiding party, fierce charge',
  'monsters:ogre-zombie':
    'An ogre zombie, huge rotting brute, torn hide, graveyard, slow crushing undead',
  'monsters:minotaur-skeleton':
    'A minotaur skeleton, horned skull and rusted axe, labyrinth bones',
  'monsters:warhorse-skeleton':
    'A skeletal warhorse, empty saddle, glowing eyes, night road, undead mount',
  'monsters:warhorse':
    'A warhorse in barding, proud stance, tournament yard, powerful mount',
  'monsters:riding-horse':
    'A riding horse with a simple saddle, country road, calm travel mount',
  'monsters:draft-horse':
    'A draft horse pulling a cart, farm road, sturdy working animal',
  'monsters:pony':
    'A pony with a small saddle, village lane, sturdy little mount',
  'monsters:mule':
    'A mule with packs, mountain trail, stubborn working animal',
  'monsters:camel':
    'A camel with desert tack, dunes, caravan animal',
  'monsters:elephant':
    'An elephant with ceremonial cloth, savanna, massive gentle giant',
  'monsters:mammoth':
    'A mammoth with long tusks and shaggy fur, snow plain, ice-age giant',
  'monsters:rhinoceros':
    'A rhinoceros charging, savanna dust, armored hide',
  'monsters:hippopotamus':
    'A hippopotamus in a river, massive jaws, reeds',
  'monsters:lion':
    'A lion on a rocky outcrop, mane in the wind, savanna king',
  'monsters:tiger':
    'A tiger in tall grass, striped coat, jungle predator',
  'monsters:saber-toothed-tiger':
    'A saber-toothed tiger, huge fangs, snowy prehistoric ridge',
  'monsters:panther':
    'A panther, sleek black coat, jungle night, silent hunter',
  'monsters:wolf':
    'A wolf on a moonlit ridge, gray fur, pack silhouette behind',
  'monsters:brown-bear':
    'A brown bear rearing, forest river, powerful wild animal',
  'monsters:black-bear':
    'A black bear foraging, woodland, glossy dark fur',
  'monsters:polar-bear':
    'A polar bear on sea ice, white fur, arctic wind',
  'monsters:giant-ape':
    'A giant ape beating its chest, jungle canopy, massive primate',
  'monsters:ape':
    'An ape in a tree, forest canopy, watchful primate',
  'monsters:giant-eagle':
    'A giant eagle in flight, vast wings, mountain sky',
  'monsters:eagle':
    'An eagle perched, sharp eyes, cliff nest',
  'monsters:giant-owl':
    'A giant owl in silent flight, moonlit forest, huge round eyes',
  'monsters:owl':
    'An owl on a branch, night forest, quiet hunter',
  'monsters:giant-spider':
    'A giant spider on a web, dungeon ceiling, many eyes',
  'monsters:spider':
    'A spider on a dew web, close natural study, forest',
  'monsters:giant-scorpion':
    'A giant scorpion, raised stinger, desert ruin',
  'monsters:scorpion':
    'A scorpion on sand, raised tail, desert close-up',
  'monsters:giant-crocodile':
    'A giant crocodile in a swamp, armored back, sudden strike',
  'monsters:crocodile':
    'A crocodile half-submerged, riverbank, patient predator',
  'monsters:giant-shark':
    'A giant shark in deep blue water, open jaws, ocean terror',
  'monsters:hunter-shark':
    'A hunter shark circling, reef drop-off, sleek predator',
  'monsters:reef-shark':
    'A reef shark over coral, clear water, coastal predator',
  'monsters:killer-whale':
    'A killer whale breaching, cold sea, black and white power',
  'monsters:plesiosaurus':
    'A plesiosaurus, long neck rising from a prehistoric lake',
  'monsters:tyrannosaurus-rex':
    'A tyrannosaurus rex, massive jaws, prehistoric jungle, apex predator',
  'monsters:triceratops':
    'A triceratops, three horns and frill, prehistoric plain',
  'monsters:allosaurus':
    'An allosaurus, lean predator, prehistoric fern forest',
  'monsters:ankylosaurus':
    'An ankylosaurus, armored back and club tail, prehistoric scrub',
  'monsters:pteranodon':
    'A pteranodon in flight, crest and leathery wings, coastal cliffs',
  'monsters:archelon':
    'An archelon, giant prehistoric sea turtle, ancient ocean',
  'monsters:swarm-of-bats':
    'A swarm of bats pouring from a cave mouth, dusk sky, living cloud',
  'monsters:swarm-of-rats':
    'A swarm of rats flooding a cellar, lantern light, skittering mass',
  'monsters:swarm-of-ravens':
    'A swarm of ravens, black wings over a battlefield, omen cloud',
  'monsters:swarm-of-insects':
    'A swarm of insects, buzzing cloud over a marsh, living haze',
  'monsters:swarm-of-piranhas':
    'A swarm of piranhas, flashing teeth in river water, feeding frenzy',
  'monsters:swarm-of-venomous-snakes':
    'A swarm of venomous snakes, coiled mass in a pit, glistening scales',
  'monsters:stirge':
    'A stirge, mosquito-bat horror with a long proboscis, cave ceiling, bloodsucker',
  'monsters:rust-monster':
    'A rust monster, insectoid with feathery antennae, corroded armor scraps, dungeon scavenger',
  'monsters:otyugh-young':
    'A young otyugh in a midden, smaller tentacles, refuse horror',
  'monsters:cloaker-lurker':
    'A cloaker flattened against stone, waiting, dungeon ceiling',
  'monsters:piercer':
    'A piercer, stalactite-like mollusk dropping from a cavern roof',
  'monsters:roper-lurker':
    'A roper half-hidden as rock, tendrils tasting the air',
  'monsters:chuul-hunter':
    'A chuul hunting in flooded ruins, claws raised, alien crustacean',
  'monsters:aboleth-spawn':
    'A lesser aboleth thrall, mucus-slick humanoid with vacant eyes, drowned temple',
  'monsters:intellect-devourer':
    'An intellect devourer, walking brain with clawed legs, underdark horror',
  'monsters:grell':
    'A grell, floating brain with a beak and tentacles, cavern ambush',
  'monsters:spectator':
    'A spectator, lesser eye tyrant with four eyestalks, guarding a vault',
  'monsters:gauth':
    'A gauth, lesser beholderkin with a feeding maw, cavern of eyes',
  'monsters:death-tyrant':
    'A death tyrant, undead beholder skull-orb with withered stalks, necropolis',
  'monsters:elder-brain':
    'An elder brain, vast brain in a brine pool, psionic glow, illithid colony heart',
  'monsters:ulitharid':
    'An ulitharid, taller mind flayer with six tentacles, staff of the colony',
  'monsters:mind-witness':
    'A mind witness, beholder warped by illithid magic, mixed eye and tentacle horror',
  'monsters:neothelid':
    'A neothelid, colossal psychic worm of the underdark, mind-rending maw',
  'monsters:star-spawn':
    'A star spawn, alien flesh and impossible geometry, Far Realm breach',
  'monsters:slaad':
    'A slaad, frog-like chaos being of shifting color, limbo storm',
  'monsters:red-slaad':
    'A red slaad, muscular chaos frog, claws, limbo waste',
  'monsters:blue-slaad':
    'A blue slaad, bulkier chaos frog, bone hooks, limbo marsh',
  'monsters:green-slaad':
    'A green slaad, spellcasting chaos frog, shifting form, limbo',
  'monsters:gray-slaad':
    'A gray slaad, cunning chaos lord, robes over frog form, limbo court',
  'monsters:death-slaad':
    'A death slaad, skull-faced chaos horror, limbo night',
  'monsters:modron':
    'A modron, geometric clockwork being of Mechanus, perfect angles, marching order',
  'monsters:monodrone':
    'A monodrone, spherical one-eyed modron, gears, lawful construct',
  'monsters:duodrone':
    'A duodrone, boxy two-faced modron, mechanical limbs, orderly worker',
  'monsters:tridrone':
    'A tridrone, three-armed pyramidal modron, geometric soldier',
  'monsters:quadrone':
    'A quadrone, cube-bodied modron with four arms, crossbow, lawful ranks',
  'monsters:pentadrone':
    'A pentadrone, five-armed modron, spinning geometry, Mechanus',
  'monsters:inevitables':
    'An inevitable, inexorable planar construct of law, metal and sigils, cosmic courtroom',
  'monsters:marut':
    'A marut, towering golden inevitable, thunderous fists, hall of law',
  'monsters:kolyarut':
    'A kolyarut, contract-enforcing inevitable, blade and ledger glow',
  'monsters:zaratan':
    'A zaratan, island-sized earth elemental turtle, mountains on its shell',
  'monsters:leviathan':
    'A leviathan, primordial sea elemental, ocean swallowing horizon',
  'monsters:phoenix':
    'A phoenix, bird of living flame, rebirth fire, dawn sky',
  'monsters:elder-tempest':
    'An elder tempest, living hurricane with lightning eyes, sky apocalypse',
  'monsters:zaratan-elder':
    'An elder earth primordial, walking mountain, forests on its back',
  'monsters:elemental-myrmidon':
    'An elemental myrmidon, armored warrior fused with elemental power, planar legion',
  'monsters:fire-myrmidon':
    'A fire elemental myrmidon, plate over living flame, burning spear',
  'monsters:water-myrmidon':
    'A water elemental myrmidon, armor streaming with tide, trident of waves',
  'monsters:air-myrmidon':
    'An air elemental myrmidon, armor of wind and storm-silk, flying spear',
  'monsters:earth-myrmidon':
    'An earth elemental myrmidon, stone plate and crystal joints, heavy maul',
  'monsters:githyanki-warrior':
    'A githyanki warrior, gaunt yellow-green features, silver sword, astral raider armor',
  'monsters:githzerai':
    'A githzerai monk, lean ascetic, limbo monastery, calm psionic focus',
  'monsters:sahuagin':
    'Sahuagin raiders, shark-folk with tridents, coral weapons, undersea war party',
  'monsters:kuo-toa-whip':
    'A kuo-toa whip, fish priest with a staff of bone, flooded shrine',
  'monsters:troglodyte-champion':
    'A troglodyte champion, larger reptilian cave warrior, bone trophies',
  'monsters:grimlock-warrior':
    'A grimlock warrior, eyeless hunter with a bone axe, underdark pack',
  'monsters:quaggoth':
    'A quaggoth, white-furred underdark beast-humanoid, claws, cavern rage',
  'monsters:hook-horror':
    'A hook horror, vulture-headed insectoid with hook arms, echoing cavern',
  'monsters:umber-hulk-tunneler':
    'An umber hulk tunneler, mandibles and confusing eyes, freshly bored stone',
  'monsters:cloaker-swarm':
    'Cloakers swarming a cavern, living cloaks of teeth and wings',
  'monsters:darkmantle-colony':
    'Darkmantles clustered on a ceiling, dangling tentacles, cave ambush colony',
  'monsters:piercer-colony':
    'Piercers hanging like false stalactites, cavern roof, waiting drop',
  'monsters:violet-fungus-patch':
    'A patch of violet fungus, rotting stalks and tendrils, underdark garden of decay',
  'monsters:shrieker-grove':
    'A grove of shrieker fungi, tall pale mushrooms, underdark alarm field',
  'monsters:gas-spore-cloud':
    'Gas spores drifting like false beholders, fungal cavern, deceptive orbs',
  'monsters:myconid-sovereign':
    'A myconid sovereign, large mushroom monarch with a fungal crown, spore court',
  'monsters:myconid-adult':
    'An adult myconid, walking mushroom with a gentle face, colony terrace',
  'monsters:myconid-sprout':
    'A myconid sprout, tiny walking mushroom, curious fungal child',
  'monsters:flumph':
    'A flumph, floating jellyfish-like aberration with a gentle face, underdark, oddly kind',
  'monsters:grell-hunter':
    'A grell hunter, floating brain and tentacles, cavern ceiling strike',
  'monsters:intellect-devourer-pack':
    'Intellect devourers, walking brains with claws, illithid kennel',
  'monsters:mind-flayer-arcanist':
    'A mind flayer arcanist, tentacled face, arcane robes, psionic glyphs',
  'monsters:mind-flayer-psion':
    'A mind flayer psion, levitating, psychic rings, colony sanctum',
  'monsters:alhoon':
    'An alhoon, undead mind flayer lich, withered tentacles, phylactery glow',
  'monsters:illithilich':
    'An illithilich, lich mind flayer, soul gems, necromantic colony',
  'monsters:gnome-deep':
    'A deep gnome, gray skin and large eyes, gem-lit underdark town',
  'monsters:duergar':
    'A duergar, gray dwarf with a cruel helm, underdark forge, enslaved shadows',
  'monsters:drow':
    'A drow, dark elf with white hair and red eyes, spider-silk armor, underdark city',
  'monsters:drow-priestess':
    'A drow priestess, spider motifs, ritual blade, temple of webs',
  'monsters:drow-mage':
    'A drow mage, dark robes, floating glyphs, underdark academy',
  'monsters:drow-elite-warrior':
    'A drow elite warrior, twin blades, spider-silk mail, raid stance',
  'monsters:quaggoth-spore':
    'A spore-servant quaggoth, fungal growths, underdark thrall',
  'monsters:hook-horror-pack':
    'Hook horrors hunting, echoing clicks, cavern walls',
  'monsters:umber-hulk-pack':
    'Umber hulks tunneling, confusing gazes, collapsing stone',
  'monsters:cloaker-matriarch':
    'A cloaker matriarch, larger living cloak, cavern nest',
  'monsters:roper-matriarch':
    'A roper matriarch, thicker tendrils, cavern throne of stone',
  'monsters:chuul-matriarch':
    'A chuul matriarch, larger shell and claws, flooded temple queen',
  'monsters:aboleth-overseer':
    'An aboleth overseer, larger ancient form, drowned empire, telepathic throne',
  'monsters:kraken-priest':
    'A kraken priest, drowned robes and barnacle crown, storm altar',
  'monsters:storm-giant-quintessent':
    'A storm giant quintessent, half-merged with storm and sea, lightning crown',
  'monsters:cloud-giant-smiling':
    'A smiling one cloud giant, elegant sky noble, floating palace',
  'monsters:fire-giant-dreadnought':
    'A fire giant dreadnought, heavier plate, volcanic war machine',
  'monsters:frost-giant-everlasting':
    'A frost giant everlasting one, rune tattoos, glacier throne',
  'monsters:stone-giant-dreamwalker':
    'A stone giant dreamwalker, crystal ornaments, dream cavern',
  'monsters:hill-giant-avalancher':
    'A hill giant avalancher, boulder harness, mountain slide',
  'monsters:ettin-ceremorph':
    'An ettin ceremorph, two-headed giant warped by illithid flesh, underdark horror',
  'monsters:mind-flayer-lich':
    'A mind flayer turned lich, withered tentacles, phylactery, colony crypt',
  'monsters:deathlock':
    'A deathlock, undead warlock with pact fire in empty eyes, ruined sanctum',
  'monsters:deathlock-wight':
    'A deathlock wight, armored undead caster, necrotic pact glow',
  'monsters:deathlock-mastermind':
    'A deathlock mastermind, crowned undead warlock, ritual circle',
  'monsters:allip':
    'An allip, whispering undead of forbidden knowledge, ink-black smoke form',
  'monsters:bodak':
    'A bodak, death-gaze undead with a skull face, ruined battlefield',
  'monsters:boneclaw':
    'A boneclaw, elongated undead with hooked arms, shadow of a failed lich',
  'monsters:cadaver-collector':
    'A cadaver collector, construct of cages and corpses, battlefield scavenger horror',
  'monsters:sword-wraith':
    'A sword wraith, spectral warrior with a ghostly blade, battlefield fog',
  'monsters:sword-wraith-commander':
    'A sword wraith commander, crowned specter, undead legion',
  'monsters:nightwalker':
    'A nightwalker, towering undead of negative energy, starless void, city-scale horror',
  'monsters:skull-lord':
    'A skull lord, three-skulled undead mage, bone staff, necropolis court',
  'monsters:elder-brain-dragon':
    'An elder brain dragon, undead dragon fused with illithid thought, psionic necropolis',
  'monsters:dracolich-shadow':
    'A shadow dracolich, skeletal dragon wreathed in darkness, ruined hoard',
  'monsters:vampire-nightbringer':
    'A vampire nightbringer, ancient vampire lord, eclipse sky, gothic throne',
  'monsters:vampire-spellcaster':
    'A vampire spellcaster, pale mage with blood magic, castle library',
  'monsters:vampire-warrior':
    'A vampire warrior, pale knight with a bloodied blade, night battlement',
  'monsters:nosferatu':
    'A nosferatu, feral vampire with elongated features, crypt hunger',
  'monsters:jiangshi':
    'A jiangshi, hopping undead in burial robes, talisman papers, moonlit road',
  'monsters:jiangshi-master':
    'A jiangshi master, more powerful hopping vampire, ritual seals, night village',
  'monsters:dullahan':
    'A dullahan, headless rider with a lantern of souls, night road',
  'monsters:dullahan-headless-horror':
    'A dullahan horror, headless armored rider, spectral horse, cursed highway',
  'monsters:dullahan-head':
    'A dullahan’s severed head, glowing eyes, held like a lantern, gothic horror still life',
  'monsters:banshee-choir':
    'A choir of banshees, multiple wailing spirits, ruined abbey, sonic grief',
  'monsters:ghost-council':
    'A council of ghosts, translucent nobles around a ruined table, cold debate',
  'monsters:poltergeist':
    'A poltergeist, invisible force hurling furniture, haunted room, flying objects',
  'monsters:haunting-spirit':
    'A haunting spirit, faint figure in a mirror, candle flicker, quiet dread',
  'monsters:revenant':
    'A revenant, undead avenger with burning purpose, torn grave clothes, relentless stride',
  'monsters:revenant-knight':
    'A revenant knight, rusted plate and a vow unbroken, ruined battlefield',
  'monsters:wight-lord':
    'A wight lord, crowned barrow king, life-draining sword, burial mound',
  'monsters:wraith-lord':
    'A wraith lord, crowned shadow, necrotic cloak, fallen throne',
  'monsters:specter-choir':
    'Specters rising from a mass grave, tattered forms, cold blue hunger',
  'monsters:shadow-mastiff':
    'A shadow mastiff, hound of living darkness, glowing eyes, night hunt',
  'monsters:shadow-demon':
    'A shadow demon, living darkness with claws, barely solid, dungeon gloom',
  'monsters:shadow-dragon':
    'A shadow dragon, black-violet scales that drink light, umbral cavern',
  'monsters:shadow-wyrmling':
    'A shadow wyrmling, small dragon of living shade, umbral nest',
  'monsters:young-shadow-dragon':
    'A young shadow dragon, growing umbral wings, light-drinking scales',
  'monsters:adult-shadow-dragon':
    'An adult shadow dragon, vast umbral wings, cavern of stolen light',
  'monsters:ancient-shadow-dragon':
    'An ancient shadow dragon, colossal darkness given wings, world of stolen light',
  'monsters:faerie-dragon-young':
    'A young faerie dragon, butterfly wings, iridescent scales, fey mischief',
  'monsters:pseudodragon-familiar':
    'A pseudodragon familiar, tiny dragon on a spellbook, loyal bright eyes',
  'monsters:sprite-warrior':
    'A sprite warrior, tiny fey with a needle sword, flower battlefield',
  'monsters:pixie-trickster':
    'A pixie trickster, dust of sleep, mischievous grin, moonlit garden',
  'monsters:dryad-queen':
    'A dryad queen, bark crown and leaf gown, ancient oak throne',
  'monsters:treant-elder':
    'An elder treant, vast oak with a wise face, forest parliament',
  'monsters:awakened-shrub':
    'An awakened shrub, small walking bush with a simple face, garden path',
  'monsters:awakened-tree-guardian':
    'An awakened tree guardian, oak with branch arms, forest gate',
  'monsters:shambling-mound-elder':
    'An elder shambling mound, larger vine horror, swamp heart',
  'monsters:vine-blight-grove':
    'Vine blights choking a grove, wooden maws, overgrown ruin',
  'monsters:needle-blight-pack':
    'Needle blights in a pine wood, thorny humanoids, dark forest pack',
  'monsters:twig-blight-swarm':
    'Twig blights swarming a forest floor, tiny wooden horrors',
  'monsters:blight-druid':
    'A blighted druid, corrupted leaf cloak, dead grove, tragic plant horror',
  'monsters:gulthias-tree':
    'A gulthias tree, vampiric tree with a bleeding heart, blighted grove',
  'monsters:wood-woad':
    'A wood woad, bark-armored guardian with a club, sacred grove',
  'monsters:korred':
    'A korred, wild fey with stone-strong hair, dancing stones, earth magic',
  'monsters:quickling':
    'A quickling, tiny fey blurred by speed, forest path, mischievous streak',
  'monsters:redcap':
    'A redcap, murderous fey with iron boots and a blood-red cap, ruined mill',
  'monsters:meenlock':
    'A meenlock, fear-feeding fey horror, twisted limbs, nightmare burrow',
  'monsters:boggle':
    'A boggle, small oily fey with elastic limbs, dimensional mischief, cluttered room',
  'monsters:darkling':
    'A darkling, shadow fey with a stolen light, dusk market, tragic thief',
  'monsters:darkling-elder':
    'A darkling elder, taller shadow fey, stolen radiance, night court',
  'monsters:nilbog':
    'A nilbog, possessed goblin with chaotic magic, inverted grin, cave revel',
  'monsters:nilbog-host':
    'A nilbog host, goblin body crackling with trickster possession, cave chaos',
  'monsters:goblin-hexer':
    'A goblin hexer, bone charms and a crooked staff, cave ritual',
  'monsters:hobgoblin-devastator':
    'A hobgoblin devastator, war mage in iron, explosive glyphs, battlefield',
  'monsters:hobgoblin-iron-shadow':
    'A hobgoblin iron shadow, monastic goblinoid, iron fists, war temple',
  'monsters:bugbear-chief':
    'A bugbear chief, larger and scarred, trophy cloak, cave throne',
  'monsters:orc-war-chief':
    'An orc war chief, heavier armor and a banner axe, war camp',
  'monsters:orc-eye-of-gruumsh':
    'An orc eye of Gruumsh, one-eyed priest, ritual spear, war shrine',
  'monsters:orc-blade-of-ilneval':
    'An orc blade of Ilneval, tactical orc commander, war map and sword',
  'monsters:orc-hand-of-yurtrus':
    'An orc hand of Yurtrus, plague priest, bone mask, diseased shrine',
  'monsters:tanarukk':
    'A tanarukk, orc warped by demonic blood, horns and fire, abyss-touched raider',
  'monsters:vrock-spore':
    'A vrock shedding spores, vulture demon, battlefield haze',
  'monsters:hezrou-brute':
    'A hezrou brute, larger toad demon, abyss swamp',
  'monsters:glabrezu-tempter':
    'A glabrezu tempter, four arms offering a cursed gift, ruined city',
  'monsters:nalfeshnee-judge':
    'A nalfeshnee judge, boar demon on a dais, abyss court',
  'monsters:marilith-general':
    'A marilith general, six blades, demonic legion, battlefield command',
  'monsters:balor-lord':
    'A balor lord, greater flame demon, whip and sword, abyss throne',
  'monsters:goristro':
    'A goristro, minotaur-like demon titan, labyrinth of the abyss',
  'monsters:molydeus':
    'A molydeus, two-headed demon with a serpent neck and a vorpal axe',
  'monsters:sibriex':
    'A sibriex, bloated demon of flesh-warping, chains and pustules, abyss laboratory',
  'monsters:bulezau':
    'A bulezau, goat-headed demon with a barbed tail, plague herd',
  'monsters:maurezhi':
    'A maurezhi, ghoul-like demon, stolen faces, abyss graveyard',
  'monsters:shoosuva':
    'A shoosuva, demonic hyena of Yeenoghu, gnoll hunt',
  'monsters:barlgura':
    'A barlgura, orangutan-like demon, jungle of the abyss, savage leap',
  'monsters:chasme':
    'A chasme, fly-like demon with a proboscis, buzzing horror',
  'monsters:armanite':
    'An armanite, centaur-like demon in infernal armor, abyss cavalry',
  'monsters:babau':
    'A babau, sneaky horned demon with a dissolving touch, alley of the abyss',
  'monsters:rutterkin':
    'A rutterkin, misshapen lesser demon, twisted limbs, abyss slum',
  'monsters:manes':
    'Manes, pale larval demons, swarm of the abyss, pathetic hunger',
  'monsters:dretch-swarm':
    'A swarm of dretches, squat demons, abyss muck',
  'monsters:quasit-familiar':
    'A quasit familiar, tiny demon on a warlock’s shoulder, wicked grin',
  'monsters:imp-familiar':
    'An imp familiar, tiny devil with a contract scroll, wizard’s desk',
  'monsters:spined-devil':
    'A spined devil, flying lesser devil bristling with spines, hell sky',
  'monsters:bearded-devil-squad':
    'Bearded devils in formation, glaives, hell barracks',
  'monsters:barbed-devil-jailer':
    'A barbed devil jailer, spines and keys, infernal prison',
  'monsters:chain-devil-torturer':
    'A chain devil torturer, animated chains, iron vault',
  'monsters:bone-devil-inquisitor':
    'A bone devil inquisitor, stinger and hook, ossuary court',
  'monsters:horned-devil-legion':
    'Horned devils flying in legion, spears, hell sky',
  'monsters:ice-devil-commander':
    'An ice devil commander, insectile armor of frost, frozen hell',
  'monsters:pit-fiend-general':
    'A pit fiend general, crowned devil with a flaming mace, infernal war council',
  'monsters:erinyes-champion':
    'An erinyes champion, black wings and a rope of entanglement, storm sky',
  'monsters:amnizu':
    'An amnizu, squat winged devil of the river of souls, infernal ferry',
  'monsters:narzugon':
    'A narzugon, devil knight on a nightmare steed, hell cavalry',
  'monsters:orthon':
    'An orthon, hulking devil hunter with infernal crossbows, tracking stance',
  'monsters:merregon':
    'A merregon, masked devil legionary, identical helms, hell ranks',
  'monsters:nupperibo':
    'A nupperibo, bloated lesser devil, hell mire, pathetic hunger',
  'monsters:lemure-mass':
    'A mass of lemures, melted souls, river of the hells',
  'monsters:hellfire-engine':
    'A hellfire engine, infernal war construct of iron and flame, hell foundry',
  'monsters:hellfire-wyrm':
    'A hellfire wyrm, devil-dragon of living flame, infernal sky',
  'monsters:abishai':
    'An abishai, dragon-headed devil of Tiamat, chromatic scales, hell temple',
  'monsters:black-abishai':
    'A black abishai, acid-scaled devil dragonkin, swamp of the hells',
  'monsters:blue-abishai':
    'A blue abishai, lightning-scaled devil dragonkin, desert of the hells',
  'monsters:green-abishai':
    'A green abishai, poison-scaled devil dragonkin, jungle of the hells',
  'monsters:red-abishai':
    'A red abishai, fire-scaled devil dragonkin, volcanic hell',
  'monsters:white-abishai':
    'A white abishai, frost-scaled devil dragonkin, frozen hell',
  'monsters:titivilus':
    'Titivilus, silver-tongued devil advisor, elegant horns, infernal court',
  'monsters:bael':
    'Bael, devil lord in golden armor, hell throne, regal tyranny',
  'monsters:zariel':
    'Zariel, fallen angel archdevil, burning wings and a flaming sword, hell battlefield',
  'monsters:dispater':
    'Dispater, iron duke of Dis, cold elegance, iron city',
  'monsters:mammon':
    'Mammon, devil of greed, gold-crusted robes, vault of souls',
  'monsters:belial':
    'Belial, devil of lies, beautiful cruel face, palace of mirrors',
  'monsters:glasya':
    'Glasya, devil princess, elegant malice, garden of the hells',
  'monsters:levistus':
    'Levistus, devil frozen in ice, only the face visible, frozen hell',
  'monsters:mephistopheles':
    'Mephistopheles, devil of cold fire, blue flame crown, ice palace',
  'monsters:baalzebul':
    'Baalzebul, fallen devil of flies, ruined grandeur, swarm throne',
  'monsters:asmodeus':
    'Asmodeus, lord of the nine hells, perfect terrible beauty, ruby rod, infernal throne',
  'monsters: Graz-zt':
    'Graz’zt, demon prince of pleasure, six-fingered hands, obsidian palace',
  'monsters:orcus':
    'Orcus, demon prince of undeath, goat horns, wand of orcus, necropolis',
  'monsters:demogorgon':
    'Demogorgon, two-headed demon prince, tentacle arms, primordial sea',
  'monsters:yeenoghu':
    'Yeenoghu, demon prince of gnolls, three-headed flail, savanna of bones',
  'monsters:baphomet':
    'Baphomet, demon prince of minotaurs, labyrinth horns, heart of the maze',
  'monsters:juiblex':
    'Juiblex, demon prince of oozes, formless slime with eyes, abyss pit',
  'monsters:zuggtmoy':
    'Zuggtmoy, demon queen of fungi, mushroom gown, spore court',
  'monsters:fraz-urb-luu':
    'Fraz-Urb’luu, demon prince of deception, winged trickster, illusion palace',
  'monsters:kostchtchie':
    'Kostchtchie, demon prince of frost giants, ice hammer, frozen waste',
  'monsters:pale-night':
    'Pale Night, demon mother of a thousand young, veiled horror, abyss nursery',
  'monsters:lolth':
    'Lolth, spider queen, drow goddess, eight legs and a beautiful cruel face, webbed temple',
  'monsters:tiamat':
    'Tiamat, five-headed dragon queen, chromatic heads, hell mountain of gold',
  'monsters:bahamut':
    'Bahamut, platinum dragon, seven canaries implied as small birds, celestial mountain, benevolent majesty',
  'monsters:tarrasque-spawn':
    'A tarrasque spawn, smaller but still city-threatening, spiked hide, ruined fields',
  'monsters:tarrasque-egg':
    'A tarrasque egg, massive spiked shell, volcanic nest, ominous relic',
  'monsters:kraken-young':
    'A young kraken, still huge, tentacles around a reef, storm sea',
  'monsters:dragon-turtle-ancient':
    'An ancient dragon turtle, island shell, steam breath, ocean horizon',
  'monsters:roc-matriarch':
    'A roc matriarch, even larger sky predator, nest of ships, mountain peak',
  'monsters:phoenix-elder':
    'An elder phoenix, vast wings of white-gold fire, rebirth pyre',
  'monsters:empyrean-titan':
    'An empyrean titan, divine giant, radiant weapons, sky war',
  'monsters:solar-champion':
    'A solar champion, four wings, bow of sunlight, celestial host',
  'monsters:planetar-guardian':
    'A planetar guardian, radiant armor, greatsword, temple sky',
  'monsters:deva-messenger':
    'A deva messenger, white wings, scroll of light, dawn clouds',
  'monsters:couatl-oracle':
    'A couatl oracle, feathered serpent, prophetic glow, jungle temple',
  'monsters:ki-rin-messenger':
    'A ki-rin messenger, golden mane, sacred peaks, celestial steed',
  'monsters:unicorn-elder':
    'An elder unicorn, longer horn, ancient grove, serene power',
  'monsters:pegasus-royal':
    'A royal pegasus, finer tack, dawn flight, noble steed',
  'monsters:griffon-royal':
    'A royal griffon, richer plumage, mountain aerie, noble beast',
  'monsters:hippogriff-royal':
    'A royal hippogriff, finer feathers, cliff nest, proud hybrid',
  'monsters:owlbear-elder':
    'An elder owlbear, scarred beak, larger bulk, ancient forest',
  'monsters:hydra-ancient':
    'An ancient hydra, more heads, swamp of bones, mythic regeneration',
  'monsters:chimera-elder':
    'An elder chimera, scarred mismatched heads, mountain nest',
  'monsters:manticore-elder':
    'An elder manticore, more spikes, cliff hunt, savage wisdom',
  'monsters:wyvern-elder':
    'An elder wyvern, larger stinger, cliff colony, savage dragonkin',
  'monsters:behir-elder':
    'An elder behir, longer many-legged body, storm cave',
  'monsters:remorhaz-elder':
    'An elder remorhaz, hotter dorsal plates, arctic tunnel',
  'monsters:purple-worm-elder':
    'An elder purple worm, vast segmented body, desert sinkhole',
  'monsters:kraken-elder':
    'An elder kraken, titanic tentacles, storm ocean, ancient eye',
  'monsters:tarrasque-ancient':
    'The ancient tarrasque, world-ending beast, spiked carapace, ruined civilization',
  'monsters:lich-king':
    'A lich king, crowned skeleton, phylactery crown, necropolis throne',
  'monsters:vampire-lord':
    'A vampire lord, ancient pale aristocrat, castle of night, crimson court',
  'monsters:mummy-lord':
    'A mummy lord, gold death mask, desert pyramid, cursed majesty',
  'monsters:death-knight-lord':
    'A death knight lord, black plate, burning eyes, broken oath chapel',
  'monsters:dracolich-ancient':
    'An ancient dracolich, vast skeletal dragon, necrotic fire, ruined hoard',
  'monsters:demilich-acererak':
    'A demilich, jeweled skull with soul gems, dust of ages, tomb of horrors mood',
  'monsters:flameskull-choir':
    'Flameskulls orbiting a wizard tomb, green fire, spell sparks',
  'monsters:will-o-wisp-fen':
    'Will-o’-wisps over a fen, deceptive lights, drowned path',
  'monsters:ghost-ship':
    'A ghost ship implied by spectral sailors and a translucent hull, fog sea',
  'monsters:haunted-armor':
    'Haunted armor, empty plate with a ghostly face in the visor, castle hall',
  'monsters:animated-broom':
    'An animated broom sweeping on its own, wizard tower, whimsical construct',
  'monsters:flying-carpet':
    'A flying carpet hovering, patterned weave, desert sky, magical travel',
  'monsters:iron-cobra':
    'An iron cobra, clockwork serpent, temple trap, metallic scales',
  'monsters:stone-cursed':
    'A stone cursed, petrified victim still aware, cracked statue, tragic horror',
  'monsters:scarecrow-guardian':
    'A scarecrow guardian, stitched harvest horror, cornfield dusk',
  'monsters:cadaver-golem':
    'A cadaver golem, stitched corpses into a larger construct, laboratory horror',
  'monsters:flesh-golem-lab':
    'A flesh golem in a lightning laboratory, stitches and iron collar, tragic construct',
  'monsters:clay-golem-temple':
    'A clay golem temple sentinel, wet earth body, rune brow, sacred vault',
  'monsters:stone-golem-gate':
    'A stone golem at a gate, granite body, ancient hall',
  'monsters:iron-golem-forge':
    'An iron golem in a forge, riveted metal, furnace heart',
  'monsters:shield-guardian-amulet':
    'A shield guardian and its control amulet, loyal construct, empty hall',
  'monsters:helmed-horror':
    'A helmed horror, empty armor with a glowing visor, programmed guardian',
  'monsters:sword-wraith-legion':
    'Sword wraiths in spectral ranks, ghostly blades, battlefield fog',
  'monsters:skeleton-knight':
    'A skeleton knight, rusted plate, empty visor, ruined keep',
  'monsters:skeleton-mage':
    'A skeleton mage, bone fingers casting, tattered robes, crypt library',
  'monsters:skeleton-archer':
    'A skeleton archer, bone bow, empty sockets, battlement',
  'monsters:zombie-ogre':
    'A zombie ogre, huge rotting brute, graveyard, slow horror',
  'monsters:zombie-beholder':
    'A zombie beholder, rotting eye tyrant, withered stalks, necropolis',
  'monsters:zombie-dragon':
    'A zombie dragon, rotting wyrm, torn wings, graveyard of giants',
  'monsters:ghoul-pack':
    'A ghoul pack, emaciated undead, crypt, feral hunger',
  'monsters:ghast-lord':
    'A ghast lord, cunning undead in noble rags, catacomb court',
  'monsters:wight-barrow':
    'A barrow wight, ancient armor, burial mound, glowing eyes',
  'monsters:wraith-king':
    'A wraith king, crowned shadow, fallen throne, necrotic cloak',
  'monsters:specter-choir-ruin':
    'Specters in a ruined choir, tattered robes, cold blue song',
  'monsters:shadow-pack':
    'Living shadows peeling from walls, dungeon dark, cold dread',
  'monsters:ghost-bride':
    'A ghost bride, translucent wedding gown, ruined chapel, sorrow',
  'monsters:ghost-child':
    'A ghost child, faint small figure, abandoned house, quiet haunting',
  'monsters:ghost-soldier':
    'A ghost soldier, translucent armor, old battlefield, unfinished duty',
  'monsters:ghost-sailor':
    'A ghost sailor, translucent oilskins, fog deck, drowned duty',
  'monsters:ghost-king':
    'A ghost king, translucent crown and robes, ruined throne, cold majesty',
  'monsters:ghost-queen':
    'A ghost queen, translucent gown and crown, ruined court, sorrowful power',
  'monsters:banshee-queen':
    'A banshee queen, wailing spirit in a tattered royal gown, ruined keep',
  'monsters:poltergeist-manor':
    'A poltergeist in a manor, flying furniture, candle chaos, invisible rage',
  'monsters:haunting-mirror':
    'A haunting in a mirror, reflected figure that is not the viewer, candlelit room',
  'monsters:possessed-doll':
    'A possessed doll, porcelain face with living eyes, nursery gloom, quiet horror',
  'monsters:cursed-portrait':
    'A cursed portrait, painted figure whose eyes follow, manor hall, gothic dread',
  'monsters:living-shadow-assassin':
    'A living shadow assassin, two-dimensional killer peeling from a wall, dagger of darkness',
  'monsters:night-hag-coven':
    'A night hag coven, three hags around a cauldron, soul bags, moonless moor',
  'monsters:green-hag-coven':
    'A green hag coven, swamp hags, bubbling cauldron, bog cottage',
  'monsters:sea-hag-coven':
    'A sea hag coven, drowned hags, tidal cave, illusory beauty',
  'monsters:annis-hag-coven':
    'An annis hag coven, iron claws, mountain hut, crushing strength',
  'monsters:bheur-hag-coven':
    'A bheur hag coven, winter hags, blizzard hut, frozen cruelty',
  'monsters:hag-eye':
    'A hag eye, floating magical eye used by a coven, swamp gloom, surveillance horror',
  'monsters:hag-minion':
    'A hag minion, twisted servant, bog path, loyal horror',
  'monsters:oni-mage':
    'An oni mage, blue-skinned ogre with spell fire, night raid',
  'monsters:ogre-mage':
    'An ogre mage, larger spellcasting ogre, tiger hide, iron club',
  'monsters:ettin-mage':
    'An ettin with one head casting, mismatched, rocky fort',
  'monsters:troll-mutant':
    'A mutant troll, extra limbs, regenerating flesh, cave horror',
  'monsters:troll-hunter':
    'A troll hunter, leaner troll with a spear, forest ambush',
  'monsters:troll-king':
    'A troll king, larger regenerating brute, cave throne of bones',
  'monsters:ogre-king':
    'An ogre king, huge brute with a crown of junk, hill fort',
  'monsters:giant-king':
    'A giant king, crowned giant on a mountain throne, epic scale',
  'monsters:dragon-king':
    'A dragon king, crowned wyrm on a hoard, tyrant majesty',
  'monsters:lich-queen':
    'A lich queen, crowned undead sorceress, phylactery jewels, necropolis',
  'monsters:vampire-queen':
    'A vampire queen, pale royal beauty, crimson court, gothic throne',
  'monsters:mummy-queen':
    'A mummy queen, gold mask and linen, desert pyramid, cursed majesty',
  'monsters:death-knight-queen':
    'A death knight queen, black plate and a broken crown, ruined chapel',
  'monsters:dracolich-queen':
    'A dracolich queen, skeletal dragon with necrotic fire, ruined hoard',
  'monsters:demilich-queen':
    'A demilich queen, jeweled skull, soul gems, tomb of ages',
  'monsters:ghost-dragon':
    'A ghost dragon, translucent wyrm, fog sky, haunting majesty',
  'monsters:shadow-lich':
    'A shadow lich, undead mage of living darkness, umbral phylactery',
  'monsters:void-lich':
    'A void lich, undead mage of starless emptiness, cosmic necropolis',
  'monsters:abyssal-lich':
    'An abyssal lich, undead mage of the abyss, demonic phylactery',
  'monsters:infernal-lich':
    'An infernal lich, undead mage of the hells, contract phylactery',
  'monsters:fey-lich':
    'A fey lich, undead mage of stolen seasons, withered grove',
  'monsters:celestial-lich':
    'A fallen celestial lich, broken wings of bone, tragic undead angel',
  'monsters:elemental-lich':
    'An elemental lich, undead mage of bound elements, storm phylactery',
  'monsters:construct-lich':
    'A construct lich, undead mage in a metal body, gear phylactery',
  'monsters:ooze-lich':
    'An ooze lich, undead mage dissolved into sentient slime, phylactery core',
  'monsters:plant-lich':
    'A plant lich, undead mage of withered roots, blighted phylactery tree',
  'monsters:fungal-lich':
    'A fungal lich, undead mage of mycelium, spore phylactery',
  'monsters:crystal-lich':
    'A crystal lich, undead mage of living gem, faceted phylactery',
  'monsters:bone-lich':
    'A bone lich, undead mage of assembled skeletons, ossuary phylactery',
  'monsters:blood-lich':
    'A blood lich, undead mage of crimson magic, chalice phylactery',
  'monsters:dream-lich':
    'A dream lich, undead mage of stolen sleep, nightmare phylactery',
  'monsters:time-lich':
    'A time lich, undead mage of stolen hours, clock phylactery',
  'monsters:star-lich':
    'A star lich, undead mage of fallen constellations, cosmic phylactery',
  'monsters:moon-lich':
    'A moon lich, undead mage of pale night, lunar phylactery',
  'monsters:sun-lich':
    'A sun lich, undead mage of stolen daylight, eclipse phylactery',
  'monsters:storm-lich':
    'A storm lich, undead mage of thunder, lightning phylactery',
  'monsters:frost-lich':
    'A frost lich, undead mage of endless winter, ice phylactery',
  'monsters:flame-lich':
    'A flame lich, undead mage of undying fire, ember phylactery',
  'monsters:plague-lich':
    'A plague lich, undead mage of disease, miasma phylactery',
  'monsters:poison-lich':
    'A poison lich, undead mage of venom, vial phylactery',
  'monsters:curse-lich':
    'A curse lich, undead mage of hexes, chained phylactery',
  'monsters:hex-lich':
    'A hex lich, undead mage of misfortune, doll phylactery',
  'monsters:doom-lich':
    'A doom lich, undead mage of endings, hourglass phylactery',
  'monsters:ruin-lich':
    'A ruin lich, undead mage of collapsed empires, rubble phylactery',
  'monsters:grave-lich':
    'A grave lich, undead mage of open tombs, headstone phylactery',
  'monsters:crypt-lich':
    'A crypt lich, undead mage of sealed vaults, sarcophagus phylactery',
  'monsters:tomb-lich':
    'A tomb lich, undead mage of burial kings, funerary phylactery',
  'monsters:barrow-lich':
    'A barrow lich, undead mage of ancient mounds, earth phylactery',
  'monsters:cairn-lich':
    'A cairn lich, undead mage of stacked stones, highland phylactery',
  'monsters:ossuary-lich':
    'An ossuary lich, undead mage of bone walls, skull phylactery',
  'monsters:catacomb-lich':
    'A catacomb lich, undead mage of endless tunnels, lantern phylactery',
  'monsters:necropolis-lich':
    'A necropolis lich, undead mage of a city of the dead, throne phylactery',
  'monsters:underworld-lich':
    'An underworld lich, undead mage of the land of the dead, river phylactery',
  'monsters:afterlife-lich':
    'An afterlife lich, undead mage who refused death, gate phylactery',
  'monsters:immortal-lich':
    'An immortal lich, undead mage of endless unlife, eternal phylactery',
  'monsters:eternal-lich':
    'An eternal lich, undead mage beyond time, ageless phylactery',
  'monsters:ancient-lich':
    'An ancient lich, undead mage of forgotten ages, dust phylactery',
  'monsters:elder-lich':
    'An elder lich, undead mage of deep time, cosmic phylactery',
  'monsters:archlich':
    'An archlich, undead mage of preserved purpose, noble phylactery, tragic dignity',
  'monsters:baelnorn':
    'A baelnorn, elven archlich guardian, faded robes, ancestral vault',
  'monsters:alhoon-lich':
    'An alhoon lich, undead mind flayer, withered tentacles, colony crypt',
  'monsters:illithid-lich':
    'An illithid lich, undead mind flayer mage, psionic phylactery',
  'monsters:beholder-lich':
    'A beholder lich, undead eye tyrant, withered stalks, necropolis orb',
  'monsters:death-tyrant-lich':
    'A death tyrant lich, undead beholder of greater power, necropolis',
  'monsters:dracolich-lich':
    'A dracolich bound to a lich, skeletal dragon and phylactery, necropolis hoard',
  'monsters:vampire-lich':
    'A vampire lich, undead blood mage, crimson phylactery, gothic crypt',
  'monsters:mummy-lich':
    'A mummy lich, undead funerary mage, linen and gold, desert tomb',
  'monsters:ghost-lich':
    'A ghost lich, undead mage half-spirit, translucent phylactery',
  'monsters:wraith-lich':
    'A wraith lich, undead mage of living shadow, necrotic phylactery',
  'monsters:specter-lich':
    'A specter lich, undead mage of cold hunger, blue phylactery',
  'monsters:shadow-lich-king':
    'A shadow lich king, crowned undead of darkness, umbral throne',
  'monsters:void-lich-king':
    'A void lich king, crowned undead of emptiness, starless throne',
  'monsters:abyss-lich-king':
    'An abyss lich king, crowned undead of the abyss, demonic throne',
  'monsters:hell-lich-king':
    'A hell lich king, crowned undead of the hells, infernal throne',
  'monsters:fey-lich-king':
    'A fey lich king, crowned undead of stolen seasons, withered court',
  'monsters:celestial-lich-king':
    'A fallen celestial lich king, broken bone wings, tragic throne',
  'monsters:elemental-lich-king':
    'An elemental lich king, crowned undead of bound elements, storm throne',
  'monsters:construct-lich-king':
    'A construct lich king, crowned undead in metal, gear throne',
  'monsters:ooze-lich-king':
    'An ooze lich king, crowned undead of sentient slime, phylactery core',
  'monsters:plant-lich-king':
    'A plant lich king, crowned undead of withered roots, blighted throne tree',
  'monsters:fungal-lich-king':
    'A fungal lich king, crowned undead of mycelium, spore throne',
  'monsters:crystal-lich-king':
    'A crystal lich king, crowned undead of living gem, faceted throne',
  'monsters:bone-lich-king':
    'A bone lich king, crowned undead of assembled skeletons, ossuary throne',
  'monsters:blood-lich-king':
    'A blood lich king, crowned undead of crimson magic, chalice throne',
  'monsters:dream-lich-king':
    'A dream lich king, crowned undead of stolen sleep, nightmare throne',
  'monsters:time-lich-king':
    'A time lich king, crowned undead of stolen hours, clock throne',
  'monsters:star-lich-king':
    'A star lich king, crowned undead of fallen constellations, cosmic throne',
  'monsters:moon-lich-king':
    'A moon lich king, crowned undead of pale night, lunar throne',
  'monsters:sun-lich-king':
    'A sun lich king, crowned undead of stolen daylight, eclipse throne',
  'monsters:storm-lich-king':
    'A storm lich king, crowned undead of thunder, lightning throne',
  'monsters:frost-lich-king':
    'A frost lich king, crowned undead of endless winter, ice throne',
  'monsters:flame-lich-king':
    'A flame lich king, crowned undead of undying fire, ember throne',
  'monsters:plague-lich-king':
    'A plague lich king, crowned undead of disease, miasma throne',
  'monsters:poison-lich-king':
    'A poison lich king, crowned undead of venom, vial throne',
  'monsters:curse-lich-king':
    'A curse lich king, crowned undead of hexes, chained throne',
  'monsters:hex-lich-king':
    'A hex lich king, crowned undead of misfortune, doll throne',
  'monsters:doom-lich-king':
    'A doom lich king, crowned undead of endings, hourglass throne',
  'monsters:ruin-lich-king':
    'A ruin lich king, crowned undead of collapsed empires, rubble throne',
  'monsters:grave-lich-king':
    'A grave lich king, crowned undead of open tombs, headstone throne',
  'monsters:crypt-lich-king':
    'A crypt lich king, crowned undead of sealed vaults, sarcophagus throne',
  'monsters:tomb-lich-king':
    'A tomb lich king, crowned undead of burial kings, funerary throne',
  'monsters:barrow-lich-king':
    'A barrow lich king, crowned undead of ancient mounds, earth throne',
  'monsters:cairn-lich-king':
    'A cairn lich king, crowned undead of stacked stones, highland throne',
  'monsters:ossuary-lich-king':
    'An ossuary lich king, crowned undead of bone walls, skull throne',
  'monsters:catacomb-lich-king':
    'A catacomb lich king, crowned undead of endless tunnels, lantern throne',
  'monsters:necropolis-lich-king':
    'A necropolis lich king, crowned undead of a city of the dead, throne of bones',
  'monsters:underworld-lich-king':
    'An underworld lich king, crowned undead of the land of the dead, river throne',
  'monsters:afterlife-lich-king':
    'An afterlife lich king, crowned undead who refused death, gate throne',
  'monsters:immortal-lich-king':
    'An immortal lich king, crowned undead of endless unlife, eternal throne',
  'monsters:eternal-lich-king':
    'An eternal lich king, crowned undead beyond time, ageless throne',
  'monsters:ancient-lich-king':
    'An ancient lich king, crowned undead of forgotten ages, dust throne',
  'monsters:elder-lich-king':
    'An elder lich king, crowned undead of deep time, cosmic throne',
  'monsters:archlich-king':
    'An archlich king, crowned undead of preserved purpose, noble throne',
  'monsters:baelnorn-king':
    'A baelnorn king, crowned elven archlich, ancestral vault throne',
  'monsters:alhoon-king':
    'An alhoon king, crowned undead mind flayer, colony crypt throne',
  'monsters:illithid-lich-king':
    'An illithid lich king, crowned undead mind flayer mage, psionic throne',
  'monsters:beholder-lich-king':
    'A beholder lich king, crowned undead eye tyrant, necropolis orb throne',
  'monsters:death-tyrant-king':
    'A death tyrant king, crowned undead beholder, necropolis throne',
  'monsters:dracolich-king':
    'A dracolich king, crowned skeletal dragon, necrotic throne of gold',
  'monsters:vampire-lich-king':
    'A vampire lich king, crowned undead blood mage, gothic throne',
  'monsters:mummy-lich-king':
    'A mummy lich king, crowned undead funerary mage, desert throne',
  'monsters:ghost-lich-king':
    'A ghost lich king, crowned undead half-spirit, translucent throne',
  'monsters:wraith-lich-king':
    'A wraith lich king, crowned undead of living shadow, necrotic throne',
  'monsters:specter-lich-king':
    'A specter lich king, crowned undead of cold hunger, blue throne',

  'spells:fireball':
    'A wizard hurling a roaring sphere of fire that blossoms into a cinematic explosion, orange-gold flames and shockwave rings, scorched courtyard, embers and heat shimmer, dynamic spellcasting action',
  'spells:magic-missile':
    'Three luminous darts of force streaking from a caster’s fingertips toward unseen foes, violet-white trails, night courtyard, precise arcane geometry, clean magical action',
  'spells:shield':
    'A translucent barrier of hexagonal force snapping into place before a surprised mage, incoming sparks glancing off, cool blue light, close defensive composition',
  'spells:wish':
    'A caster speaking a world-altering wish, reality rippling like silk, stars and golden threads rewriting the sky, awe and danger, cosmic fantasy key visual',
  'spells:eldritch-blast':
    'A warlock firing crackling beams of eldritch force, violet-black energy and occult sigils, wind-whipped coat, ruined shrine, dark pact magic action',
  'spells:cure-wounds':
    'A healer’s hands glowing with warm golden light over a wound, gentle radiance, battlefield triage, compassionate magical moment',
  'spells:healing-word':
    'A cleric calling a short healing word, soft gold motes leaping to a distant ally, chapel light, swift restorative magic',
  'spells:animate-dead':
    'A necromancer raising skeletons from a graveyard, green-black necromantic threads, crooked stones and fog, dark ritual composition',
  'spells:finger-of-death':
    'A necromancer pointing as a lance of necrotic energy strikes, withering black-green light, victim’s silhouette fading, graveyard night, lethal dark magic',
  'spells:vampiric-touch':
    'A caster’s hand wreathed in crimson-black energy draining life as visible red mist, gothic hall, intimate dark magic',
  'spells:chill-touch':
    'A spectral skeletal hand of cold grave-light reaching from the caster, frost and necrotic mist, crypt, chilling dark magic',
  'spells:bestow-curse':
    'A curse settling as black sigils crawling over a victim’s silhouette, occult circle, candle smoke, oppressive dark enchantment',
  'spells:darkness':
    'A sphere of absolute magical darkness swallowing lantern light, only the caster’s silhouette at the edge, dungeon corridor, oppressive void',
  'spells:cloudkill':
    'A rolling cloud of yellow-green poison gas filling a street, coughing silhouettes, alchemical horror, toxic atmosphere',
  'spells:hellish-rebuke':
    'A warlock answering a blow with a burst of hellfire, infernal flames wrapping the attacker, pact glow, vengeful dark magic',
  'spells:hex':
    'A hex mark glowing on a target as misfortune threads tighten, warlock’s gaze, dim tavern, occult curse magic',
  'spells:lightning-bolt':
    'A blinding line of lightning leaping from a caster’s hand, branching arcs, storm-lit hall, electric action',
  'spells:cone-of-cold':
    'A cone of freezing wind and ice crystals blasting from a staff, frost racing across stone, winter courtyard, cold magic action',
  'spells:fly':
    'A figure lifting into the air with swirling wind and faint wing-like light, rooftops below, joyful arcane flight',
  'spells:invisibility':
    'A figure fading into transparency, only a faint shimmer and footprints remaining, moonlit corridor, subtle illusion',
  'spells:misty-step':
    'A caster vanishing in a swirl of silver mist and reappearing a short distance away, alley night, quick teleport',
  'spells:counterspell':
    'Two mages clashing, one spell unraveling into sparks as a counterspell glyph intercepts it, duel courtyard, arcane contest',
  'spells:spirit-guardians':
    'Spectral guardians orbiting a cleric, translucent armored spirits with soft gold light, battlefield protection, sacred magic',
  'spells:spiritual-weapon':
    'A floating spectral weapon of radiant force striking on its own, cleric’s gesture, chapel battlefield, divine conjuration',
  'spells:moonbeam':
    'A column of pale moonlight pinning a shapeshifter’s silhouette, forest clearing, silver radiance, lunar magic',
  'spells:sunbeam':
    'A brilliant beam of sunlight lancing from a caster’s hand, undead recoiling, ruined nave, radiant magic',
  'spells:meteor-swarm':
    'Four blazing meteors falling from a torn sky, apocalyptic impact blooms, distant caster silhouette, cataclysmic evocation',
  'spells:time-stop':
    'The world frozen mid-motion, raindrops hanging, a lone caster walking through stopped time, surreal arcane stillness',
  'spells:polymorph':
    'A figure mid-transformation into a beast, swirling transmutation light, forest clearing, magical metamorphosis',
  'spells:true-polymorph':
    'A complete transformation of a creature into another form, reality rewriting in gold and green light, grand transmutation',
  'spells:raise-dead':
    'A solemn resurrection rite, golden light returning to a still body, temple altar, hopeful sacred magic',
  'spells:revivify':
    'A desperate revival, diamonds dissolving into light over a fallen ally, battlefield, urgent sacred magic',
  'spells:speak-with-dead':
    'A corpse answering with a faint ghostly voice, necromantic candle, crypt, uneasy dark divination',
  'spells:create-undead':
    'A necromancer shaping ghouls from corpses, green ritual fire, graveyard, dark creation magic',
  'spells:circle-of-death':
    'A ring of necrotic energy expanding across a battlefield, withering grass, black-green wave, mass death magic',
  'spells:blight':
    'A plant or creature withering under necrotic blight, blackened leaves, sickly green magic, decay made visible',
  'spells:harm':
    'A necromantic harm spell, sickly light draining vitality, temple turned dark, oppressive magic',
  'spells:inflict-wounds':
    'A necrotic touch blooming as black veins of energy, close dark magic, crypt light',
  'spells:ray-of-sickness':
    'A sickly green ray striking a target, nausea haze, dungeon, poisonous magic',
  'spells:poison-spray':
    'A spray of toxic green mist from a caster’s palm, alchemical dungeon, poisonous cantrip',
  'spells:fear':
    'A wave of supernatural fear, distorted shadows and fleeing silhouettes, nightmare magic',
  'spells:phantasmal-killer':
    'A victim confronting a personalized nightmare illusion, warped hallway, terror magic',
  'spells:weird':
    'A shared nightmare made visible, warped landscape and screaming silhouettes, high illusion horror',
  'spells:power-word-kill':
    'A single fatal word made visible as a black sigil, instant collapse of a silhouette, lethal enchantment',
  'spells:black-tentacles':
    'Writhing black tentacles erupting from a summoning circle, dungeon floor, eldritch conjuration',
  'spells:eyebite':
    'A caster’s eyes glowing as a sickly gaze spell takes hold, gothic hall, dark enchantment',
  'spells:magic-jar':
    'A soul drawn into a jeweled jar, body left empty, occult laboratory, dark possession magic',
  'spells:contagion':
    'A magical disease spreading as visible miasma, sickly light, dark necromancy',
  'spells:false-life':
    'A caster wrapping themselves in stolen vitality, pale necromantic glow, gothic study',
  'spells:ray-of-enfeeblement':
    'A black ray sapping strength, target’s weapon drooping, necrotic magic',
  'spells:stinking-cloud':
    'A nauseating yellow cloud filling a corridor, coughing silhouettes, foul conjuration',
  'spells:mage-armor':
    'Shimmering force armor forming over a wizard’s robes, faint runes, study light, protective magic',
  'spells:fire-bolt':
    'A bolt of fire streaking from a fingertip, training yard, simple evocation cantrip',
  'spells:sacred-flame':
    'A column of sacred flame descending on a foe, temple light, divine cantrip',
  'spells:guidance':
    'A faint guiding light on an ally’s brow, quiet blessing, soft divine magic',
  'spells:prestidigitation':
    'Minor magical tricks, sparks, floating crumbs, and a cleaned cloak, tavern table, playful cantrip',
  'spells:druidcraft':
    'A druid coaxing a flower to bloom and a breeze to turn, grove, gentle nature cantrip',
  'spells:thaumaturgy':
    'A priest’s voice booming as flames flicker and doors tremble, temple, divine cantrip spectacle',
  'spells:vicious-mockery':
    'A bard’s cutting words made visible as psychic sparks, tavern stage, sharp enchantment',
  'spells:hunters-mark':
    'A glowing hunter’s mark on a distant quarry, forest dusk, ranger magic',
  'spells:divine-smite':
    'A paladin’s weapon erupting in holy radiance on impact, battlefield, divine strike',
  'spells:bless':
    'Allies outlined in soft golden blessing light, chapel, hopeful enchantment',
  'spells:bane':
    'Foes outlined in dull misfortune haze, battlefield, oppressive enchantment',
  'spells:haste':
    'A hasted figure blurred with speed, afterimages, courtyard, transmutation rush',
  'spells:slow':
    'Figures moving as if through honey, dragging afterimages, courtyard, temporal magic',
  'spells:web':
    'Thick magical webs filling a corridor, trapped silhouettes, dungeon, conjured restraint',
  'spells:entangle':
    'Grasping vines erupting from the ground, forest fight, nature conjuration',
  'spells:fog-cloud':
    'A dense fog cloud swallowing a street, lanterns as faint orbs, obscuring magic',
  'spells:daylight':
    'A sphere of daylight blooming underground, dungeon suddenly bright, radiant magic',
  'spells:light':
    'An object glowing with steady magical light, dark room, simple illumination',
  'spells:dancing-lights':
    'Four floating lights drifting like fireflies, night path, playful illusion',
  'spells:minor-illusion':
    'A small illusory image hovering above a palm, study, subtle illusion',
  'spells:major-image':
    'A large illusory creature standing in a hall, convincing until touched, grand illusion',
  'spells:silent-image':
    'A silent illusory scene, no sound implied, hall, visual illusion',
  'spells:mirror-image':
    'Three illusory duplicates of a caster, overlapping silhouettes, duel, defensive illusion',
  'spells:blur':
    'A caster’s outline smearing and shifting, hard to strike, defensive illusion',
  'spells:greater-invisibility':
    'A fully invisible combatant suggested by disturbed dust and a floating weapon, advanced illusion',
  'spells:see-invisibility':
    'A caster seeing hidden figures outlined in faint light, revealed lurkers, divination',
  'spells:detect-magic':
    'Magical auras glowing around objects in a vault, colorful divination sight',
  'spells:identify':
    'A mage studying an item as runes reveal its nature, workshop, divination',
  'spells:scrying':
    'A scrying pool showing a distant scene, dark chamber, divination vision',
  'spells:teleport':
    'A group vanishing in a ring of teleportation light, circle of runes, travel magic',
  'spells:dimension-door':
    'A doorway of light opening in midair, caster stepping through, conjuration travel',
  'spells:plane-shift':
    'A planar rift opening to another world, swirling colors, dangerous travel magic',
  'spells:gate':
    'A massive planar gate, otherworldly landscape beyond, epic conjuration',
  'spells:banishment':
    'A creature pulled toward a planar rift, banishment light, abjuration',
  'spells:dispel-magic':
    'Ongoing magic unraveling into sparks, dispel glyph, abjuration',
  'spells:antimagic-field':
    'A zone where magic dies, dull air and extinguished lights, abjuration void',
  'spells:globe-of-invulnerability':
    'A shimmering globe shielding a caster from incoming spells, defensive abjuration',
  'spells:wall-of-fire':
    'A towering wall of fire splitting a battlefield, heat shimmer, evocation barrier',
  'spells:wall-of-force':
    'An invisible wall of force revealed by dust and sparks, barrier magic',
  'spells:wall-of-ice':
    'A wall of ice rising from the ground, frost mist, cold barrier',
  'spells:wall-of-stone':
    'A wall of stone erupting from the earth, dust, transmutation barrier',
  'spells:wall-of-thorns':
    'A wall of living thorns, forest battlefield, nature barrier',
  'spells:ice-storm':
    'Hail and ice crashing from a sudden storm, frozen courtyard, cold evocation',
  'spells:call-lightning':
    'A storm called by a druid, lightning striking on command, open field',
  'spells:chain-lightning':
    'Lightning leaping from target to target, branching arcs, storm hall',
  'spells:burning-hands':
    'A fan of flame from outstretched hands, close evocation, training yard',
  'spells:scorching-ray':
    'Multiple rays of fire streaking from a caster, hot action, evocation',
  'spells:fire-storm':
    'A storm of fire columns across a battlefield, apocalyptic evocation',
  'spells:flame-strike':
    'A column of divine fire descending, temple battlefield, sacred evocation',
  'spells:flame-blade':
    'A blade of pure fire in a druid’s hand, grove night, nature evocation',
  'spells:produce-flame':
    'A flame hovering in a druid’s palm, night camp, simple fire magic',
  'spells:continual-flame':
    'A torch burning with endless magical flame, no fuel, dungeon sconce',
  'spells:faerie-fire':
    'Figures outlined in colorful faerie fire, forest night, revealing magic',
  'spells:moonbeam-grove':
    'A moonbeam in a grove, silver light, nature magic',
  'spells:starry-wisp':
    'A mote of starlight darting from a caster, night, radiant cantrip',
  'spells:guiding-bolt':
    'A bolt of guiding light striking and leaving a glowing mark, divine evocation',
  'spells:shatter':
    'A sudden burst of destructive sound, cracking stone and glass, sonic magic',
  'spells:thunderwave':
    'A wave of thunder blasting outward, debris flying, sonic evocation',
  'spells:shocking-grasp':
    'Electricity arcing from a grabbing hand, close lightning cantrip',
  'spells:ray-of-frost':
    'A ray of frost, ice forming on the target, cold cantrip',
  'spells:acid-splash':
    'A splash of magical acid, sizzling stone, corrosive cantrip',
  'spells:acid-arrow':
    'A shimmering green acid arrow in flight, corrosive magic',
  'spells:vitriolic-sphere':
    'A sphere of acid bursting, green corrosive splash, evocation',
  'spells:chromatic-orb':
    'A chromatic orb shifting elemental colors in a caster’s hand, versatile evocation',
  'spells:sorcerous-burst':
    'A burst of innate sorcerous energy, raw colorful magic, action',
  'spells:magic-weapon':
    'A weapon glowing as magic settles into the metal, forge light, transmutation',
  'spells:shillelagh':
    'A wooden club hardening and glowing with nature magic, grove, druid weapon',
  'spells:barkskin':
    'Skin taking on bark texture, protective nature magic, forest',
  'spells:stoneskin':
    'Skin taking on stone texture, protective transmutation, mountain',
  'spells:enlarge-reduce':
    'A figure growing or shrinking in a swirl of transmutation light, courtyard',
  'spells:alter-self':
    'A figure’s features shifting, transmutation glow, mirror hall',
  'spells:gaseous-form':
    'A figure dissolving into a cloud of mist, corridor, transmutation escape',
  'spells:spider-climb':
    'A figure climbing a wall like a spider, dungeon, transmutation',
  'spells:water-breathing':
    'Figures breathing underwater, gills of magic light, reef, transmutation',
  'spells:water-walk':
    'Figures walking on water, ripples, lake, transmutation',
  'spells:feather-fall':
    'Figures drifting slowly downward, cliff, gentle transmutation',
  'spells:jump':
    'A figure leaping impossibly high, courtyard, transmutation',
  'spells:longstrider':
    'A traveler’s stride lengthening with magic, road, transmutation',
  'spells:expeditious-retreat':
    'A figure sprinting with magical speed, alley, transmutation escape',
  'spells:levitate':
    'A figure floating upward, courtyard, transmutation',
  'spells:fly-sky':
    'A figure flying over a city, wind, transmutation flight',
  'spells:wind-walk':
    'Figures becoming clouds of mist traveling on the wind, sky, transmutation',
  'spells:gaseous-escape':
    'Mist slipping under a door, escape magic',
  'spells:pass-without-trace':
    'Travelers leaving no footprints, forest, stealth magic',
  'spells:passwall':
    'A passage opening through solid stone, dungeon, transmutation',
  'spells:meld-into-stone':
    'A figure merging into a stone wall, temple, transmutation',
  'spells:stone-shape':
    'Stone flowing like clay under a caster’s hands, workshop, transmutation',
  'spells:move-earth':
    'Earth reshaping in waves, landscape magic',
  'spells:control-water':
    'Water rising and parting at a caster’s command, shore, transmutation',
  'spells:control-weather':
    'Weather changing over a valley, storm to sun, epic transmutation',
  'spells:earthquake':
    'The ground splitting, buildings shaking, cataclysmic transmutation',
  'spells:tsunami':
    'A massive magical wave, coast, cataclysmic conjuration',
  'spells:storm-of-vengeance':
    'A divine storm of acid, lightning, and hail, apocalyptic sky',
  'spells:incendiary-cloud':
    'A burning cloud of fire and smoke, battlefield, conjuration',
  'spells:delayed-blast-fireball':
    'A bead of fire waiting to explode, tense courtyard, delayed evocation',
  'spells:freezing-sphere':
    'A freezing sphere of ice, winter magic, evocation',
  'spells:sleet-storm':
    'Sleet and ice covering a field, slippery storm, conjuration',
  'spells:ice-knife':
    'A shard of ice flying and bursting, cold conjuration',
  'spells:cone-of-cold-staff':
    'Cold blasting from a staff, frost, winter magic',
  'spells:fire-shield':
    'A caster wreathed in flames or frost as a shield, protective evocation',
  'spells:armor-of-agathys':
    'Frost armor forming over a warlock, retaliatory cold, pact magic',
  'spells:arms-of-hadar':
    'Dark tendrils of Hadar lashing out, eldritch warlock magic',
  'spells:hunger-of-hadar':
    'A sphere of hungry void and cold, eldritch darkness, warlock magic',
  'spells:arms-of-the-void':
    'Void tendrils, eldritch horror magic',
  'spells:summon-dragon':
    'A spectral dragon forming from conjured light, summoning circle',
  'spells:conjure-animals':
    'Spectral animals appearing around a druid, forest, conjuration',
  'spells:conjure-elemental':
    'An elemental forming from a summoning circle, conjuration',
  'spells:conjure-celestial':
    'A celestial appearing in radiant light, conjuration',
  'spells:conjure-fey':
    'A fey appearing in a ring of flowers and light, conjuration',
  'spells:conjure-woodland-beings':
    'Woodland beings appearing among trees, conjuration',
  'spells:conjure-minor-elementals':
    'Small elementals appearing, conjuration',
  'spells:find-familiar':
    'A familiar appearing, owl or cat or imp, ritual circle, conjuration',
  'spells:find-steed':
    'A magical steed appearing, noble mount, conjuration',
  'spells:phantom-steed':
    'A phantom steed of mist and light, night road, illusion mount',
  'spells:unseen-servant':
    'An unseen servant implied by floating dishes, dining hall, conjuration',
  'spells:floating-disk':
    'A floating disk of force carrying goods, travel, conjuration',
  'spells:mage-hand':
    'A spectral hand lifting an object, study, cantrip',
  'spells:arcane-hand':
    'A large spectral hand of force, evocation',
  'spells:arcane-sword':
    'A floating sword of force, evocation',
  'spells:faithful-hound':
    'A spectral hound standing guard, conjuration',
  'spells:guardian-of-faith':
    'A spectral guardian of faith, sacred conjuration',
  'spells:planar-ally':
    'A planar ally arriving, celestial or fiend, conjuration',
  'spells:planar-binding':
    'A bound planar creature in a magic circle, abjuration',
  'spells:magic-circle':
    'A protective magic circle on the floor, abjuration',
  'spells:hallow':
    'A hallowed temple, sacred light, abjuration',
  'spells:forbiddance':
    'A forbidden zone, ward light, abjuration',
  'spells:guards-and-wards':
    'A wizard tower layered with wards, abjuration',
  'spells:private-sanctum':
    'A private sanctum, muffled and warded room, abjuration',
  'spells:alarm':
    'A magical alarm ward, faint glyph, abjuration',
  'spells:arcane-lock':
    'A magically locked door, glowing seal, abjuration',
  'spells:knock':
    'A lock bursting open with magic, transmutation',
  'spells:glyph-of-warding':
    'A glyph of warding on a floor, hidden magic, abjuration',
  'spells:symbol':
    'A powerful magical symbol, abjuration',
  'spells:contingency':
    'A contingent spell waiting, layered wards, abjuration',
  'spells:sequester':
    'A figure hidden in magical stasis, transmutation',
  'spells:imprisonment':
    'A figure sealed in magical imprisonment, abjuration',
  'spells:forcecage':
    'A cage of force, evocation prison',
  'spells:resilient-sphere':
    'A sphere of force enclosing a figure, abjuration',
  'spells:tiny-hut':
    'A tiny hut of force, camp, evocation shelter',
  'spells:magnificent-mansion':
    'A magnificent mansion appearing, conjuration dwelling',
  'spells:demiplane':
    'A door to a demiplane, conjuration',
  'spells:rope-trick':
    'A rope rising into an extradimensional space, transmutation',
  'spells:secret-chest':
    'A secret chest hidden on the ethereal, conjuration',
  'spells:instant-summons':
    'An item instantly summoned to hand, conjuration',
  'spells:drawmij-instant-summons':
    'An item appearing in a flash, conjuration',
  'spells:teleportation-circle':
    'A teleportation circle glowing, travel magic',
  'spells:word-of-recall':
    'A recall to a sanctuary, sacred travel',
  'spells:transport-via-plants':
    'Stepping through a tree to another tree, nature travel',
  'spells:tree-stride':
    'Striding from tree to tree, nature travel',
  'spells:etherealness':
    'A figure becoming ethereal, translucent, conjuration',
  'spells:astral-projection':
    'A silver cord and astral form leaving the body, cosmic travel',
  'spells:blink':
    'A figure blinking between planes, transmutation',
  'spells:misty-escape':
    'A misty escape, teleport',
  'spells:thunder-step':
    'A thunderous teleport, sonic travel',
  'spells:far-step':
    'A far step teleport, travel magic',
  'spells:scatter':
    'Figures scattered by magic, conjuration',
  'spells:mass-suggestion':
    'A crowd following a suggestion, enchantment',
  'spells:suggestion':
    'A whispered suggestion, enchantment',
  'spells:command':
    'A commanding word, enchantment',
  'spells:charm-person':
    'A charming smile and soft magic, enchantment',
  'spells:charm-monster':
    'Charming a monster, enchantment',
  'spells:dominate-person':
    'Dominating a person, enchantment',
  'spells:dominate-beast':
    'Dominating a beast, enchantment',
  'spells:dominate-monster':
    'Dominating a monster, enchantment',
  'spells:hold-person':
    'A person held rigid by magic, enchantment',
  'spells:hold-monster':
    'A monster held rigid by magic, enchantment',
  'spells:sleep':
    'Figures falling asleep, enchantment',
  'spells:calm-emotions':
    'Calm settling over a crowd, enchantment',
  'spells:heroism':
    'A hero outlined in courage light, enchantment',
  'spells:aid':
    'Allies strengthened by aid, abjuration',
  'spells:beacon-of-hope':
    'A beacon of hope, hopeful light, abjuration',
  'spells:aura-of-life':
    'An aura of life, protective light, abjuration',
  'spells:death-ward':
    'A death ward, protective light against death, abjuration',
  'spells:warding-bond':
    'A warding bond between two figures, abjuration',
  'spells:sanctuary':
    'A sanctuary ward, attackers hesitating, abjuration',
  'spells:shield-of-faith':
    'A shield of faith, spectral protection, abjuration',
  'spells:protection-from-energy':
    'Protection from elemental energy, abjuration',
  'spells:protection-from-evil-and-good':
    'Protection from otherworldly beings, abjuration',
  'spells:protection-from-poison':
    'Protection from poison, abjuration',
  'spells:resistance':
    'A resistance blessing, abjuration',
  'spells:enhance-ability':
    'An enhanced ability, glowing strength or grace, transmutation',
  'spells:enlarge':
    'A figure growing larger, transmutation',
  'spells:reduce':
    'A figure shrinking, transmutation',
  'spells:darkvision':
    'Eyes glowing with darkvision, night sight, transmutation',
  'spells:see-invisible':
    'Seeing the invisible, divination',
  'spells:true-seeing':
    'True seeing, revealing illusions, divination',
  'spells:foresight':
    'Foresight, glimpses of the future, divination',
  'spells:divination':
    'A divination ritual, omens, divination',
  'spells:augury':
    'An augury, omen bones or cards, divination',
  'spells:commune':
    'Communing with a deity, sacred light, divination',
  'spells:commune-with-nature':
    'Communing with nature, grove, divination',
  'spells:contact-other-plane':
    'Contacting another plane, risky divination',
  'spells:legend-lore':
    'Legend lore, visions of the past, divination',
  'spells:locate-object':
    'Locating an object, glowing trail, divination',
  'spells:locate-creature':
    'Locating a creature, glowing trail, divination',
  'spells:locate-animals-or-plants':
    'Locating animals or plants, nature divination',
  'spells:find-the-path':
    'Finding the path, glowing trail, divination',
  'spells:find-traps':
    'Finding traps, highlighted danger, divination',
  'spells:detect-evil-and-good':
    'Detecting otherworldly beings, glowing auras, divination',
  'spells:detect-poison-and-disease':
    'Detecting poison and disease, sickly glow, divination',
  'spells:detect-thoughts':
    'Detecting thoughts, faint mind-light, divination',
  'spells:clairvoyance':
    'Clairvoyance, seeing a distant place, divination',
  'spells:arcane-eye':
    'An arcane eye floating, invisible scout, divination',
  'spells:sending':
    'A sending, whispered message across distance, divination',
  'spells:message':
    'A whispered message, transmutation',
  'spells:tongues':
    'Tongues, understanding all speech, divination',
  'spells:comprehend-languages':
    'Comprehending languages, glowing script, divination',
  'spells:speak-with-animals':
    'Speaking with animals, forest, divination',
  'spells:speak-with-plants':
    'Speaking with plants, grove, divination',
  'spells:animal-messenger':
    'An animal messenger, bird carrying a message, enchantment',
  'spells:animal-friendship':
    'Animal friendship, gentle bond, enchantment',
  'spells:animal-shapes':
    'Animal shapes, mass transformation, transmutation',
  'spells:awaken':
    'Awakening a plant or beast, new intelligence, transmutation',
  'spells:plant-growth':
    'Plant growth, sudden lush vegetation, transmutation',
  'spells:goodberry':
    'Goodberries glowing, nature conjuration',
  'spells:create-food-and-water':
    'Food and water appearing, conjuration',
  'spells:create-or-destroy-water':
    'Water appearing or vanishing, transmutation',
  'spells:purify-food-and-drink':
    'Purifying food and drink, cleansing light, transmutation',
  'spells:heroes-feast':
    'A heroes’ feast, abundant magical meal, conjuration',
  'spells:magnificent-feast':
    'A magnificent feast, conjuration',
  'spells:heroes-feast-hall':
    'A feast hall of heroes, conjuration',
  'spells:prayer-of-healing':
    'A prayer of healing, group restoration, abjuration',
  'spells:mass-cure-wounds':
    'Mass cure wounds, golden light over many, abjuration',
  'spells:mass-healing-word':
    'Mass healing word, swift group healing, abjuration',
  'spells:mass-heal':
    'Mass heal, overwhelming restorative light, abjuration',
  'spells:heal':
    'Heal, powerful restorative light, abjuration',
  'spells:greater-restoration':
    'Greater restoration, cleansing light, abjuration',
  'spells:lesser-restoration':
    'Lesser restoration, gentle cleansing, abjuration',
  'spells:regenerate':
    'Regenerate, limbs restoring, transmutation',
  'spells:resurrection':
    'Resurrection, life returning, necromancy restoration',
  'spells:true-resurrection':
    'True resurrection, complete return to life, sacred restoration',
  'spells:reincarnate':
    'Reincarnate, a new body forming, nature restoration',
  'spells:gentle-repose':
    'Gentle repose, a body preserved, quiet necromancy',
  'spells:spare-the-dying':
    'Spare the dying, stabilizing light, gentle necromancy',
  'spells:remove-curse':
    'Remove curse, dark sigils breaking, abjuration',
  'spells:dispel-evil-and-good':
    'Dispel evil and good, banishing light, abjuration',
  'spells:holy-aura':
    'Holy aura, sacred protection, abjuration',
  'spells:divine-word':
    'Divine word, overwhelming sacred speech, evocation',
  'spells:divine-favor':
    'Divine favor, weapon glowing, transmutation',
  'spells:searing-smite':
    'Searing smite, flaming weapon, evocation',
  'spells:shining-smite':
    'Shining smite, radiant weapon, transmutation',
  'spells:branding-smite':
    'A branding smite, glowing mark, evocation',
  'spells:wrathful-smite':
    'Wrathful smite, fearful strike, evocation',
  'spells:thunderous-smite':
    'Thunderous smite, sonic strike, evocation',
  'spells:blinding-smite':
    'Blinding smite, flash of light, evocation',
  'spells:staggering-smite':
    'Staggering smite, psychic strike, evocation',
  'spells:banishing-smite':
    'Banishing smite, planar strike, abjuration',
  'spells:ensnaring-strike':
    'Ensnaring strike, vines on a weapon, conjuration',
  'spells:hail-of-thorns':
    'Hail of thorns, bursting thorns, conjuration',
  'spells:lightning-arrow':
    'Lightning arrow, electric shot, transmutation',
  'spells:conjure-barrage':
    'Conjure barrage, many spectral weapons, conjuration',
  'spells:conjure-volley':
    'Conjure volley, rain of spectral weapons, conjuration',
  'spells:swift-quiver':
    'Swift quiver, endless arrows, transmutation',
  'spells:flame-arrows':
    'Flame arrows, burning shots, transmutation',
  'spells:magic-stone':
    'Magic stones glowing, transmutation',
  'spells:elemental-weapon':
    'Elemental weapon, elemental energy on a blade, transmutation',
  'spells:holy-weapon':
    'Holy weapon, radiant blade, evocation',
  'spells:shadow-blade':
    'Shadow blade, blade of darkness, illusion',
  'spells:shadow-of-moil':
    'Shadow of moil, flame-like shadows, necromancy',
  'spells:spirit-shroud':
    'Spirit shroud, spirits around a caster, necromancy',
  'spells:summon-undead':
    'Summon undead, necromantic summoning',
  'spells:summon-fiend':
    'Summon fiend, infernal summoning',
  'spells:summon-celestial':
    'Summon celestial, radiant summoning',
  'spells:summon-fey':
    'Summon fey, fey summoning',
  'spells:summon-elemental':
    'Summon elemental, elemental summoning',
  'spells:summon-aberration':
    'Summon aberration, eldritch summoning',
  'spells:summon-construct':
    'Summon construct, construct summoning',
  'spells:summon-beast':
    'Summon beast, beast summoning',
  'spells:summon-shadowspawn':
    'Summon shadowspawn, shadow summoning',
  'spells:danse-macabre':
    'Danse macabre, dancing undead, necromancy',
  'spells:negative-energy-flood':
    'Negative energy flood, necrotic wave, necromancy',
  'spells:enervation':
    'Enervation, life-draining beam, necromancy',
  'spells:soul-cage':
    'Soul cage, trapped soul, necromancy',
  'spells:abi-dalzim-horrid-wilting':
    'Horrid wilting, moisture stolen, necromancy',
  'spells:maddening-darkness':
    'Maddening darkness, screaming void, evocation',
  'spells:mental-prison':
    'Mental prison, illusory cell, illusion',
  'spells:synaptic-static':
    'Synaptic static, psychic burst, enchantment',
  'spells:psychic-scream':
    'Psychic scream, mental shockwave, enchantment',
  'spells:mind-spike':
    'Mind spike, psychic needle, divination',
  'spells:mind-blank':
    'Mind blank, protected thoughts, abjuration',
  'spells:feeblemind':
    'Feeblemind, shattered intellect, enchantment',
  'spells:modify-memory':
    'Modify memory, rewriting recollection, enchantment',
  'spells:geas':
    'Geas, binding command, enchantment',
  'spells:compulsion':
    'Compulsion, forced movement, enchantment',
  'spells:confusion':
    'Confusion, chaotic minds, enchantment',
  'spells:crown-of-madness':
    'Crown of madness, maddening crown, enchantment',
  'spells:hideous-laughter':
    'Hideous laughter, uncontrollable mirth, enchantment',
  'spells:irresistible-dance':
    'Irresistible dance, forced dancing, enchantment',
  'spells:enthrall':
    'Enthrall, captivated audience, enchantment',
  'spells:glibness':
    'Glibness, silver tongue, enchantment',
  'spells:zone-of-truth':
    'Zone of truth, revealing light, enchantment',
  'spells:detect-magic-aura':
    'Detect magic aura, glowing items, divination',
  'spells:nystul-magic-aura':
    'Magic aura disguise, illusion',
  'spells:arcanist-magic-aura':
    'Arcanist’s magic aura, disguised magic, illusion',
  'spells:nondetection':
    'Nondetection, hidden from scrying, abjuration',
  'spells:mind-blank-ward':
    'Mind blank ward, protected mind, abjuration',
  'spells:sequester-hidden':
    'Sequestered figure, hidden stasis, transmutation',
  'spells:imprisonment-seal':
    'Imprisonment seal, magical prison, abjuration',
  'spells:maze':
    'Maze, extradimensional labyrinth, conjuration',
  'spells:demiplane-door':
    'Demiplane door, conjuration',
  'spells:magnificent-mansion-door':
    'Magnificent mansion door, conjuration',
  'spells:tiny-hut-camp':
    'Tiny hut camp, shelter magic',
  'spells:leomund-tiny-hut':
    'Leomund’s tiny hut, camp shelter',
  'spells:rope-trick-space':
    'Rope trick space, extradimensional hide',
  'spells:secret-chest-ethereal':
    'Secret chest, ethereal storage',
  'spells:drawmij-chest':
    'Instant summons chest, conjuration',
  'spells:teleport-circle':
    'Teleport circle, travel magic',
  'spells:plane-shift-rift':
    'Plane shift rift, planar travel',
  'spells:gate-portal':
    'Gate portal, planar door',
  'spells:banishment-rift':
    'Banishment rift, planar exile',
  'spells:planar-binding-circle':
    'Planar binding circle, bound outsider',
  'spells:magic-circle-ward':
    'Magic circle ward, protective ring',
  'spells:hallow-temple':
    'Hallow temple, sacred ground',
  'spells:forbiddance-ward':
    'Forbiddance ward, forbidden zone',
  'spells:guards-wards-tower':
    'Guards and wards tower, layered magic',
  'spells:private-sanctum-room':
    'Private sanctum room, muffled ward',
  'spells:alarm-glyph':
    'Alarm glyph, warning magic',
  'spells:arcane-lock-door':
    'Arcane lock door, sealed magic',
  'spells:knock-lock':
    'Knock lock, bursting seal',
  'spells:glyph-warding-floor':
    'Glyph of warding floor, hidden trap magic',
  'spells:symbol-floor':
    'Symbol floor, powerful ward',
  'spells:contingency-ward':
    'Contingency ward, waiting spell',
  'spells:sequester-stasis':
    'Sequester stasis, hidden figure',
  'spells:imprisonment-prison':
    'Imprisonment prison, sealed fate',
  'spells:forcecage-prison':
    'Forcecage prison, force bars',
  'spells:resilient-sphere-prison':
    'Resilient sphere, force bubble',
  'spells:wall-force-barrier':
    'Wall of force barrier, invisible wall',
  'spells:wall-fire-barrier':
    'Wall of fire barrier, flame wall',
  'spells:wall-ice-barrier':
    'Wall of ice barrier, frost wall',
  'spells:wall-stone-barrier':
    'Wall of stone barrier, rock wall',
  'spells:wall-thorns-barrier':
    'Wall of thorns barrier, living wall',
  'spells:blade-barrier':
    'Blade barrier, whirling blades of force, evocation',
  'spells:wind-wall':
    'Wind wall, roaring barrier of air, evocation',
  'spells:gust-of-wind':
    'Gust of wind, blasting air, evocation',
  'spells:fog-cloud-street':
    'Fog cloud street, obscuring mist',
  'spells:sleet-storm-field':
    'Sleet storm field, icy weather',
  'spells:ice-storm-hail':
    'Ice storm hail, freezing barrage',
  'spells:control-weather-sky':
    'Control weather sky, changing climate',
  'spells:control-water-shore':
    'Control water shore, rising tide',
  'spells:create-destroy-water':
    'Create or destroy water, summoned water',
  'spells:tsunami-coast':
    'Tsunami coast, massive wave',
  'spells:earthquake-city':
    'Earthquake city, splitting ground',
  'spells:move-earth-landscape':
    'Move earth landscape, reshaped hills',
  'spells:transmute-rock':
    'Transmute rock, stone to mud, transmutation',
  'spells:flesh-to-stone':
    'Flesh to stone, petrifying magic, transmutation',
  'spells:stone-to-flesh':
    'Stone to flesh, restoring petrified figures, transmutation',
  'spells:disintegrate':
    'Disintegrate, a figure dissolving into dust, transmutation',
  'spells:reverse-gravity':
    'Reverse gravity, figures falling upward, transmutation',
  'spells:telekinesis':
    'Telekinesis, objects floating by will, transmutation',
  'spells:animate-objects':
    'Animate objects, furniture coming alive, transmutation',
  'spells:fabricate':
    'Fabricate, raw materials becoming finished goods, transmutation',
  'spells:creation':
    'Creation, objects forming from shadow-stuff, illusion',
  'spells:major-creation':
    'Major creation, lasting created objects, illusion',
  'spells:minor-creation':
    'Minor creation, temporary created objects, illusion',
  'spells:programmed-illusion':
    'Programmed illusion, repeating scene, illusion',
  'spells:mirage-arcane':
    'Mirage arcane, landscape illusion, illusion',
  'spells:hallucinatory-terrain':
    'Hallucinatory terrain, false landscape, illusion',
  'spells:seeming':
    'Seeming, disguised group, illusion',
  'spells:disguise-self':
    'Disguise self, altered appearance, illusion',
  'spells:alter-self-shift':
    'Alter self, shifting features, transmutation',
  'spells:polymorph-beast':
    'Polymorph into a beast, transmutation',
  'spells:true-polymorph-form':
    'True polymorph, complete new form, transmutation',
  'spells:shapechange':
    'Shapechange, shifting forms, transmutation',
  'spells:animal-shapes-herd':
    'Animal shapes herd, mass beast forms, transmutation',
  'spells:mass-polymorph':
    'Mass polymorph, many transformations, transmutation',
  'spells:true-seeing-reveal':
    'True seeing reveal, hidden truths, divination',
  'spells:foresight-glimpse':
    'Foresight glimpse, future vision, divination',
  'spells:wish-cosmic':
    'Wish cosmic, reality rewriting, conjuration',
  'spells:miracle':
    'Miracle, divine intervention, conjuration',
  'spells:divine-intervention':
    'Divine intervention, godly light, sacred magic',
  'spells:gate-divine':
    'Divine gate, celestial portal, conjuration',
  'spells:planar-ally-celestial':
    'Planar ally celestial, radiant arrival, conjuration',
  'spells:conjure-celestial-light':
    'Conjure celestial light, radiant being, conjuration',
  'spells:spirit-guardians-orbit':
    'Spirit guardians orbit, sacred spirits, conjuration',
  'spells:spiritual-weapon-float':
    'Spiritual weapon float, radiant weapon, evocation',
  'spells:guardian-of-faith-spirit':
    'Guardian of faith spirit, sacred sentinel, conjuration',
  'spells:holy-aura-glow':
    'Holy aura glow, sacred protection, abjuration',
  'spells:beacon-hope-light':
    'Beacon of hope light, hopeful radiance, abjuration',
  'spells:aura-life-glow':
    'Aura of life glow, protective vitality, abjuration',
  'spells:death-ward-glow':
    'Death ward glow, protection from death, abjuration',
  'spells:sanctuary-ward':
    'Sanctuary ward, peaceful protection, abjuration',
  'spells:shield-faith-glow':
    'Shield of faith glow, spectral shield, abjuration',
  'spells:bless-gold':
    'Bless gold, golden blessing, enchantment',
  'spells:heroism-courage':
    'Heroism courage, brave light, enchantment',
  'spells:aid-strength':
    'Aid strength, bolstered allies, abjuration',
  'spells:prayer-healing-group':
    'Prayer of healing group, restorative rite, abjuration',
  'spells:mass-heal-light':
    'Mass heal light, overwhelming restoration, abjuration',
  'spells:heal-light':
    'Heal light, powerful restoration, abjuration',
  'spells:cure-wounds-hands':
    'Cure wounds hands, healing touch, abjuration',
  'spells:healing-word-call':
    'Healing word call, swift restoration, abjuration',
  'spells:spare-dying-stabilize':
    'Spare the dying stabilize, gentle light, necromancy',
  'spells:revivify-diamonds':
    'Revivify diamonds, urgent revival, necromancy',
  'spells:raise-dead-rite':
    'Raise dead rite, temple revival, necromancy',
  'spells:resurrection-rite':
    'Resurrection rite, full return, necromancy',
  'spells:true-resurrection-rite':
    'True resurrection rite, complete return, necromancy',
  'spells:reincarnate-new-body':
    'Reincarnate new body, nature revival, necromancy',
  'spells:gentle-repose-preserve':
    'Gentle repose preserve, quiet preservation, necromancy',
  'spells:remove-curse-break':
    'Remove curse break, sigils shattering, abjuration',
  'spells:greater-restoration-cleanse':
    'Greater restoration cleanse, deep healing, abjuration',
  'spells:lesser-restoration-cleanse':
    'Lesser restoration cleanse, gentle healing, abjuration',
  'spells:regenerate-limbs':
    'Regenerate limbs, restoring flesh, transmutation',
  'spells:power-word-heal':
    'Power word heal, instant restoration, enchantment',
  'spells:power-word-stun':
    'Power word stun, stunning word, enchantment',
  'spells:power-word-kill-fatal':
    'Power word kill, fatal word, enchantment',
  'spells:divine-word-speech':
    'Divine word speech, sacred utterance, evocation',
  'spells:holy-weapon-radiance':
    'Holy weapon radiance, blessed blade, evocation',
  'spells:sunbeam-lance':
    'Sunbeam lance, solar ray, evocation',
  'spells:sunburst':
    'Sunburst, exploding sunlight, evocation',
  'spells:daylight-sphere':
    'Daylight sphere, underground sun, evocation',
  'spells:moonbeam-column':
    'Moonbeam column, lunar light, evocation',
  'spells:sacred-flame-column':
    'Sacred flame column, divine fire, evocation',
  'spells:flame-strike-column':
    'Flame strike column, holy fire, evocation',
  'spells:guiding-bolt-mark':
    'Guiding bolt mark, radiant shot, evocation',
  'spells:starry-wisp-mote':
    'Starry wisp mote, starlight shot, evocation',
  'spells:light-glow':
    'Light glow, magical illumination, evocation',
  'spells:dancing-lights-orbs':
    'Dancing lights orbs, floating lights, illusion',
  'spells:continual-flame-torch':
    'Continual flame torch, endless fire, evocation',
  'spells:produce-flame-palm':
    'Produce flame palm, held fire, conjuration',
  'spells:fire-bolt-streak':
    'Fire bolt streak, flaming shot, evocation',
  'spells:fireball-blast':
    'Fireball blast, explosive sphere, evocation',
  'spells:delayed-blast-bead':
    'Delayed blast bead, waiting explosion, evocation',
  'spells:meteor-swarm-sky':
    'Meteor swarm sky, falling stars, evocation',
  'spells:fire-storm-columns':
    'Fire storm columns, rain of fire, evocation',
  'spells:incendiary-cloud-burn':
    'Incendiary cloud burn, burning smoke, conjuration',
  'spells:wall-fire-heat':
    'Wall of fire heat, flame barrier, evocation',
  'spells:burning-hands-fan':
    'Burning hands fan, close flame, evocation',
  'spells:scorching-ray-beams':
    'Scorching ray beams, fire rays, evocation',
  'spells:flame-blade-sword':
    'Flame blade sword, fire weapon, evocation',
  'spells:heat-metal':
    'Heat metal, glowing hot armor, transmutation',
  'spells:searing-smite-flame':
    'Searing smite flame, burning strike, evocation',
  'spells:hellish-rebuke-fire':
    'Hellish rebuke fire, infernal retaliation, evocation',
  'spells:armor-agathys-frost':
    'Armor of Agathys frost, retaliatory ice, abjuration',
  'spells:fire-shield-wreathe':
    'Fire shield wreathe, elemental cloak, evocation',
  'spells:protection-energy-ward':
    'Protection from energy ward, elemental shield, abjuration',
  'spells:absorb-elements':
    'Absorb elements, catching elemental energy, abjuration',
  'spells:protection-poison-ward':
    'Protection from poison ward, cleansing shield, abjuration',
  'spells:detect-poison-glow':
    'Detect poison glow, revealing toxins, divination',
  'spells:purify-food-cleanse':
    'Purify food cleanse, cleansing light, transmutation',
  'spells:lesser-restoration-poison':
    'Lesser restoration poison, curing toxins, abjuration',
  'spells:protection-evil-ward':
    'Protection from evil and good ward, otherworldly shield, abjuration',
  'spells:detect-evil-auras':
    'Detect evil and good auras, revealing outsiders, divination',
  'spells:dispel-evil-banish':
    'Dispel evil and good banish, sacred dismissal, abjuration',
  'spells:magic-circle-protect':
    'Magic circle protect, warding ring, abjuration',
  'spells:hallow-sacred':
    'Hallow sacred, consecrated ground, abjuration',
  'spells:forbiddance-block':
    'Forbiddance block, barred outsiders, abjuration',
  'spells:banishment-exile':
    'Banishment exile, planar expulsion, abjuration',
  'spells:planar-binding-hold':
    'Planar binding hold, trapped outsider, abjuration',
  'spells:magic-jar-soul':
    'Magic jar soul, trapped spirit, necromancy',
  'spells:soul-cage-trap':
    'Soul cage trap, imprisoned spirit, necromancy',
  'spells:imprisonment-bind':
    'Imprisonment bind, sealed captive, abjuration',
  'spells:maze-labyrinth':
    'Maze labyrinth, endless halls, conjuration',
  'spells:forcecage-bars':
    'Forcecage bars, force prison, evocation',
  'spells:resilient-sphere-bubble':
    'Resilient sphere bubble, force enclosure, abjuration',
  'spells:wall-force-invisible':
    'Wall of force invisible, unseen barrier, evocation',
  'spells:globe-invulnerability-shield':
    'Globe of invulnerability shield, spell-proof dome, abjuration',
  'spells:antimagic-field-void':
    'Antimagic field void, magic dying, abjuration',
  'spells:dispel-magic-unravel':
    'Dispel magic unravel, spells ending, abjuration',
  'spells:counterspell-clash':
    'Counterspell clash, interrupted magic, abjuration',
  'spells:remove-curse-cleanse':
    'Remove curse cleanse, breaking hexes, abjuration',
  'spells:bestow-curse-hex':
    'Bestow curse hex, dark sigils, necromancy',
  'spells:hex-mark':
    'Hex mark, misfortune brand, enchantment',
  'spells:bane-misfortune':
    'Bane misfortune, dull haze, enchantment',
  'spells:bless-fortune':
    'Bless fortune, golden luck, enchantment',
  'spells:guidance-nudge':
    'Guidance nudge, faint help, divination',
  'spells:resistance-ward':
    'Resistance ward, small protection, abjuration',
  'spells:enhance-ability-glow':
    'Enhance ability glow, empowered trait, transmutation',
  'spells:aid-bolster':
    'Aid bolster, extra vitality, abjuration',
  'spells:false-life-stolen':
    'False life stolen, necromantic vitality, necromancy',
  'spells:vampiric-touch-drain':
    'Vampiric touch drain, life stolen, necromancy',
  'spells:enervation-beam':
    'Enervation beam, draining ray, necromancy',
  'spells:harm-wither':
    'Harm wither, vitality collapse, necromancy',
  'spells:inflict-wounds-touch':
    'Inflict wounds touch, necrotic bloom, necromancy',
  'spells:chill-touch-hand':
    'Chill touch hand, grave cold, necromancy',
  'spells:ray-enfeeblement-sap':
    'Ray of enfeeblement sap, strength drain, necromancy',
  'spells:ray-sickness-green':
    'Ray of sickness green, nauseating ray, necromancy',
  'spells:poison-spray-mist':
    'Poison spray mist, toxic cloud, necromancy',
  'spells:cloudkill-gas':
    'Cloudkill gas, deadly fog, conjuration',
  'spells:stinking-cloud-foul':
    'Stinking cloud foul, nauseating haze, conjuration',
  'spells:contagion-disease':
    'Contagion disease, magical illness, necromancy',
  'spells:blight-wither':
    'Blight wither, dying plants, necromancy',
  'spells:circle-death-ring':
    'Circle of death ring, necrotic wave, necromancy',
  'spells:finger-death-lance':
    'Finger of death lance, killing ray, necromancy',
  'spells:power-kill-word':
    'Power word kill, fatal utterance, enchantment',
  'spells:disintegrate-dust':
    'Disintegrate dust, body to ash, transmutation',
  'spells:weird-nightmare':
    'Weird nightmare, shared terror, illusion',
  'spells:phantasmal-killer-fear':
    'Phantasmal killer fear, personal nightmare, illusion',
  'spells:fear-wave':
    'Fear wave, supernatural terror, illusion',
  'spells:eyebite-gaze':
    'Eyebite gaze, sickly stare, necromancy',
  'spells:darkness-sphere':
    'Darkness sphere, swallowed light, evocation',
  'spells:maddening-darkness-scream':
    'Maddening darkness scream, screaming void, evocation',
  'spells:hunger-hadar-void':
    'Hunger of Hadar void, hungry darkness, conjuration',
  'spells:arms-hadar-tendrils':
    'Arms of Hadar tendrils, eldritch limbs, conjuration',
  'spells:black-tentacles-grasp':
    'Black tentacles grasp, eldritch limbs, conjuration',
  'spells:eldritch-blast-beams':
    'Eldritch blast beams, pact force, evocation',
  'spells:hex-warlock':
    'Hex warlock, misfortune mark, enchantment',
  'spells:armor-agathys-ice':
    'Armor of Agathys ice, frost armor, abjuration',
  'spells:hellish-rebuke-flame':
    'Hellish rebuke flame, infernal burst, evocation',
  'spells:shadow-blade-dark':
    'Shadow blade dark, umbral sword, illusion',
  'spells:shadow-moil-flame':
    'Shadow of moil flame, dark fire, necromancy',
  'spells:spirit-shroud-ghosts':
    'Spirit shroud ghosts, circling spirits, necromancy',
  'spells:summon-undead-rise':
    'Summon undead rise, necromantic ally, necromancy',
  'spells:summon-fiend-arrive':
    'Summon fiend arrive, infernal ally, conjuration',
  'spells:summon-shadowspawn-shade':
    'Summon shadowspawn shade, umbral ally, conjuration',
  'spells:summon-aberration-alien':
    'Summon aberration alien, eldritch ally, conjuration',
  'spells:danse-macabre-dance':
    'Danse macabre dance, dancing dead, necromancy',
  'spells:animate-dead-rise':
    'Animate dead rise, skeletons standing, necromancy',
  'spells:create-undead-shape':
    'Create undead shape, forming ghouls, necromancy',
  'spells:speak-dead-whisper':
    'Speak with dead whisper, corpse answering, necromancy',
  'spells:negative-energy-wave':
    'Negative energy flood wave, necrotic tide, necromancy',
  'spells:horrid-wilting-dry':
    'Horrid wilting dry, stolen moisture, necromancy',
  'spells:abi-dalzim-wilt':
    'Abi-Dalzim’s horrid wilting, withering wave, necromancy',

  'magicItems:bag-of-holding':
    'A well-worn leather bag of holding sitting open on a merchant table, impossibly deep starry interior visible inside the mouth, brass buckles, a few ordinary items half-swallowed by the extra-dimensional dark, warm shop light, iconic wondrous item still life',
  'magicItems:vorpal-sword':
    'A legendary vorpal sword resting on black velvet, impossibly keen silver edge catching a thin line of light, elegant fuller, faint cutting wind around the blade, legendary weapon key visual',
  'magicItems:mysterious-deck':
    'A mysterious deck of ivory and vellum cards spilling from an ornate box, painted faces of moon, skull, throne, and void, candlelit fortune table, fateful wondrous item, dark omen atmosphere',
  'magicItems:staff-of-the-magi':
    'The staff of the magi, a tall arcane staff of pale wood and crystal, orbiting motes of many schools of magic, wizard’s sanctum, legendary arcane focus key visual',
  'magicItems:staff-of-power':
    'A staff of power, dark wood banded with silver, crackling with contained force, wizard’s hand implied, arcane vault, potent staff key visual',
  'magicItems:demon-armor':
    'Demon armor, black plate with clawed gauntlets and horned helm, faint abyssal glow in the joints, cursed presence, gothic armory, dark magic item',
  'magicItems:talisman-of-ultimate-evil':
    'A talisman of ultimate evil, blackened holy symbol inverted, sickly glow, chain of dark metal, altar of shadows, cursed relic',
  'magicItems:talisman-of-pure-good':
    'A talisman of pure good, radiant holy symbol, soft gold light, silver chain, sunlit altar, sacred relic',
  'magicItems:sphere-of-annihilation':
    'A sphere of annihilation, a perfect ball of absolute blackness hovering above a control talisman, light bending at the edge, vault of dread, legendary destructive relic',
  'magicItems:bag-of-devouring':
    'A bag of devouring, ordinary-looking sack whose mouth hints at teeth and hunger, spilled coins vanishing, dungeon treasure, cursed container',
  'magicItems:berserker-axe':
    'A berserker axe, heavy battleaxe with a restless cursed gleam, notched edge, blood-dark haft, armory gloom, cursed weapon',
  'magicItems:nine-lives-stealer':
    'A nine lives stealer sword, dark elegant blade with nine faint soul-lights along the fuller, gothic armory, cursed legendary weapon',
  'magicItems:staff-of-withering':
    'A staff of withering, blackened wood that seems to drink moisture, dead leaves at its base, necromantic relic',
  'magicItems:dagger-of-venom':
    'A dagger of venom, slender blade with a green sheen and a hollow fuller, vial-like pommel, assassin’s table, poisonous weapon',
  'magicItems:potion-of-poison':
    'A potion of poison disguised as a fine elixir, murky green liquid, elegant bottle, treacherous still life',
  'magicItems:armor-of-vulnerability':
    'Armor of vulnerability, handsome plate that hides a curse, faint wrongness in the reflections, cursed armor still life',
  'magicItems:mace-of-terror':
    'A mace of terror, dark iron head carved with screaming faces, oppressive aura, cursed weapon',
  'magicItems:wand-of-fear':
    'A wand of fear, pale bone wand, nightmare haze at the tip, cursed focus',
  'magicItems:wand-of-paralysis':
    'A wand of paralysis, rigid dark wand, frozen motes of light, restraining magic',
  'magicItems:pipes-of-haunting':
    'Pipes of haunting, eerie pan pipes, ghostly notes made visible as pale mist, haunted relic',
  'magicItems:rod-of-lordly-might':
    'A rod of lordly might, flanged mace-rod with a row of buttons, transforming silhouette, legendary rod',
  'magicItems:holy-avenger':
    'A holy avenger sword, radiant blade and sacred hilt, holy light, paladin relic',
  'magicItems:sun-blade':
    'A sun blade, sword hilt projecting a blade of pure radiance, sunlight glow, radiant weapon',
  'magicItems:flame-tongue':
    'A flame tongue sword, blade sheathed in living fire, forge light, flaming weapon',
  'magicItems:frost-brand':
    'A frost brand sword, icy blade shedding cold light, frost on the hilt, winter weapon',
  'magicItems:mace-of-disruption':
    'A mace of disruption, radiant mace shedding bright light, bane of undead, sacred weapon',
  'magicItems:deck-of-illusions':
    'A deck of illusions, illustrated cards spilling illusions of creatures into the air, wondrous deck',
  'magicItems:portable-hole':
    'A portable hole, black circle of cloth laid on stone revealing an extra-dimensional pit, wondrous item',
  'magicItems:handy-haversack':
    'A handy haversack, well-made backpack with extra-dimensional pockets, travel still life',
  'magicItems:cloak-of-invisibility':
    'A cloak of invisibility, fine cloak half-faded from sight, shimmering edges, wondrous garment',
  'magicItems:boots-of-speed':
    'Boots of speed, elegant boots with motion blur and wind trails, wondrous footwear',
  'magicItems:winged-boots':
    'Winged boots, boots with small feathered wings at the ankles, sky light, wondrous footwear',
  'magicItems:carpet-of-flying':
    'A carpet of flying, ornate flying rug hovering above a palace floor, wondrous vehicle',
  'magicItems:broom-of-flying':
    'A broom of flying, ordinary broom hovering, witch-tale charm, wondrous item',
  'magicItems:crystal-ball':
    'A crystal ball on a velvet stand, swirling visions inside, divination relic',
  'magicItems:ioun-stone':
    'An ioun stone, small gem orbiting an unseen brow, faint magical light, wondrous stone',
  'magicItems:ring-of-three-wishes':
    'A ring of three wishes, elegant ring with three fading stars in the gem, legendary ring',
  'magicItems:ring-of-invisibility':
    'A ring of invisibility, simple ring half-vanished, shimmer, wondrous ring',
  'magicItems:ring-of-protection':
    'A ring of protection, sturdy ring with a faint ward glow, wondrous ring',
  'magicItems:amulet-of-health':
    'An amulet of health, warm gem on a chain, vitality glow, wondrous amulet',
  'magicItems:belt-of-giant-strength':
    'A belt of giant strength, broad leather belt with giant-rune buckle, power glow, wondrous belt',
  'magicItems:gauntlets-of-ogre-power':
    'Gauntlets of ogre power, heavy gauntlets, strength glow, wondrous gloves',
  'magicItems:headband-of-intellect':
    'A headband of intellect, fine circlet, thought-light, wondrous headband',
  'magicItems:cloak-of-elvenkind':
    'A cloak of elvenkind, leaf-patterned cloak blending into forest, wondrous garment',
  'magicItems:boots-of-elvenkind':
    'Boots of elvenkind, soft silent boots, forest floor, wondrous footwear',
  'magicItems:rope-of-climbing':
    'A rope of climbing, living rope coiling upward on its own, wondrous tool',
  'magicItems:immovable-rod':
    'An immovable rod, plain metal rod locked in midair, wondrous tool',
  'magicItems:decanter-of-endless-water':
    'A decanter of endless water, elegant flask pouring an impossible stream, wondrous vessel',
  'magicItems:efreeti-bottle':
    'An efreeti bottle, brass vessel leaking smoke and fire, bound genie presence, fiendish relic',
  'magicItems:iron-flask':
    'An iron flask, heavy sealed flask with binding runes, trapped presence, wondrous vessel',
  'magicItems:cubic-gate':
    'A cubic gate, six-faced cube of planar doors, swirling portals, legendary wondrous item',
  'magicItems:well-of-many-worlds':
    'A well of many worlds, folded cloth opening onto another sky, planar wondrous item',
  'magicItems:mirror-of-life-trapping':
    'A mirror of life trapping, ornate mirror holding faint trapped figures, cursed-adjacent relic',
  'magicItems:apparatus-of-the-crab':
    'An apparatus of the crab, brass lobster-like vehicle, levers and portholes, wondrous machine',
  'magicItems:instant-fortress':
    'An instant fortress, tiny cube unfolding into a tower, wondrous fortification',
  'magicItems:folding-boat':
    'A folding boat, small box unfolding into a vessel, wondrous vehicle',
  'magicItems:figurine-of-wondrous-power':
    'A figurine of wondrous power, small stone animal coming alive, wondrous figurine',
  'magicItems:necklace-of-fireballs':
    'A necklace of fireballs, beads like captured explosions, fiery jewelry',
  'magicItems:wand-of-fireballs':
    'A wand of fireballs, red-gold wand with ember tip, fiery focus',
  'magicItems:wand-of-magic-missiles':
    'A wand of magic missiles, slender wand trailing force darts, arcane focus',
  'magicItems:wand-of-lightning-bolts':
    'A wand of lightning bolts, crackling wand, storm focus',
  'magicItems:staff-of-fire':
    'A staff of fire, charred wood and ember crystal, flame glow, elemental staff',
  'magicItems:staff-of-frost':
    'A staff of frost, pale wood rimed with ice, cold mist, elemental staff',
  'magicItems:staff-of-healing':
    'A staff of healing, pale wood and gentle gold light, restorative staff',
  'magicItems:staff-of-the-woodlands':
    'A staff of the woodlands, living wood with leaves, grove light, druid staff',
  'magicItems:staff-of-the-python':
    'A staff of the python, wooden staff transforming toward a serpent, druid staff',
  'magicItems:staff-of-swarming-insects':
    'A staff of swarming insects, wood crawling with harmless insects, druid staff',
  'magicItems:staff-of-thunder-and-lightning':
    'A staff of thunder and lightning, storm-scarred wood, crackling tip, elemental staff',
  'magicItems:staff-of-striking':
    'A staff of striking, reinforced quarterstaff with force glow, martial staff',
  'magicItems:staff-of-charming':
    'A staff of charming, elegant staff with soft enchantment light, charming focus',
  'magicItems:robe-of-the-archmagi':
    'A robe of the archmagi, magnificent wizard robe with constellation embroidery, arcane garment',
  'magicItems:robe-of-stars':
    'A robe of stars, night-sky fabric with living stars, wondrous garment',
  'magicItems:robe-of-eyes':
    'A robe of eyes, robe patterned with watchful eyes, wondrous garment',
  'magicItems:robe-of-useful-items':
    'A robe of useful items, patches that peel off as real objects, wondrous garment',
  'magicItems:robe-of-scintillating-colors':
    'A robe of scintillating colors, shifting rainbow fabric, wondrous garment',
  'magicItems:cloak-of-the-bat':
    'A cloak of the bat, dark cloak with bat-wing drape, night garment',
  'magicItems:cloak-of-displacement':
    'A cloak of displacement, figure slightly offset from the cloak, illusory garment',
  'magicItems:cloak-of-protection':
    'A cloak of protection, fine cloak with a faint ward shimmer, protective garment',
  'magicItems:cloak-of-arachnida':
    'A cloak of arachnida, spider-silk cloak, climbing magic, wondrous garment',
  'magicItems:cloak-of-the-manta-ray':
    'A cloak of the manta ray, sea cloak with ray-like drape, aquatic garment',
  'magicItems:bracers-of-defense':
    'Bracers of defense, elegant bracers with a ward glow, protective gear',
  'magicItems:bracers-of-archery':
    'Bracers of archery, archer bracers, bowstring light, wondrous gear',
  'magicItems:gloves-of-thievery':
    'Gloves of thievery, fine gloves, lockpick light, wondrous gear',
  'magicItems:gloves-of-missile-snaring':
    'Gloves of missile snaring, catching gloves, arrow frozen midair, wondrous gear',
  'magicItems:gloves-of-swimming-and-climbing':
    'Gloves of swimming and climbing, versatile gloves, water and stone, wondrous gear',
  'magicItems:slippers-of-spider-climbing':
    'Slippers of spider climbing, soft slippers on a vertical wall, wondrous footwear',
  'magicItems:boots-of-levitation':
    'Boots of levitation, boots lifting slightly off the floor, wondrous footwear',
  'magicItems:boots-of-striding-and-springing':
    'Boots of striding and springing, travel boots mid-leap, wondrous footwear',
  'magicItems:boots-of-the-winterlands':
    'Boots of the winterlands, fur-lined boots, snow, wondrous footwear',
  'magicItems:horseshoes-of-speed':
    'Horseshoes of speed, gleaming horseshoes, motion light, wondrous gear',
  'magicItems:horseshoes-of-a-zephyr':
    'Horseshoes of a zephyr, horseshoes leaving no prints, wind light, wondrous gear',
  'magicItems:hat-of-disguise':
    'A hat of disguise, ordinary hat with shifting reflections, wondrous hat',
  'magicItems:hat-of-many-spells':
    'A hat of many spells, wizard hat with orbiting spell motes, wondrous hat',
  'magicItems:helm-of-telepathy':
    'A helm of telepathy, fine helm, thought-light, wondrous helm',
  'magicItems:helm-of-teleportation':
    'A helm of teleportation, helm with travel runes, wondrous helm',
  'magicItems:helm-of-brilliance':
    'A helm of brilliance, jeweled helm blazing with gems, wondrous helm',
  'magicItems:helm-of-comprehending-languages':
    'A helm of comprehending languages, helm with glowing script, wondrous helm',
  'magicItems:goggles-of-night':
    'Goggles of night, dark lenses, night vision glow, wondrous eyewear',
  'magicItems:eyes-of-the-eagle':
    'Eyes of the eagle, crystal lenses, far-seeing light, wondrous eyewear',
  'magicItems:eyes-of-minute-seeing':
    'Eyes of minute seeing, fine lenses, tiny detail light, wondrous eyewear',
  'magicItems:eyes-of-charming':
    'Eyes of charming, jeweled lenses, enchantment glow, wondrous eyewear',
  'magicItems:gem-of-seeing':
    'A gem of seeing, clear gem revealing hidden things, wondrous gem',
  'magicItems:gem-of-brightness':
    'A gem of brightness, blazing gem, light relic',
  'magicItems:pearl-of-power':
    'A pearl of power, luminous pearl, restored magic, wondrous pearl',
  'magicItems:stone-of-good-luck-luckstone':
    'A luckstone, smooth lucky stone, faint fortune glow, wondrous stone',
  'magicItems:periapt-of-health':
    'A periapt of health, health charm, vitality glow, wondrous periapt',
  'magicItems:periapt-of-wound-closure':
    'A periapt of wound closure, healing charm, closing light, wondrous periapt',
  'magicItems:periapt-of-proof-against-poison':
    'A periapt of proof against poison, protective charm, clean light, wondrous periapt',
  'magicItems:necklace-of-adaptation':
    'A necklace of adaptation, adaptive charm, breath light, wondrous necklace',
  'magicItems:necklace-of-prayer-beads':
    'A necklace of prayer beads, sacred beads, holy light, wondrous necklace',
  'magicItems:medallion-of-thoughts':
    'A medallion of thoughts, thought-reading medallion, mind light, wondrous medallion',
  'magicItems:scarab-of-protection':
    'A scarab of protection, jeweled scarab, ward glow, wondrous scarab',
  'magicItems:brooch-of-shielding':
    'A brooch of shielding, protective brooch, force shimmer, wondrous brooch',
  'magicItems:mantle-of-spell-resistance':
    'A mantle of spell resistance, resistant cloak, ward light, wondrous mantle',
  'magicItems:cape-of-the-mountebank':
    'A cape of the mountebank, flashy cape mid-teleport smoke, wondrous cape',
  'magicItems:glamoured-studded-leather':
    'Glamoured studded leather, armor shifting appearance, wondrous armor',
  'magicItems:mithral-armor':
    'Mithral armor, lightweight silvered mail, elegant armor still life',
  'magicItems:elven-chain':
    'Elven chain, fine elven mail, forest light, wondrous armor',
  'magicItems:dwarven-plate':
    'Dwarven plate, heavy dwarf-forged plate, forge light, wondrous armor',
  'magicItems:adamantine-armor':
    'Adamantine armor, dark ultra-hard plate, forge light, wondrous armor',
  'magicItems:armor-of-resistance':
    'Armor of resistance, plate with elemental ward glow, wondrous armor',
  'magicItems:armor-of-invulnerability':
    'Armor of invulnerability, legendary plate, near-untouchable sheen, wondrous armor',
  'magicItems:plate-armor-of-etherealness':
    'Plate armor of etherealness, plate half-fading to mist, wondrous armor',
  'magicItems:dragon-scale-mail':
    'Dragon scale mail, armor of dragon scales, draconic sheen, wondrous armor',
  'magicItems:animated-shield':
    'An animated shield, shield hovering on its own, wondrous shield',
  'magicItems:arrow-catching-shield':
    'An arrow-catching shield, shield pulling arrows inward, wondrous shield',
  'magicItems:sentinel-shield':
    'A sentinel shield, watchful shield with an eye motif, wondrous shield',
  'magicItems:spellguard-shield':
    'A spellguard shield, shield warding spells, wondrous shield',
  'magicItems:shield-of-missile-attraction':
    'A shield of missile attraction, cursed shield pulling projectiles, cursed shield',
  'magicItems:shield-of-the-cavalier':
    'A shield of the cavalier, knightly shield, protective light, wondrous shield',
  'magicItems:shield-1-2-or-3':
    'A magic shield of rising power, polished shield with increasing enchantment glow, wondrous shield',
  'magicItems:defender':
    'A defender sword, elegant blade that can trade offense for defense, legendary weapon',
  'magicItems:dragon-slayer':
    'A dragon slayer sword, dragon-bane blade, legendary weapon',
  'magicItems:giant-slayer':
    'A giant slayer sword, giant-bane blade, legendary weapon',
  'magicItems:sword-of-sharpness':
    'A sword of sharpness, keen blade, legendary weapon',
  'magicItems:scimitar-of-speed':
    'A scimitar of speed, curved blade with motion blur, wondrous weapon',
  'magicItems:oathbow':
    'An oathbow, sworn bow with a glowing string, wondrous weapon',
  'magicItems:energy-bow':
    'An energy bow, bow of pure force, wondrous weapon',
  'magicItems:javelin-of-lightning':
    'A javelin of lightning, javelin crackling with storm, wondrous weapon',
  'magicItems:dwarven-thrower':
    'A dwarven thrower hammer, returning hammer, wondrous weapon',
  'magicItems:hammer-of-thunderbolts':
    'A hammer of thunderbolts, storm hammer, legendary weapon',
  'magicItems:mace-of-smiting':
    'A mace of smiting, heavy mace, construct-bane glow, wondrous weapon',
  'magicItems:thunderous-greatclub':
    'A thunderous greatclub, booming club, wondrous weapon',
  'magicItems:vicious-weapon':
    'A vicious weapon, cruelly elegant weapon, extra harm implied by a dark gleam, wondrous weapon',
  'magicItems:weapon-of-warning':
    'A weapon of warning, weapon that seems alert, faint warning glow, wondrous weapon',
  'magicItems:trident-of-fish-command':
    'A trident of fish command, sea trident, aquatic glow, wondrous weapon',
  'magicItems:quarterstaff-of-the-acrobat':
    'A quarterstaff of the acrobat, staff shifting length, green dim light, wondrous weapon',
  'magicItems:ammunition-1-2-or-3':
    'Magic ammunition, glowing arrows or bolts, wondrous ammunition',
  'magicItems:ammunition-of-slaying':
    'Ammunition of slaying, specialized killing arrows, wondrous ammunition',
  'magicItems:oil-of-sharpness':
    'Oil of sharpness, vial of sharpening oil, wondrous oil',
  'magicItems:oil-of-etherealness':
    'Oil of etherealness, vial of misty oil, wondrous oil',
  'magicItems:oil-of-slipperiness':
    'Oil of slipperiness, vial of slick oil, wondrous oil',
  'magicItems:sovereign-glue':
    'Sovereign glue, tiny jar of ultimate adhesive, wondrous substance',
  'magicItems:universal-solvent':
    'Universal solvent, vial that dissolves anything, wondrous substance',
  'magicItems:dust-of-disappearance':
    'Dust of disappearance, pouch of vanishing dust, wondrous dust',
  'magicItems:dust-of-dryness':
    'Dust of dryness, pouch that drinks water, wondrous dust',
  'magicItems:dust-of-sneezing-and-choking':
    'Dust of sneezing and choking, dangerous dust pouch, hazardous wondrous dust',
  'magicItems:feather-token':
    'A feather token, magical feather, wondrous token',
  'magicItems:bead-of-force':
    'A bead of force, small bead of contained force, wondrous bead',
  'magicItems:bead-of-nourishment':
    'A bead of nourishment, nourishing bead, wondrous bead',
  'magicItems:elemental-gem':
    'An elemental gem, gem holding an elemental, wondrous gem',
  'magicItems:chime-of-opening':
    'A chime of opening, small chime, unlocking magic, wondrous tool',
  'magicItems:horn-of-blasting':
    'A horn of blasting, war horn, sonic magic, wondrous horn',
  'magicItems:horn-of-valhalla':
    'A horn of Valhalla, heroic horn, spirit warriors implied, wondrous horn',
  'magicItems:pipes-of-the-sewers':
    'Pipes of the sewers, rat-calling pipes, wondrous pipes',
  'magicItems:wind-fan':
    'A wind fan, elegant fan stirring a gale, wondrous fan',
  'magicItems:wings-of-flying':
    'Wings of flying, cloak becoming wings, wondrous garment',
  'magicItems:lantern-of-revealing':
    'A lantern of revealing, lantern showing hidden things, wondrous lantern',
  'magicItems:eversmoking-bottle':
    'An eversmoking bottle, bottle pouring endless smoke, wondrous bottle',
  'magicItems:bag-of-beans':
    'A bag of beans, humble bag of magical beans, wondrous bag',
  'magicItems:bag-of-tricks':
    'A bag of tricks, bag producing small animals, wondrous bag',
  'magicItems:efficient-quiver':
    'An efficient quiver, quiver holding impossible ammunition, wondrous quiver',
  'magicItems:handy-haversack-pack':
    'A handy haversack, extra-dimensional backpack, wondrous pack',
  'magicItems:portable-hole-cloth':
    'A portable hole cloth, black circle, extra-dimensional pit',
  'magicItems: Heward-handy-haversack':
    'A handy haversack, travel pack, wondrous item',
  'magicItems:alchemy-jug':
    'An alchemy jug, jug producing liquids, wondrous jug',
  'magicItems:decanter-endless':
    'A decanter of endless water, pouring flask, wondrous vessel',
  'magicItems:bowl-of-commanding-water-elementals':
    'A bowl of commanding water elementals, ritual bowl of water, wondrous bowl',
  'magicItems:brazier-of-commanding-fire-elementals':
    'A brazier of commanding fire elementals, ritual brazier of flame, wondrous brazier',
  'magicItems:censer-of-controlling-air-elementals':
    'A censer of controlling air elementals, ritual censer of wind, wondrous censer',
  'magicItems:stone-of-controlling-earth-elementals':
    'A stone of controlling earth elementals, ritual stone of earth, wondrous stone',
  'magicItems:ring-of-elemental-command':
    'A ring of elemental command, elemental ring, wondrous ring',
  'magicItems:ring-of-djinni-summoning':
    'A ring of djinni summoning, genie ring, wondrous ring',
  'magicItems:ring-of-shooting-stars':
    'A ring of shooting stars, starlit ring, wondrous ring',
  'magicItems:ring-of-spell-storing':
    'A ring of spell storing, ring holding spell light, wondrous ring',
  'magicItems:ring-of-spell-turning':
    'A ring of spell turning, reflecting ring, wondrous ring',
  'magicItems:ring-of-regeneration':
    'A ring of regeneration, healing ring, wondrous ring',
  'magicItems:ring-of-free-action':
    'A ring of free action, unbinding ring, wondrous ring',
  'magicItems:ring-of-feather-falling':
    'A ring of feather falling, gentle descent ring, wondrous ring',
  'magicItems:ring-of-jumping':
    'A ring of jumping, leaping ring, wondrous ring',
  'magicItems:ring-of-swimming':
    'A ring of swimming, aquatic ring, wondrous ring',
  'magicItems:ring-of-water-walking':
    'A ring of water walking, water-step ring, wondrous ring',
  'magicItems:ring-of-warmth':
    'A ring of warmth, cozy ring, wondrous ring',
  'magicItems:ring-of-evasion':
    'A ring of evasion, dodging ring, wondrous ring',
  'magicItems:ring-of-resistance':
    'A ring of resistance, elemental ward ring, wondrous ring',
  'magicItems:ring-of-mind-shielding':
    'A ring of mind shielding, thought-ward ring, wondrous ring',
  'magicItems:ring-of-telekinesis':
    'A ring of telekinesis, floating-object ring, wondrous ring',
  'magicItems:ring-of-the-ram':
    'A ring of the ram, force-ram ring, wondrous ring',
  'magicItems:ring-of-x-ray-vision':
    'A ring of x-ray vision, seeing-through ring, wondrous ring',
  'magicItems:ring-of-animal-influence':
    'A ring of animal influence, beast-charm ring, wondrous ring',
  'magicItems:amulet-of-the-planes':
    'An amulet of the planes, planar amulet, wondrous amulet',
  'magicItems:belt-of-dwarvenkind':
    'A belt of dwarvenkind, dwarf-forged belt, wondrous belt',
  'magicItems:circlet-of-blasting':
    'A circlet of blasting, blasting circlet, wondrous circlet',
  'magicItems:candle-of-invocation':
    'A candle of invocation, ritual candle, wondrous candle',
  'magicItems:crystal-ball-of-mind-reading':
    'A crystal ball of mind reading, thought-seeing orb, wondrous orb',
  'magicItems:crystal-ball-of-telepathy':
    'A crystal ball of telepathy, mind-speaking orb, wondrous orb',
  'magicItems:crystal-ball-of-true-seeing':
    'A crystal ball of true seeing, truth-seeing orb, wondrous orb',
  'magicItems:cube-of-force':
    'A cube of force, force cube, wondrous cube',
  'magicItems:dimensional-shackles':
    'Dimensional shackles, planar-binding shackles, wondrous shackles',
  'magicItems:dragon-orb':
    'A dragon orb, orb of dragon command, wondrous orb',
  'magicItems:elixir-of-health':
    'An elixir of health, healing elixir, wondrous elixir',
  'magicItems:philter-of-love':
    'A philter of love, love potion, wondrous philter',
  'magicItems:potion-of-healing':
    'A potion of healing, red healing draught, wondrous potion',
  'magicItems:potions-of-healing':
    'Potions of healing, several red healing draughts, wondrous potions',
  'magicItems:potion-of-heroism':
    'A potion of heroism, brave draught, wondrous potion',
  'magicItems:potion-of-invisibility':
    'A potion of invisibility, vanishing draught, wondrous potion',
  'magicItems:potion-of-flying':
    'A potion of flying, wind-light draught, wondrous potion',
  'magicItems:potion-of-speed':
    'A potion of speed, swift draught, wondrous potion',
  'magicItems:potion-of-giant-strength':
    'A potion of giant strength, mighty draught, wondrous potion',
  'magicItems:potion-of-growth':
    'A potion of growth, enlarging draught, wondrous potion',
  'magicItems:potion-of-diminution':
    'A potion of diminution, shrinking draught, wondrous potion',
  'magicItems:potion-of-gaseous-form':
    'A potion of gaseous form, mist draught, wondrous potion',
  'magicItems:potion-of-clairvoyance':
    'A potion of clairvoyance, seeing draught, wondrous potion',
  'magicItems:potion-of-mind-reading':
    'A potion of mind reading, thought draught, wondrous potion',
  'magicItems:potion-of-animal-friendship':
    'A potion of animal friendship, beast-bond draught, wondrous potion',
  'magicItems:potion-of-climbing':
    'A potion of climbing, grip draught, wondrous potion',
  'magicItems:potion-of-water-breathing':
    'A potion of water breathing, aquatic draught, wondrous potion',
  'magicItems:potion-of-vitality':
    'A potion of vitality, restorative draught, wondrous potion',
  'magicItems:potion-of-longevity':
    'A potion of longevity, youth draught, wondrous potion',
  'magicItems:potion-of-invulnerability':
    'A potion of invulnerability, protective draught, wondrous potion',
  'magicItems:potion-of-resistance':
    'A potion of resistance, ward draught, wondrous potion',
  'magicItems:manual-of-golems':
    'A manual of golems, construct-making tome, wondrous book',
  'magicItems:manual-of-bodily-health':
    'A manual of bodily health, vitality tome, wondrous book',
  'magicItems:manual-of-gainful-exercise':
    'A manual of gainful exercise, strength tome, wondrous book',
  'magicItems:manual-of-quickness-of-action':
    'A manual of quickness of action, agility tome, wondrous book',
  'magicItems:tome-of-clear-thought':
    'A tome of clear thought, intellect tome, wondrous book',
  'magicItems:tome-of-leadership-and-influence':
    'A tome of leadership and influence, charisma tome, wondrous book',
  'magicItems:tome-of-understanding':
    'A tome of understanding, wisdom tome, wondrous book',
  'magicItems:marvelous-pigments':
    'Marvelous pigments, paints that become real, wondrous paints',
  'magicItems:spell-scroll':
    'A spell scroll, rolled parchment with glowing runes, wondrous scroll',
  'magicItems:sending-stones':
    'Sending stones, paired message stones, wondrous stones',
  'magicItems:iron-bands':
    'Iron bands, binding bands, wondrous bands',
  'magicItems:rod-of-absorption':
    'A rod of absorption, spell-drinking rod, wondrous rod',
  'magicItems:rod-of-alertness':
    'A rod of alertness, watchful rod, wondrous rod',
  'magicItems:rod-of-resurrection':
    'A rod of resurrection, life-returning rod, wondrous rod',
  'magicItems:rod-of-rulership':
    'A rod of rulership, commanding rod, wondrous rod',
  'magicItems:rod-of-security':
    'A rod of security, sanctuary rod, wondrous rod',
  'magicItems:rope-of-entanglement':
    'A rope of entanglement, living binding rope, wondrous rope',
  'magicItems:talisman-of-the-sphere':
    'A talisman of the sphere, control talisman for a black sphere, wondrous talisman',
  'magicItems:wand-of-binding':
    'A wand of binding, restraining wand, wondrous wand',
  'magicItems:wand-of-enemy-detection':
    'A wand of enemy detection, seeking wand, wondrous wand',
  'magicItems:wand-of-magic-detection':
    'A wand of magic detection, aura-seeing wand, wondrous wand',
  'magicItems:wand-of-polymorph':
    'A wand of polymorph, transforming wand, wondrous wand',
  'magicItems:wand-of-secrets':
    'A wand of secrets, revealing wand, wondrous wand',
  'magicItems:wand-of-web':
    'A wand of web, web-spinning wand, wondrous wand',
  'magicItems:wand-of-wonder':
    'A wand of wonder, unpredictable wand, wondrous wand',
  'magicItems:wand-of-the-war-mage-1-2-or-3':
    'A wand of the war mage, battle wand, wondrous wand',
  'magicItems:spells-the-staff-has-10-charges-while-holding-the':
    'A staff of frost spell table brought to life, ice spells swirling from a frost staff, cone of cold and wall of ice as visible winter magic, elemental staff key visual',
  'magicItems:when-you-are-hit-by-an-attack-while-holding-the':
    'A quarterstaff of the acrobat mid-parry, staff twirling into a defensive blur, green dim light, acrobatic weapon key visual',
  'magicItems:when-you-hit-a-fiend-or-an-undead-with-this-magic':
    'A mace of disruption blazing with radiant light, undead recoiling, sacred weapon key visual',
  'magicItems:when-you-hit-with-an-attack-roll-using-this-magic':
    'A frost brand sword, icy blade extinguishing nearby flames, cold light, winter weapon key visual',

  'conditions:blinded':
    'A figure in darkness with a cloth over the eyes, hands reaching, lost orientation, oppressive gloom, dark condition tableau',
  'conditions:charmed':
    'A figure gazing with unnatural affection at a charming presence, soft pink-gold haze, social magic tableau',
  'conditions:deafened':
    'A figure covering the ears in a silent world, muted colors, isolated stillness, condition tableau',
  'conditions:exhaustion':
    'A traveler slumped with deep fatigue, heavy limbs, dim campfire, worn gear, dark exhaustion tableau',
  'conditions:frightened':
    'A figure recoiling from a looming shadow, wide eyes, cold sweat, dark fear tableau',
  'conditions:grappled':
    'A figure locked in a restraining hold, struggle and tension, combat tableau',
  'conditions:incapacitated':
    'A figure unable to act, slack posture, dropped weapon, dark helplessness tableau',
  'conditions:invisible':
    'A barely visible shimmer of a figure, footprints in dust, subtle invisibility tableau',
  'conditions:paralyzed':
    'A figure frozen mid-motion, rigid limbs, helpless stillness, dark paralysis tableau',
  'conditions:petrified':
    'A figure turned to stone, cracked statue of a person, tragic petrification tableau',
  'conditions:poisoned':
    'A figure weakened by poison, green-tinged pallor, spilled vial, dark poison tableau',
  'conditions:prone':
    'A figure knocked to the ground, sprawled on stone, combat tableau',
  'conditions:restrained':
    'A figure bound by ropes or vines, limited movement, restraint tableau',
  'conditions:stunned':
    'A figure reeling, unfocused eyes, ringing stillness, dark stun tableau',
  'conditions:unconscious':
    'A figure lying unconscious, closed eyes, dropped gear, dark unconscious tableau',

  'feats:ability-score-improvement':
    'An adventurer training at dawn, lifting, studying, and practicing, visible growth in strength and skill, heroic improvement tableau',
  'feats:alert':
    'An alert adventurer snapping awake at a faint sound, hand on a weapon, keen eyes, watchful feat tableau',
  'feats:archery':
    'An archer loosing a precise shot, focused stance, target in the distance, archery feat tableau',
  'feats:defense':
    'A defender in armor turning a blow, shield and stance, defensive feat tableau',
  'feats:grappler':
    'A grappler locking an opponent, controlled hold, martial feat tableau',
  'feats:great-weapon-fighting':
    'A warrior swinging a greatsword or greataxe, powerful follow-through, martial feat tableau',
  'feats:magic-initiate':
    'A novice caster practicing a first cantrip and a first spell, small magic lights, initiate feat tableau',
  'feats:savage-attacker':
    'A savage attacker landing a brutal extra-force blow, fierce motion, martial feat tableau',
  'feats:skilled':
    'A skilled adventurer with tools of many trades, maps, instruments, and kits, versatile feat tableau',
  'feats:two-weapon-fighting':
    'A dual wielder with two weapons in motion, balanced stance, martial feat tableau',
  'feats:boon-of-combat-prowess':
    'A legendary warrior whose missed strike still finds the mark, epic combat boon tableau',
  'feats:boon-of-dimensional-travel':
    'A legendary traveler stepping through a brief planar rift, epic travel boon tableau',
  'feats:boon-of-fate':
    'A legendary figure touching fate, threads of destiny glowing, epic fate boon tableau',
  'feats:boon-of-irresistible-offense':
    'A legendary attacker whose blow ignores defenses, unstoppable offense boon tableau',
  'feats:boon-of-spell-recall':
    'A legendary caster recalling a spent spell as returning light, epic magic boon tableau',
  'feats:boon-of-the-night-spirit':
    'A legendary night spirit figure merging with darkness then striking, epic night boon tableau',
  'feats:boon-of-truesight':
    'A legendary seer whose eyes reveal hidden truths, epic truesight boon tableau',
}

function loadJson(name) {
  return JSON.parse(readFileSync(path.join(srdDir, name), 'utf8'))
}

function hash32(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function pick(list, seed) {
  return list[seed % list.length]
}

function stripStats(text) {
  return String(text || '')
    .replace(/\b\d+d\d+(?:\s*[+\-−]\s*\d+)?\b/gi, ' ')
    .replace(/\b(?:AC|HP|CR|DC|XP|PB)\s*[:.]?\s*\d+(?:\s*\([^)]+\))?/gi, ' ')
    .replace(/\bInitiative\s*[+\-]?\d+(?:\s*\([^)]+\))?/gi, ' ')
    .replace(/\bSpeed\s+[^.!\n]{0,48}/gi, ' ')
    .replace(/\b(?:Senses|Languages|Skills|Saving Throws?)\b[^.!\n]{0,90}/gi, ' ')
    .replace(/\bMOD SAVE\b/gi, ' ')
    .replace(/\b(?:Str|Dex|Con|Int|Wis|Cha)\s*\d+(?:\s*[+\-−]\d+){0,2}/gi, ' ')
    .replace(/\b\d+\s*(?:ft\.?|feet|GP|SP|CP|lb\.?)\b/gi, ' ')
    .replace(/\b(?:saving throw|attack roll|hit points?|armor class|challenge rating)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function flavorSnippet(entry, limit = 180) {
  const raw = stripStats(entry.description || entry.rulesText || '')
  const cleaned = raw
    .replace(new RegExp(`^${entry.name}\\s*`, 'i'), '')
    .replace(/System Reference Document 5\.2\.1/gi, ' ')
    .replace(/\b(?:Level|Casting Time|Range|Components|Duration|Using a Higher-Level Spell Slot)\b[^.]{0,80}/gi, ' ')
    .replace(/\b(?:Exceptions Supersede General Rules|Round Down|Ability Scores?|Ability Modifiers?)\b[\s\S]{0,40}/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned.length < 24) return ''
  return cleaned.slice(0, limit)
}

function displayName(entry) {
  return DISPLAY_NAMES[entry.id] || entry.name
}

function looksBrokenName(name) {
  return !name || name.length > 48 || /^(When |Spells\.|or )/i.test(name)
}

function styleKeyFor(collection, entry) {
  if (collection === 'monsters') return 'dark_fantasy_anime'
  if (collection === 'conditions' && DARK_CONDITIONS.has(entry.id)) return 'dark_fantasy_anime'
  if (collection === 'spells') {
    if (BENIGN_NECROMANCY.has(entry.id)) return 'fantasy_anime'
    if (DARK_SPELLS.has(entry.id)) return 'dark_fantasy_anime'
    const blob = `${entry.name} ${entry.school || ''} ${entry.description || ''}`.toLowerCase()
    if (/(necrotic|undead|curse|poison|fiend|demon|devil|shadow|abyss|eldritch|death|harm|blight|vampir)/.test(blob)) {
      if (!/(heal|cure|restor|reviv|resurrect|spare the dying|gentle repose)/.test(blob)) return 'dark_fantasy_anime'
    }
    if (String(entry.school || '').toLowerCase() === 'necromancy' && !BENIGN_NECROMANCY.has(entry.id)) return 'dark_fantasy_anime'
  }
  if (collection === 'magicItems') {
    if (DARK_ITEMS.has(entry.id)) return 'dark_fantasy_anime'
    const blob = `${displayName(entry)} ${entry.description || ''}`.toLowerCase()
    if (/(cursed|necrotic|fiend|undead|poison|venom|shadow|abyss|demon|devil|wither|devour)/.test(blob)) return 'dark_fantasy_anime'
  }
  if (collection === 'equipment' && /poison/i.test(`${entry.name} ${entry.id}`)) return 'dark_fantasy_anime'
  return 'fantasy_anime'
}

const COMPOSITIONS = [
  'centered key visual with a clear silhouette',
  'three-quarter view with strong foreground presence',
  'dynamic action composition with motion in cloth and particles',
  'environmental wide shot that still keeps the subject readable',
  'close portrait emphasizing signature features',
  'low-angle heroic composition',
  'slightly elevated view showing setting and subject together',
  'cinematic side profile with atmospheric depth',
]

const MONSTER_ENV = {
  aberration: 'alien cavern of impossible geometry and cold bioluminescence',
  fiend: 'infernal or abyssal landscape of fire, iron, and smoke',
  undead: 'fog-choked graveyard, crypt, or ruined necropolis',
  dragon: 'mountain hoard, volcanic cavern, or storm-wracked peak',
  elemental: 'raw elemental terrain matching the creature’s nature',
  celestial: 'radiant sky, temple heights, or sacred clouds',
  fey: 'enchanted woodland of oversized flowers and twilight',
  giant: 'mountain pass, glacier, or storm coast scaled to titans',
  construct: 'ancient vault, forge, or temple hall',
  ooze: 'dungeon corridor with torchlight and damp stone',
  plant: 'overgrown ruin or deep forest',
  monstrosity: 'wild hinterland, cliff nest, or dungeon lair',
  beast: 'natural habitat matching the animal, painted with fantasy atmosphere',
  humanoid: 'camp, road, hall, or battlefield fitting the figure',
}

function monsterKind(entry) {
  const blob = `${entry.type || ''} ${entry.size || ''} ${entry.name}`.toLowerCase()
  for (const key of Object.keys(MONSTER_ENV)) {
    if (blob.includes(key)) return key
  }
  if (/dragon/.test(blob)) return 'dragon'
  if (/devil|demon|fiend/.test(blob)) return 'fiend'
  if (/undead|skeleton|zombie|ghost|vampire|lich|wight|wraith/.test(blob)) return 'undead'
  if (/giant/.test(blob)) return 'giant'
  return 'monstrosity'
}

function sizeWord(entry) {
  const blob = `${entry.size || ''} ${entry.type || ''} ${entry.description || ''}`.toLowerCase()
  if (blob.includes('gargantuan')) return 'gargantuan'
  if (blob.includes('huge')) return 'huge'
  if (blob.includes('large')) return 'large'
  if (blob.includes('small')) return 'small'
  if (blob.includes('tiny')) return 'tiny'
  return 'medium'
}

function schoolLook(school) {
  const key = String(school || '').toLowerCase()
  const map = {
    abjuration: 'protective wards, hexagonal barriers, and calm blue-gold light',
    conjuration: 'summoning circles, arriving forms, and spatial rifts',
    divination: 'visions, glowing eyes, and threads of revealed truth',
    enchantment: 'soft persuasive light, floating sigils, and altered emotion',
    evocation: 'raw elemental force, bright energy, and dramatic impact',
    illusion: 'shimmering false images, doubled silhouettes, and dream light',
    necromancy: 'grave-light, drifting spirits, and life-force made visible',
    transmutation: 'matter changing state, shifting forms, and alchemical glow',
  }
  return map[key] || 'visible magical effects and a readable spellcasting gesture'
}

function itemLook(entry) {
  const cat = String(entry.category || entry.type || '').toLowerCase()
  if (cat.includes('weapon')) return 'weapon still life with readable silhouette, materials, and a hint of enchantment'
  if (cat.includes('armor')) return 'armor displayed on a stand, readable plates, straps, and magical sheen'
  if (cat.includes('potion')) return 'glass potion bottle with distinctive liquid color and stopper'
  if (cat.includes('ring')) return 'close still life of a ring on dark cloth'
  if (cat.includes('wand') || cat.includes('rod') || cat.includes('staff')) return 'focus item resting diagonally with magical motes'
  if (cat.includes('scroll')) return 'rolled parchment with glowing but illegible runes'
  if (cat.includes('wondrous')) return 'wondrous object still life with clear shape and magical atmosphere'
  return 'clear object study with materials, wear, and fantasy lighting'
}

function equipmentLook(entry) {
  const type = String(entry.type || '').toLowerCase()
  const name = displayName(entry)
  if (type === 'weapon') return `${name} as a crafted weapon still life, readable silhouette, metal and wood grain, armory table`
  if (type === 'armor') return `${name} displayed as wearable armor, straps and plates readable, armory stand`
  if (type === 'tool') return `${name} as a artisan tool kit, worn handles and fitted case, workshop table`
  if (type === 'vehicle' || type === 'mount') return `${name} in a travel scene, readable vehicle or mount silhouette, road or harbor`
  if (type === 'ammunition') return `${name} arranged as ammunition, fletching and metal heads, quiver still life`
  if (type === 'focus') return `${name} as a spellcasting focus, ritual table, soft magical light`
  if (type === 'service') return `${name} as a lived-in service scene, inn, stable, or hireling vignette`
  return `${name} as adventuring gear still life, canvas, leather, wood, and brass, packed for travel`
}

function conceptLook(collection, entry) {
  const name = displayName(entry)
  if (collection === 'rules') {
    return `An illustrated fantasy tableau that visualizes the idea of ${name}: adventurers, a game master implied by lantern light, dice replaced by glowing story-crystals, maps, and a living scene that shows the rule in action without any written labels`
  }
  if (collection === 'glossary') {
    return `A symbolic fantasy illustration of the concept ${name}: a clear visual metaphor, one or two figures or objects, atmospheric setting, no written labels`
  }
  return `A vivid fantasy illustration of ${name}`
}

function enrichVisual(collection, entry, visual) {
  const seed = hash32(`${collection}:${entry.id}:enrich`)
  const composition = pick(COMPOSITIONS, seed)
  if (visual.length >= 170) return visual
  const extras = {
    monsters: 'readable anatomy, signature weapons or natural attacks, atmospheric depth, masterpiece creature illustration',
    spells: 'readable spellcasting gesture, elemental or magical particles, cinematic lighting, masterpiece spell illustration',
    magicItems: 'readable materials and enchantment, atmospheric display lighting, masterpiece item illustration',
    equipment: 'readable materials and wear, atmospheric still-life lighting, masterpiece object illustration',
    classes: 'signature attire and tools, readable heroic pose, masterpiece character illustration',
    subclasses: 'signature subclass attire and effects, readable pose, masterpiece character illustration',
    species: 'species traits clearly visible, culturally flavored attire, masterpiece portrait',
    backgrounds: 'origin props and clothing, lived-in setting, masterpiece portrait',
    feats: 'readable action or training pose, masterpiece feat illustration',
    conditions: 'readable body language, atmospheric setting, masterpiece condition tableau',
    rules: 'living scene that shows the idea without written labels, masterpiece concept illustration',
    glossary: 'clear visual metaphor, atmospheric setting, masterpiece concept illustration',
  }
  return `${visual}, ${extras[collection] || 'masterpiece illustration'}, ${composition}`
}

function generatedVisual(collection, entry) {
  const key = `${collection}:${entry.id}`
  if (ICONIC[key]) return enrichVisual(collection, entry, ICONIC[key])
  const name = displayName(entry)
  const seed = hash32(key)
  const composition = pick(COMPOSITIONS, seed)
  const flavor = collection === 'rules' || collection === 'glossary' ? '' : flavorSnippet(entry)
  const flavorBit = flavor ? ` Visual cues drawn from its nature: ${flavor}.` : ''

  if (collection === 'monsters') {
    const kind = monsterKind(entry)
    const env = MONSTER_ENV[kind] || MONSTER_ENV.monstrosity
    const size = sizeWord(entry)
    return enrichVisual(collection, entry, `${name}, a ${size} ${kind} creature, distinctive anatomy and silhouette, readable face or sensory organs, natural weapons or gear, pose showing temperament, environment of ${env}, ${composition}.${flavorBit}`)
  }
  if (collection === 'spells') {
    const school = entry.school || 'arcane'
    return enrichVisual(collection, entry, `${name}, a ${school} spell made visible: ${schoolLook(school)}, caster gesture, elemental or magical effects matching the spell’s nature, evocative backdrop, ${composition}.${flavorBit}`)
  }
  if (collection === 'magicItems') {
    return enrichVisual(collection, entry, `${name}, ${itemLook(entry)}, materials and enchantment readable at a glance, atmospheric display setting, ${composition}.${flavorBit}`)
  }
  if (collection === 'equipment') {
    return enrichVisual(collection, entry, `${equipmentLook(entry)}, ${composition}.${flavorBit}`)
  }
  if (collection === 'classes' || collection === 'subclasses') {
    return enrichVisual(collection, entry, `${name}, full-body character key visual, signature attire and tools, readable pose, fantasy world backdrop, ${composition}.${flavorBit}`)
  }
  if (collection === 'species') {
    return enrichVisual(collection, entry, `${name} adventurer portrait, species traits visible in face and body, culturally flavored attire, ${composition}.${flavorBit}`)
  }
  if (collection === 'backgrounds') {
    return enrichVisual(collection, entry, `${name} origin portrait, clothing and props of that life, lived-in setting, ${composition}.${flavorBit}`)
  }
  if (collection === 'feats') {
    return enrichVisual(collection, entry, `${name} shown as a heroic action or training moment, readable pose and tools, ${composition}.${flavorBit}`)
  }
  if (collection === 'conditions') {
    return enrichVisual(collection, entry, `${name} shown as a clear visual condition on a figure, readable body language, atmospheric setting, ${composition}.${flavorBit}`)
  }
  return enrichVisual(collection, entry, `${conceptLook(collection, entry)}, ${composition}.${flavorBit}`)
}

function combinePrompt(styleKey, visual) {
  return `${STYLE_PRESETS[styleKey].prompt}, ${visual}`
}

export function buildCompendiumPromptPack() {
  const collections = {}
  let count = 0
  for (const [collection, file] of COLLECTIONS) {
    const items = loadJson(`${file}.json`)
    collections[collection] = items.map((entry) => {
      const styleKey = styleKeyFor(collection, entry)
      const visualPrompt = generatedVisual(collection, entry)
      const name = looksBrokenName(entry.name) ? displayName(entry) : entry.name
      count += 1
      return {
        id: entry.id,
        name,
        collection,
        styleKey,
        visualPrompt,
        prompt: combinePrompt(styleKey, visualPrompt),
        negativePrompt: STYLE_PRESETS[styleKey].negativePrompt,
      }
    })
  }
  return {
    version: '0.0.3',
    title: 'Vespera Quill SRD 5.2.1 visual prompt pack',
    notes: 'Edit styles or any entry prompt before running generate-compendium-art.bat. styleKey must be dark_fantasy_anime or fantasy_anime.',
    styles: STYLE_PRESETS,
    entryCount: count,
    collections,
  }
}

export function writeCompendiumPromptPack(target = outFile) {
  const pack = buildCompendiumPromptPack()
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, `${JSON.stringify(pack, null, 2)}\n`)
  return pack
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const pack = writeCompendiumPromptPack()
  console.log(`Wrote ${pack.entryCount} prompts to ${path.relative(root, outFile)}`)
}
