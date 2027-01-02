export interface AdCampaignScene {
  kicker: string;
  headline: string;
  subline: string;
  metricLabel: string;
  metricValue: string;
}

export type MncBrandKey =
  | "amazon"
  | "google"
  | "microsoft"
  | "apple"
  | "nvidia"
  | "stripe"
  | "nike"
  | "cocacola"
  | "tesla"
  | "netflix"
  | "flipkart"
  | "zomato"
  | "swiggy"
  | "generic";

export interface MncCampaignMeta {
  brandKey: MncBrandKey;
  brandName: string;
  tagline: string;
  accentColor: string;
  secondaryColor: string;
  ctaLabel: string;
  videoUrl: string | null;
  scenes: AdCampaignScene[];
}

export interface MncAdSeed extends MncCampaignMeta {
  title: string;
  advertiser: string;
  category: string;
  durationSeconds: number;
  revenueUSD: string;
  targetUrl: string;
}

/**
 * 10 verified USA MNC official brand campaigns (YouTube oEmbed verified HTTP 200).
 * Real video playback via youtube-nocookie.com embed with automatic motion fallback.
 */
export const MNC_AD_TASKS: MncAdSeed[] = [
  {
    title: "Amazon Prime Official Showcase",
    advertiser: "Amazon.com Inc. (USA)",
    category: "E-Commerce",
    durationSeconds: 15,
    revenueUSD: "8.00",
    targetUrl: "https://www.amazon.com/prime",
    videoUrl: "https://www.youtube.com/watch?v=JZ5zsOPlagw",
    brandKey: "amazon",
    brandName: "Amazon",
    tagline: "Prime Delivery • Entertainment • AWS Global Cloud",
    accentColor: "#FF9900",
    secondaryColor: "#146EB4",
    ctaLabel: "Explore Prime",
    scenes: [
      { kicker: "GLOBAL COMMERCE", headline: "Delivered At The Speed Of Now", subline: "Fast Prime fulfillment powered by automated logistics across the USA.", metricLabel: "PRIME SPEED", metricValue: "24 HR" },
      { kicker: "AWS INFRASTRUCTURE", headline: "Built For Millions Of Builders", subline: "Elastic compute, AI foundation models, and 99.99% uptime architecture.", metricLabel: "CLOUD REGIONS", metricValue: "33+" },
    ],
  },
  {
    title: "Google Year in Search Spotlight",
    advertiser: "Google LLC / Alphabet (USA)",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "10.00",
    targetUrl: "https://trends.google.com",
    videoUrl: "https://www.youtube.com/watch?v=6v-wKtTz_FE",
    brandKey: "google",
    brandName: "Google",
    tagline: "Gemini AI • Planet-Scale Cloud • Global Search",
    accentColor: "#4285F4",
    secondaryColor: "#34A853",
    ctaLabel: "Explore Google",
    scenes: [
      { kicker: "GEMINI INTELLIGENCE", headline: "Reason Across Text, Code & Video", subline: "Multimodal enterprise intelligence grounded in real-time verified data.", metricLabel: "ACTIVE USERS", metricValue: "3B+" },
      { kicker: "PLANET-SCALE INFRA", headline: "Sub-Millisecond Fiber Network", subline: "BigQuery analytics and cloud workloads running on carbon-free energy.", metricLabel: "EDGE POPS", metricValue: "187+" },
    ],
  },
  {
    title: "Microsoft AI & Enterprise Spotlight",
    advertiser: "Microsoft Corporation (USA)",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "9.50",
    targetUrl: "https://www.microsoft.com/ai",
    videoUrl: "https://www.youtube.com/watch?v=BFF6z6n0skU",
    brandKey: "microsoft",
    brandName: "Microsoft",
    tagline: "Azure Cloud • Responsible AI • Copilot Enterprise",
    accentColor: "#00A4EF",
    secondaryColor: "#7FBA00",
    ctaLabel: "Explore Microsoft",
    scenes: [
      { kicker: "COPILOT FOR WORK", headline: "AI That Amplifies Every Team", subline: "Automate briefs, analyze live data, and ship software securely.", metricLabel: "FORTUNE 500", metricValue: "95%" },
      { kicker: "AZURE CLOUD", headline: "Zero-Trust Security At Global Scale", subline: "SOC 2, ISO 27001, and sovereign cloud readiness built into every layer.", metricLabel: "UPTIME SLA", metricValue: "99.99%" },
    ],
  },
  {
    title: "Apple Watch Series Official Feature",
    advertiser: "Apple Inc. (USA)",
    category: "Consumer Tech",
    durationSeconds: 15,
    revenueUSD: "9.80",
    targetUrl: "https://www.apple.com/watch/",
    videoUrl: "https://www.youtube.com/watch?v=kybYw02Ik8o",
    brandKey: "apple",
    brandName: "Apple",
    tagline: "Precision Silicon • Privacy First • Health Tech",
    accentColor: "#E5E7EB",
    secondaryColor: "#94A3B8",
    ctaLabel: "Explore Apple",
    scenes: [
      { kicker: "APPLE SILICON", headline: "Breakthrough Power. Silent Design.", subline: "Engineered from the ground up for seamless everyday performance.", metricLabel: "LOYALTY", metricValue: "98%" },
      { kicker: "PRIVACY BY DESIGN", headline: "Hardware-Encrypted Security", subline: "Biometric authentication and on-device processing built in.", metricLabel: "ENCRYPTION", metricValue: "100%" },
    ],
  },
  {
    title: "NVIDIA Accelerated AI Factories",
    advertiser: "NVIDIA Corporation (USA)",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "11.00",
    targetUrl: "https://www.nvidia.com",
    videoUrl: "https://www.youtube.com/watch?v=KopRwfR2RJg",
    brandKey: "nvidia",
    brandName: "NVIDIA",
    tagline: "Data Center GPUs • Generative AI • CUDA Stack",
    accentColor: "#76B900",
    secondaryColor: "#A3E635",
    ctaLabel: "Explore NVIDIA",
    scenes: [
      { kicker: "ACCELERATED COMPUTE", headline: "Powering The New Industrial Era", subline: "Next-gen GPU fabrics engineered for training and real-time inference.", metricLabel: "THROUGHPUT", metricValue: "30×" },
      { kicker: "AI FACTORIES", headline: "Build Smarter. Run Greener.", subline: "Dramatically lower energy cost per token across modern hyperscale clouds.", metricLabel: "DEVELOPERS", metricValue: "5M+" },
    ],
  },
  {
    title: "Stripe Fraud Prevention in AI Era",
    advertiser: "Stripe Inc. (USA)",
    category: "FinTech",
    durationSeconds: 15,
    revenueUSD: "8.50",
    targetUrl: "https://stripe.com",
    videoUrl: "https://www.youtube.com/watch?v=8kvihQ-k3lI",
    brandKey: "stripe",
    brandName: "Stripe",
    tagline: "Payments API • Radar Fraud AI • Global Treasury",
    accentColor: "#635BFF",
    secondaryColor: "#00D4FF",
    ctaLabel: "Explore Stripe",
    scenes: [
      { kicker: "PAYMENTS ENGINE", headline: "Accept Payments In 135+ Currencies", subline: "Adaptive fraud radar, one-click checkout, and sub-second authorization.", metricLabel: "API UPTIME", metricValue: "99.999%" },
      { kicker: "TREASURY & PAYOUTS", headline: "Move Money Globally With Ease", subline: "Automated reconciliation, instant Connect payouts, and multi-entity ledgers.", metricLabel: "COUNTRIES", metricValue: "46+" },
    ],
  },
  {
    title: "Nike Official Global Campaign",
    advertiser: "NIKE Inc. (USA)",
    category: "Retail & Apparel",
    durationSeconds: 15,
    revenueUSD: "7.80",
    targetUrl: "https://www.nike.com",
    videoUrl: "https://www.youtube.com/watch?v=h_tSqzIgqiY",
    brandKey: "nike",
    brandName: "Nike",
    tagline: "Athletic Innovation • Global Culture • Performance",
    accentColor: "#F97316",
    secondaryColor: "#E5E7EB",
    ctaLabel: "Explore Nike",
    scenes: [
      { kicker: "PERFORMANCE LAB", headline: "Engineered For Every Athlete", subline: "Next-generation cushioning, breathable weaves, and direct digital drops.", metricLabel: "STORES", metricValue: "1,000+" },
      { kicker: "GLOBAL BRAND", headline: "Just Do It. Everywhere.", subline: "Connecting millions of runners, creators, and athletes worldwide.", metricLabel: "REACH", metricValue: "190+ CTY" },
    ],
  },
  {
    title: "Coca-Cola Official Brand Film",
    advertiser: "The Coca-Cola Company (USA)",
    category: "Beverage & FMCG",
    durationSeconds: 15,
    revenueUSD: "7.40",
    targetUrl: "https://www.coca-colacompany.com",
    videoUrl: "https://www.youtube.com/watch?v=pNl2WZbX78A",
    brandKey: "cocacola",
    brandName: "Coca-Cola",
    tagline: "Refresh The World • Make A Difference",
    accentColor: "#F40009",
    secondaryColor: "#FF5C5C",
    ctaLabel: "Explore Coca-Cola",
    scenes: [
      { kicker: "GLOBAL ICON", headline: "Real Magic Shared Worldwide", subline: "Bringing communities together across 200+ countries every single day.", metricLabel: "COUNTRIES", metricValue: "200+" },
      { kicker: "SUSTAINABILITY", headline: "Crafted For Tomorrow", subline: "Expanding recyclable packaging and water stewardship initiatives globally.", metricLabel: "BRANDS", metricValue: "200+" },
    ],
  },
  {
    title: "Tesla Optimus Robotics Showcase",
    advertiser: "Tesla Inc. (USA)",
    category: "Automotive & AI",
    durationSeconds: 15,
    revenueUSD: "9.20",
    targetUrl: "https://www.tesla.com",
    videoUrl: "https://www.youtube.com/watch?v=KdCq9suNQmk",
    brandKey: "tesla",
    brandName: "Tesla",
    tagline: "Autonomous Systems • EVs • Clean Energy",
    accentColor: "#E82127",
    secondaryColor: "#94A3B8",
    ctaLabel: "Explore Tesla",
    scenes: [
      { kicker: "AUTONOMY & ROBOTICS", headline: "Accelerating Sustainable Energy", subline: "Real-world AI robotics, electric fleets, and grid-scale battery storage.", metricLabel: "SUPERCHARGERS", metricValue: "60,000+" },
      { kicker: "INNOVATION LEAD", headline: "Software-Defined Mobility", subline: "Over-the-air updates continuously improving safety and performance.", metricLabel: "ZERO EMISSION", metricValue: "100%" },
    ],
  },
  {
    title: "Netflix Official Feature Spotlight",
    advertiser: "Netflix Inc. (USA)",
    category: "Media & Streaming",
    durationSeconds: 15,
    revenueUSD: "8.20",
    targetUrl: "https://about.netflix.com",
    videoUrl: "https://www.youtube.com/watch?v=vRdrL3M4D4A",
    brandKey: "netflix",
    brandName: "Netflix",
    tagline: "Cinema Storytelling • Global Reach • 4K HDR",
    accentColor: "#E50914",
    secondaryColor: "#B20710",
    ctaLabel: "Explore Netflix",
    scenes: [
      { kicker: "STREAMING SCALE", headline: "Stories That Move The World", subline: "Connect brand messages with deeply engaged audiences in 4K HDR.", metricLabel: "GLOBAL REACH", metricValue: "280M+" },
      { kicker: "PREMIUM FORMATS", headline: "Cinema-Grade Impact", subline: "Verified full-screen completion metrics on living room TVs and mobile.", metricLabel: "VTR SCORE", metricValue: "96.4%" },
    ],
  },
];

