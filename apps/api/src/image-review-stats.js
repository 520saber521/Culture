import { knowledgeFor } from './cultural-knowledge.js'

// Aggregates reviewer verdicts stored in generation plans: [{ review, elementIds }].
export function imageReviewStats(records) {
  const byElement = new Map()
  const stats = { imageReviewed: 0, imageReviewPassed: 0, imageRevised: 0, imageRecheckPassed: 0 }
  for (const { review, elementIds = [] } of records) {
    if (!review || typeof review.passed !== 'boolean') continue
    stats.imageReviewed++
    if (review.passed) stats.imageReviewPassed++
    if (review.revised) stats.imageRevised++
    if (review.recheck?.passed) stats.imageRecheckPassed++
    for (const id of elementIds) {
      const entry = byElement.get(id) ?? { id, name: knowledgeFor(id)?.name ?? id, reviewed: 0, passed: 0 }
      entry.reviewed++
      if (review.passed || review.recheck?.passed) entry.passed++
      byElement.set(id, entry)
    }
  }
  return {
    ...stats,
    imageReviewByElement: [...byElement.values()].sort((a, b) => b.reviewed - a.reviewed).slice(0, 12),
  }
}

// Aggregates AI generation call count, render count, tokens and estimated cost from [{ usage }].
export function imageUsageStats(records) {
  let aiGenerations = 0
  let aiRenderCalls = 0
  let aiTotalTokens = 0
  let costSum = 0
  for (const record of records || []) {
    const usage = record?.usage
    if (!usage || typeof usage !== 'object') continue
    aiGenerations++
    aiRenderCalls += Number(usage.renderCalls || 0)
    aiTotalTokens += Number(usage.totalTokens || 0)
    costSum += Number(usage.estimatedCostCny || 0)
  }
  return {
    aiGenerations,
    aiRenderCalls,
    aiTotalTokens,
    aiEstimatedCostCny: Math.round(costSum * 10000) / 10000,
  }
}
