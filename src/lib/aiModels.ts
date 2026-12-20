export type PlanId = 'free' | 'starter' | 'plus' | 'pro' | 'ultra';

export type AIModelId =
  | 'ember-default'
  | 'gemini-pro-xhigh'
  | 'gemini-literary'
  | 'claude-4-sonnet'
  | 'deepseek-4'
  | 'gpt-4o'
  | 'mistral-large';

export interface AIModelSpec {
  id: AIModelId;
  name: string;
  provider: string;
  tier: 'default' | 'powerful';
  tokenCost: number;
  speedLabel: string;
  description: string;
  highlights: string[];
  envKeyName?: string;
}

export interface RechargePlan {
  id: Exclude<PlanId, 'free'>;
  name: string;
  priceCents: number;
  priceLabel: string;
  inrPaise: number;
  inrPriceLabel: string;
  tokens: number;
  bonusLabel?: string;
  description: string;
  popular?: boolean;
}

export const DEFAULT_AI_MODEL_ID: AIModelId = 'ember-default';

export const AI_MODELS: AIModelSpec[] = [
  {
    id: 'ember-default',
    name: 'Ember Standard',
    provider: 'Ember AI (Default)',
    tier: 'default',
    tokenCost: 0,
    speedLabel: 'Free · Instant',
    description:
      'Default everyday roleplay AI included free for every user—zero tokens required and automatic fallback when out of tokens.',
    highlights: ['Always free (0 tokens)', 'Fast replies', 'Supports images & web search'],
  },
  {
    id: 'gemini-pro-xhigh',
    name: 'Gemini 4 Pro',
    provider: 'Google Gemini',
    tier: 'powerful',
    tokenCost: 10,
    speedLabel: 'Deep Reasoning',
    description:
      'Flagship Gemini 4 Pro engine with maximum reasoning depth for sharp character memory, multi-turn plots, and electric dialogue.',
    highlights: ['Max reasoning depth', 'Long-scene continuity', 'Ready with tokens'],
  },
  {
    id: 'gemini-literary',
    name: 'Gemini Literary Pro',
    provider: 'Google Gemini',
    tier: 'powerful',
    tokenCost: 8,
    speedLabel: 'Rich Prose',
    description:
      'Tuned for immersive sensory storytelling, high-chemistry banter, and expressive multi-paragraph scenes.',
    highlights: ['Sensory novel prose', 'High-chemistry pacing', 'Ready with tokens'],
  },
  {
    id: 'claude-4-sonnet',
    name: 'Claude 4 Sonnet',
    provider: 'Anthropic',
    tier: 'powerful',
    tokenCost: 12,
    speedLabel: 'Nuanced Prose',
    description:
      'Anthropic Claude 4 Sonnet—renowned for natural subtext, emotional depth, and human-like character voice.',
    highlights: ['Natural subtext', 'Expressive character voice', 'Anthropic API'],
    envKeyName: 'ANTHROPIC_API_KEY',
  },
  {
    id: 'deepseek-4',
    name: 'DeepSeek 4.0',
    provider: 'DeepSeek',
    tier: 'powerful',
    tokenCost: 8,
    speedLabel: 'Creative Power',
    description:
      'DeepSeek 4.0 high-IQ narrative engine built for bold character dynamics, sharp wit, and fast scene progression.',
    highlights: ['Bold dialogue', 'Fast creative pacing', 'DeepSeek API'],
    envKeyName: 'DEEPSEEK_API_KEY',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o Flagship',
    provider: 'OpenAI',
    tier: 'powerful',
    tokenCost: 12,
    speedLabel: 'Versatile',
    description:
      'OpenAI flagship multimodal engine delivering crisp pacing, playful tension, and adaptable worldbuilding.',
    highlights: ['Adaptive tone', 'Sharp comedic & dramatic timing', 'OpenAI API'],
    envKeyName: 'OPENAI_API_KEY',
  },
  {
    id: 'mistral-large',
    name: 'Mistral Large',
    provider: 'Mistral AI',
    tier: 'powerful',
    tokenCost: 8,
    speedLabel: 'Unfiltered Flair',
    description:
      'European flagship model prized for expressive, unstilted literary phrasing and vivid modern scenes.',
    highlights: ['Expressive prose', 'Strong dialogue flow', 'Mistral API'],
    envKeyName: 'MISTRAL_API_KEY',
  },
];

export const RECHARGE_PLANS: RechargePlan[] = [
  {
    id: 'starter',
    name: 'Starter Pack',
    priceCents: 499,
    priceLabel: '$4.99',
    inrPaise: 39900,
    inrPriceLabel: '₹399',
    tokens: 500,
    description: 'Try Gemini 4 Pro, DeepSeek 4.0, or Claude 4 Sonnet across dozens of intense scenes.',
  },
  {
    id: 'plus',
    name: 'Creator Plus',
    priceCents: 999,
    priceLabel: '$9.99',
    inrPaise: 79900,
    inrPriceLabel: '₹799',
    tokens: 1400,
    bonusLabel: '+40% Bonus',
    description: 'Best value for daily roleplay sessions with premium reasoning and rich prose.',
    popular: true,
  },
  {
    id: 'pro',
    name: 'Pro Studio',
    priceCents: 1999,
    priceLabel: '$19.99',
    inrPaise: 149900,
    inrPriceLabel: '₹1,499',
    tokens: 3500,
    bonusLabel: '+75% Bonus',
    description: 'Built for marathon sagas, custom lorebooks, and long-form multi-character stories.',
  },
  {
    id: 'ultra',
    name: 'Ultra Vault',
    priceCents: 4999,
    priceLabel: '$49.99',
    inrPaise: 399900,
    inrPriceLabel: '₹3,999',
    tokens: 10000,
    bonusLabel: '+100% Bonus',
    description: 'Maximum token reserve for power creators and uninterrupted flagship model access.',
  },
];

export function getAIModelSpec(modelId?: string | null): AIModelSpec {
  return AI_MODELS.find((m) => m.id === modelId) ?? AI_MODELS[0];
}
