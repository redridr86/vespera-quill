import type { IllustratorWriterPlan } from './parse'

export function demoWriterPlan(scene: string, trigger: 'auto' | 'manual'): IllustratorWriterPlan {
  const excerpt = scene.replace(/\s+/g, ' ').trim().slice(0, 280)
  return {
    shouldGenerate: true,
    generateBackground: false,
    reason: trigger === 'manual' ? 'Manual illustration of the current scene.' : 'The latest reply contains a visual beat.',
    prompt: `Cinematic scene illustration of the current story beat: ${excerpt}`,
    negativePrompt: 'text, watermark, logo, signature, blurry, low quality',
    style: 'Cinematic naturalistic realism, grounded contemporary drama',
    aspectRatio: 'landscape',
    characters: [],
  }
}
