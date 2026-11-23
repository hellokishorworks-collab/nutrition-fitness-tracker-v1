import React from 'react';
import { CheckCircle2, AlertTriangle, Sparkles, Scale, Database, Tag } from 'lucide-react';
import type { FoodItem, MealEntry } from '../../types';

interface NutritionConfidenceBadgeProps {
  item: Pick<FoodItem, 'source' | 'confidence' | 'isDbGrounded' | 'isAmbiguous' | 'referenceSource'>;
  compact?: boolean;
}

export function getFoodProvenanceMeta(
  item: Pick<FoodItem, 'source' | 'confidence' | 'isDbGrounded' | 'isAmbiguous' | 'referenceSource'>
): {
  label: string;
  tone: 'verified' | 'grounded' | 'estimate' | 'review';
  tooltip: string;
} {
  if (item.isAmbiguous) {
    return {
      label: 'Needs Review',
      tone: 'review',
      tooltip: 'Unverified food item — tap to verify grams or enter nutrition label values.',
    };
  }
  if (item.source === 'label') {
    return {
      label: 'Nutrition Label',
      tone: 'verified',
      tooltip: 'Entered directly from a packaged food nutrition label (high confidence).',
    };
  }
  if (item.source === 'measured') {
    return {
      label: 'Weighed · Verified',
      tone: 'verified',
      tooltip: 'Calculated from exact weighed grams/ml using verified composition data.',
    };
  }
  if (item.source === 'ai_photo' || item.source === 'ai_text' || item.source === 'voice_entry') {
    if (item.isDbGrounded) {
      return {
        label: item.source === 'ai_photo' ? 'Photo · DB Grounded' : 'AI · DB Grounded',
        tone: 'grounded',
        tooltip: `Recognized by AI and computed deterministically from verified ${item.referenceSource || 'food'} tables. Portion weight is estimated.`,
      };
    }
    return {
      label: item.source === 'ai_photo' ? 'Photo Estimate' : 'AI Estimate',
      tone: 'estimate',
      tooltip: 'Estimated by AI; weigh or adjust oil/portions to increase accuracy.',
    };
  }
  if (item.source === 'verified_db') {
    return {
      label: 'Verified DB · Est. Portion',
      tone: 'grounded',
      tooltip: `Verified ${item.referenceSource || 'South Asian/USDA'} food values using standard household portion weight.`,
    };
  }
  return {
    label: item.confidence === 'high' ? 'Verified' : 'Estimate',
    tone: item.confidence === 'high' ? 'verified' : 'estimate',
    tooltip: 'Standard reference estimate; review portion size as needed.',
  };
}

export function getMealConfidenceStatus(meal: MealEntry): {
  hasAmbiguous: boolean;
  hasEstimated: boolean;
  verifiedCount: number;
  totalCount: number;
  label: string | null;
} {
  const items = meal.foodItems || [];
  const hasAmbiguous = items.some((i) => i.isAmbiguous);
  const hasEstimated = items.some((i) => i.confidence === 'estimated' || i.source === 'ai_photo');
  const verifiedCount = items.filter(
    (i) => !i.isAmbiguous && (i.confidence === 'high' || i.source === 'label' || i.source === 'measured' || i.isDbGrounded)
  ).length;

  let label: string | null = null;
  if (hasAmbiguous) label = 'Needs review';
  else if (hasEstimated) label = 'Est.';

  return {
    hasAmbiguous,
    hasEstimated,
    verifiedCount,
    totalCount: items.length,
    label,
  };
}

export const NutritionConfidenceBadge: React.FC<NutritionConfidenceBadgeProps> = ({
  item,
  compact = false,
}) => {
  const meta = getFoodProvenanceMeta(item);

  const toneClasses = {
    verified: 'bg-accent-soft text-accent-text border-accent/25',
    grounded: 'bg-accent-soft text-accent-text border-accent/25',
    estimate: 'bg-warn-soft text-warn-text border-warn-line',
    review: 'bg-danger-soft text-danger-text border-line',
  }[meta.tone];

  const Icon =
    meta.tone === 'review'
      ? AlertTriangle
      : item.source === 'label'
      ? Tag
      : item.source === 'measured'
      ? Scale
      : item.isDbGrounded || item.source === 'verified_db'
      ? Database
      : meta.tone === 'verified'
      ? CheckCircle2
      : Sparkles;

  return (
    <span
      title={meta.tooltip}
      className={`inline-flex items-center gap-1 rounded-md border font-semibold whitespace-nowrap ${
        compact ? 'text-[9px] px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5'
      } ${toneClasses}`}
    >
      <Icon className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
      <span>{meta.label}</span>
    </span>
  );
};