const FALLBACK_META: MncCampaignMeta = {
  brandKey: "generic",
  brandName: "Venus Partner",
  tagline: "Verified Global Brand Campaign",
  accentColor: "#F5B041",
  secondaryColor: "#D4AF37",
  ctaLabel: "Visit Campaign",
  videoUrl: null,
  scenes: [
    { kicker: "VERIFIED CAMPAIGN", headline: "Global Brand Showcase", subline: "Watch the full presentation to verify eligible ad-revenue share.", metricLabel: "VERIFIED", metricValue: "100%" },
    { kicker: "ELIGIBLE REVENUE", headline: "Transparent 20% Share", subline: "Every completed view is logged to MongoDB and credited atomically in PostgreSQL.", metricLabel: "SHARE RATE", metricValue: "20%" },
  ],
};

export function resolveCampaignMeta(task: { title: string; advertiser: string; targetUrl: string }): MncCampaignMeta {
  const hay = `${task.advertiser} ${task.title} ${task.targetUrl}`.toLowerCase();
  const matched = MNC_AD_TASKS.find((m) => hay.includes(m.brandKey) || hay.includes(m.brandName.toLowerCase()));
  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(task.targetUrl) || /youtube\.com|youtu\.be/i.test(task.targetUrl);

  if (matched) {
    return {
      brandKey: matched.brandKey,
      brandName: matched.brandName,
      tagline: matched.tagline,
      accentColor: matched.accentColor,
      secondaryColor: matched.secondaryColor,
      ctaLabel: matched.ctaLabel,
      videoUrl: isDirectVideo ? task.targetUrl : matched.videoUrl,
      scenes: matched.scenes,
    };
  }

  return {
    ...FALLBACK_META,
    brandName: task.advertiser,
    videoUrl: isDirectVideo ? task.targetUrl : null,
  };
}
