import type { IllustratorReviewDraft } from '../../types'

export function buildReviewDraft(draft: IllustratorReviewDraft): IllustratorReviewDraft {
  return {
    ...draft,
    prompt: draft.prompt.trim(),
    negativePrompt: draft.negativePrompt.trim(),
  }
}

export function reviewDialogModel(draft: IllustratorReviewDraft): {
  title: string
  subtitle: string
  sizeLabel: string
  promptChars: number
  readyLabel: string
} {
  return {
    title: 'Review Image Prompt',
    subtitle: 'Edit the prompt below before Vespera Quill sends the image request to your provider.',
    sizeLabel: `Illustration | ${draft.width}x${draft.height}`,
    promptChars: draft.prompt.length,
    readyLabel: '1 request ready.',
  }
}

export function applyReviewEdits(draft: IllustratorReviewDraft, prompt: string, negativePrompt: string): IllustratorReviewDraft {
  return { ...draft, prompt, negativePrompt }
}
