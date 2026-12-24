import type { AnalyzerRule, RequirementType } from '@/types/models';

export interface AnalysisResult {
  requirementType: RequirementType;
  ruleSuggestedClause: string;
  evidenceNeeded: string;
  matchedKeywords: string[];
  simulationConfidence: number;
  simulationExplanation: string;
  matchedRuleName: string;
}

/**
 * Deterministic, transparent local keyword matcher (NO generative AI / NO external calls).
 * Confidence is strictly explained as: min(95, 35 + matchedKeywordCount * 15 + weightBonus).
 */
export function runSimulatedRequirementAnalysis(
  text: string,
  rules: AnalyzerRule[]
): AnalysisResult {
  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    return {
      requirementType: 'eligibility',
      ruleSuggestedClause: 'Manual classification required (empty input)',
      evidenceNeeded: 'Review tender document section manually',
      matchedKeywords: [],
      simulationConfidence: 0,
      simulationExplanation:
        'Simulated / local demo: No text provided, so 0 keyword rules matched.',
      matchedRuleName: 'None',
    };
  }

  let bestRule: AnalyzerRule | null = null;
  let bestMatches: string[] = [];
  let bestScore = -1;

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const matches: string[] = [];
    for (const kw of rule.keywords) {
      const cleanKw = kw.trim().toLowerCase();
      if (!cleanKw) continue;
      if (normalized.includes(cleanKw)) {
        matches.push(kw.trim());
      }
    }
    if (matches.length > 0) {
      const score = matches.length * 10 + rule.weight;
      if (score > bestScore) {
        bestScore = score;
        bestRule = rule;
        bestMatches = matches;
      }
    }
  }

  if (!bestRule) {
    return {
      requirementType: 'eligibility',
      ruleSuggestedClause: 'Clause TBD — no deterministic keyword hit',
      evidenceNeeded: 'Manual reviewer verification of tender clause',
      matchedKeywords: [],
      simulationConfidence: 20,
      simulationExplanation:
        'Simulated / local demo: Base score 20% because 0 configured keyword rules matched. Human classification is required.',
      matchedRuleName: 'Fallback (Unmatched)',
    };
  }

  const weightBonus = Math.min(15, bestRule.weight);
  const rawConfidence = 35 + bestMatches.length * 15 + weightBonus;
  const simulationConfidence = Math.min(95, rawConfidence);

  const simulationExplanation = `Simulated / local demo: Rule "${bestRule.name}" matched ${bestMatches.length} keyword${bestMatches.length === 1 ? '' : 's'} (${bestMatches.join(', ')}). Formula: min(95, 35 base + ${bestMatches.length}×15 keyword pts + ${weightBonus} rule weight) = ${simulationConfidence}%. Human approval is mandatory.`;

  return {
    requirementType: bestRule.requirementType,
    ruleSuggestedClause: bestRule.suggestedClause,
    evidenceNeeded: bestRule.defaultEvidence,
    matchedKeywords: bestMatches,
    simulationConfidence,
    simulationExplanation,
    matchedRuleName: bestRule.name,
  };
}
