import type { ScreeningCategory, ScreeningRuleVersion } from '../types/db'

/**
 * NUTRI-TRACK CLINICAL SCREENING ENGINE (INDEPENDENT MODULE)
 *
 * Strictly separates:
 * - Growth assessment (anthropometry against approved WHO reference tables)
 * - Dietary-risk screening (clinically reviewed questionnaire responses)
 * - Nutrition awareness (general education — NOT screening)
 * - Clinical diagnosis (OUT OF SCOPE — requires a qualified clinician)
 *
 * CRITICAL SAFETY GUARANTEE:
 * - Does NOT invent WHO growth thresholds, z-score tables, or diagnostic rules.
 * - Does NOT claim a child has iron, vitamin A, or zinc deficiency from weight/height/age.
 * - If NO active, clinically approved rule version is configured in the database,
 *   it MUST NOT fabricate a GREEN/AMBER/RED outcome. It saves the measurements
 *   and questionnaire and returns the exact required message below.
 */

export const NO_ACTIVE_RULES_MESSAGE =
  'Your information has been recorded. Clinical screening is not yet available for this assessment. Please consult a qualified health professional.'

export const MANDATORY_DISCLAIMER =
  'Nutri-Track provides screening and guidance, not a medical diagnosis.'

export interface ScreeningEvaluationInput {
  ageMonths: number
  sex: 'female' | 'male' | 'unspecified'
  weightKg: number
  heightCm: number
  answers: Record<string, string>
  activeRuleVersion: ScreeningRuleVersion | null
}

export interface ScreeningEvaluationOutput {
  ruleVersionId: string | null
  category: ScreeningCategory
  headline: string
  explanation: string
  basis: string[]
  recommendedNextSteps: string[]
  clinicReviewRecommended: boolean
  disclaimer: string
}

export function evaluateScreening(input: ScreeningEvaluationInput): ScreeningEvaluationOutput {
  const basis: string[] = [
    `Recorded weight: ${input.weightKg} kg; height/length: ${input.heightCm} cm; age: ${input.ageMonths} months.`,
  ]

  // If no approved & active rule version exists in the database, never produce a fake outcome.
  if (
    !input.activeRuleVersion ||
    input.activeRuleVersion.status !== 'active' ||
    !input.activeRuleVersion.rules_payload
  ) {
    return {
      ruleVersionId: null,
      category: 'pending_clinical_rules',
      headline: 'Assessment recorded',
      explanation: NO_ACTIVE_RULES_MESSAGE,
      basis: [
        ...basis,
        'No active, clinically approved screening rule version is currently configured.',
      ],
      recommendedNextSteps: [
        'Share these recorded measurements with a qualified health worker or clinic during your next visit.',
        'Seek prompt in-person care if the child is unwell, refuses fluids, has a persistent fever, or seems unusually weak.',
        'Review everyday feeding guidance in the Nutrition section.',
      ],
      clinicReviewRecommended: false,
      disclaimer: MANDATORY_DISCLAIMER,
    }
  }

  // When a clinically approved rule version IS active, execute its structured, versioned payload.
  // (Structured payload schema is intentionally declarative so clinical teams can update rules
  // without rebuilding the frontend.)
  const payload = input.activeRuleVersion.rules_payload as {
    red_flags?: { question_code: string; equals: string; reason: string }[]
    amber_flags?: { question_code: string; equals: string; reason: string }[]
  }

  const redHits = (payload.red_flags ?? []).filter(
    (r) => input.answers[r.question_code] === r.equals
  )
  const amberHits = (payload.amber_flags ?? []).filter(
    (r) => input.answers[r.question_code] === r.equals
  )

  if (redHits.length > 0) {
    return {
      ruleVersionId: input.activeRuleVersion.id,
      category: 'red',
      headline: 'Prompt clinical review recommended',
      explanation:
        'Based on the active clinically approved screening rules, one or more recorded responses warrant a prompt in-person assessment by a qualified health professional.',
      basis: [...basis, ...redHits.map((h) => h.reason)],
      recommendedNextSteps: [
        'Visit your nearest primary healthcare centre or clinic promptly for clinical assessment.',
        'Bring this recorded measurement and screening summary.',
      ],
      clinicReviewRecommended: true,
      disclaimer: MANDATORY_DISCLAIMER,
    }
  }

  if (amberHits.length > 0) {
    return {
      ruleVersionId: input.activeRuleVersion.id,
      category: 'amber',
      headline: 'Follow-up or additional review recommended',
      explanation:
        'Based on the active clinically approved screening rules, closer observation and a follow-up check with a health worker are recommended.',
      basis: [...basis, ...amberHits.map((h) => h.reason)],
      recommendedNextSteps: [
        'Schedule a follow-up check with a community health worker or clinic.',
        'Explore age-appropriate local meal ideas in the Nutrition section.',
      ],
      clinicReviewRecommended: true,
      disclaimer: MANDATORY_DISCLAIMER,
    }
  }

  return {
    ruleVersionId: input.activeRuleVersion.id,
    category: 'green',
    headline: 'Continue routine monitoring',
    explanation:
      'Based on the active clinically approved screening rules, no immediate review prompts were triggered. Continue regular meals and routine growth checks.',
    basis,
    recommendedNextSteps: [
      'Continue age-appropriate everyday meals and regular measurement checks.',
      'Contact a health worker anytime you notice changes in appetite or health.',
    ],
    clinicReviewRecommended: false,
    disclaimer: MANDATORY_DISCLAIMER,
  }
}
