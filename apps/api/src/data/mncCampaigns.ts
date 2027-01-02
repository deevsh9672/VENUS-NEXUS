export interface AdCampaignScene {
  kicker: string;
  headline: string;
  subline: string;
  metricLabel: string;
  metricValue: string;
}

export interface MncCampaignMeta {
  brandKey:
    | "amazon"
    | "flipkart"
    | "zomato"
    | "swiggy"
    | "microsoft"
    | "google"
    | "apple"
    | "nvidia"
    | "stripe"
    | "netflix"
    | "generic";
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

export const MNC_AD_TASKS: MncAdSeed[] = [
  {
    title: "Amazon Prime & Cloud Innovation",
    advertiser: "Amazon.com Inc.",
    category: "E-Commerce",
    durationSeconds: 15,
    revenueUSD: "8.00",
    targetUrl: "https://www.amazon.com/prime",
    brandKey: "amazon",
    brandName: "Amazon",
    tagline: "Fast Global Delivery • Cloud Scale • Everyday Value",
    accentColor: "#FF9900",
    secondaryColor: "#146EB4",
    ctaLabel: "Explore Prime",
    videoUrl: null,
    scenes: [
      { kicker: "GLOBAL COMMERCE", headline: "Delivered At The Speed Of Now", subline: "One-day fulfillment powered by automated logistics across continents.", metricLabel: "PRIME SPEED", metricValue: "24 HR" },
      { kicker: "AWS INFRASTRUCTURE", headline: "Built For Millions Of Builders", subline: "Elastic compute, AI foundation models, and 99.99% uptime architecture.", metricLabel: "CLOUD REGIONS", metricValue: "33+" },
      { kicker: "VERIFIED BRAND SPOT", headline: "Shop Smarter. Scale Faster.", subline: "Trusted by households, creators, and Fortune 500 enterprises worldwide.", metricLabel: "SATISFACTION", metricValue: "4.9★" },
    ],
  },
  {
    title: "Flipkart Big Billion Savings Showcase",
    advertiser: "Flipkart Group (Walmart)",
    category: "E-Commerce",
    durationSeconds: 15,
    revenueUSD: "7.50",
    targetUrl: "https://www.flipkart.com",
    brandKey: "flipkart",
    brandName: "Flipkart",
    tagline: "Smart Electronics • Fashion • Instant Fest Deals",
    accentColor: "#2874F0",
    secondaryColor: "#FFE500",
    ctaLabel: "View Showcase",
    videoUrl: null,
    scenes: [
      { kicker: "FESTIVE CAMPAIGN", headline: "Unbeatable Tech & Lifestyle Drops", subline: "Flagship smartphones, laptops, and appliances at direct-brand pricing.", metricLabel: "TOP DEALS", metricValue: "UP TO 70%" },
      { kicker: "EXPRESS NETWORK", headline: "Doorstep Reach Across Cities", subline: "No-cost EMI, instant trade-ins, and verified open-box quality checks.", metricLabel: "PIN CODES", metricValue: "19,000+" },
      { kicker: "PARTNER SPOTLIGHT", headline: "Upgrade Your Everyday Cart", subline: "Backed by Walmart global supply chain standards and buyer protection.", metricLabel: "MEMBERS", metricValue: "500M+" },
    ],
  },
  {
    title: "Zomato Gold Express Dining",
    advertiser: "Zomato Limited",
    category: "Food & Delivery",
    durationSeconds: 15,
    revenueUSD: "7.00",
    targetUrl: "https://www.zomato.com",
    brandKey: "zomato",
    brandName: "Zomato",
    tagline: "Hot Meals • Live Tracking • VIP Dining Privileges",
    accentColor: "#E23744",
    secondaryColor: "#FF6B6B",
    ctaLabel: "Discover Gold",
    videoUrl: null,
    scenes: [
      { kicker: "CRAVINGS DELIVERED", headline: "Your Favorite Kitchens In Minutes", subline: "Fresh local favorites and global chains with real-time fleet tracking.", metricLabel: "AVG DELIVERY", metricValue: "28 MIN" },
      { kicker: "GOLD MEMBERSHIP", headline: "Zero Delivery Fees On Every Order", subline: "Exclusive dining discounts and priority surge protection on weekends.", metricLabel: "PARTNER CAFES", metricValue: "250K+" },
      { kicker: "CULINARY SPOTLIGHT", headline: "Better Food For More People", subline: "Hyper-fresh sourcing and temperature-sealed packaging every time.", metricLabel: "LIVE RATING", metricValue: "4.8★" },
    ],
  },
  {
    title: "Swiggy Instamart 10-Minute Delivery",
    advertiser: "Swiggy Technologies",
    category: "Food & Delivery",
    durationSeconds: 15,
    revenueUSD: "7.00",
    targetUrl: "https://www.swiggy.com",
    brandKey: "swiggy",
    brandName: "Swiggy",
    tagline: "Groceries • Snacks • Essentials In 10 Minutes",
    accentColor: "#FC8019",
    secondaryColor: "#FFB347",
    ctaLabel: "Explore Instamart",
    videoUrl: null,
    scenes: [
      { kicker: "QUICK COMMERCE", headline: "Need It Now? Done In 10.", subline: "Fresh produce, coffee, electronics, and late-night essentials on tap.", metricLabel: "SPEED PROMISE", metricValue: "10 MIN" },
      { kicker: "SWIGGY ONE", headline: "One Pass. Endless Convenience.", subline: "Free food deliveries, Instamart priority, and Dineout savings combined.", metricLabel: "DAILY SKUS", metricValue: "12,000+" },
      { kicker: "URBAN LIFESTYLE", headline: "Unparalleled Convenience", subline: "Hyperlocal dark stores engineered for freshness and lightning dispatch.", metricLabel: "ON-TIME RATE", metricValue: "98.4%" },
    ],
  },
  {
    title: "Microsoft Azure & Copilot Enterprise",
    advertiser: "Microsoft Corporation",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "9.50",
    targetUrl: "https://azure.microsoft.com",
    brandKey: "microsoft",
    brandName: "Microsoft",
    tagline: "Enterprise AI • Azure Cloud • Modern Workplace",
    accentColor: "#00A4EF",
    secondaryColor: "#7FBA00",
    ctaLabel: "Explore Azure",
    videoUrl: null,
    scenes: [
      { kicker: "COPILOT FOR WORK", headline: "AI That Amplifies Every Team", subline: "Automate briefs, analyze live spreadsheets, and ship code twice as fast.", metricLabel: "PRODUCTIVITY", metricValue: "2.4×" },
      { kicker: "AZURE CLOUD", headline: "Zero-Trust Security At Global Scale", subline: "SOC 2, ISO 27001, and sovereign cloud readiness built into every layer.", metricLabel: "UPTIME SLA", metricValue: "99.99%" },
      { kicker: "ENTERPRISE TRUST", headline: "Empower Every Organization", subline: "Seamlessly connecting Microsoft 365, GitHub, Dynamics, and OpenAI models.", metricLabel: "FORTUNE 500", metricValue: "95%" },
    ],
  },
  {
    title: "Google Cloud & Workspace AI",
    advertiser: "Google LLC (Alphabet)",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "10.00",
    targetUrl: "https://cloud.google.com",
    brandKey: "google",
    brandName: "Google",
    tagline: "Gemini AI • Cloud Data • Global Connectivity",
    accentColor: "#4285F4",
    secondaryColor: "#34A853",
    ctaLabel: "Discover Google Cloud",
    videoUrl: null,
    scenes: [
      { kicker: "GEMINI INTELLIGENCE", headline: "Reason Across Text, Code & Video", subline: "Multimodal enterprise intelligence grounded in real-time verified data.", metricLabel: "CONTEXT WINDOW", metricValue: "2M+" },
      { kicker: "PLANET-SCALE INFRA", headline: "Sub-Millisecond Fiber Network", subline: "Run BigQuery analytics and Kubernetes workloads with carbon-free energy.", metricLabel: "EDGE POPS", metricValue: "187+" },
      { kicker: "WORKSPACE AI", headline: "Collaborate Without Friction", subline: "Smart drafting, live meeting notes, and enterprise-grade privacy controls.", metricLabel: "ACTIVE USERS", metricValue: "3B+" },
    ],
  },
  {
    title: "Apple Business & Mac Mobility",
    advertiser: "Apple Inc.",
    category: "Tech",
    durationSeconds: 20,
    revenueUSD: "9.80",
    targetUrl: "https://www.apple.com/business/",
    brandKey: "apple",
    brandName: "Apple",
    tagline: "Apple Silicon • Privacy First • All-Day Power",
    accentColor: "#E5E7EB",
    secondaryColor: "#94A3B8",
    ctaLabel: "View Mac For Work",
    videoUrl: null,
    scenes: [
      { kicker: "APPLE SILICON", headline: "Breakthrough Power. Silent Design.", subline: "Engineered from the ground up for pro creative, AI, and engineering flows.", metricLabel: "BATTERY LIFE", metricValue: "22 HR" },
      { kicker: "SECURITY BY DESIGN", headline: "Hardware-Encrypted Privacy", subline: "Biometric Touch ID, FileVault, and zero-touch fleet deployment out of box.", metricLabel: "ZERO-TOUCH", metricValue: "100%" },
      { kicker: "ECOSYSTEM SYNC", headline: "Work Seamlessly Everywhere", subline: "AirDrop, Handoff, and Universal Control across Mac, iPad, and iPhone.", metricLabel: "USER LOYALTY", metricValue: "98%" },
    ],
  },
  {
    title: "NVIDIA Accelerated AI Infrastructure",
    advertiser: "NVIDIA Corporation",
    category: "Cloud & AI",
    durationSeconds: 20,
    revenueUSD: "11.00",
    targetUrl: "https://www.nvidia.com",
    brandKey: "nvidia",
    brandName: "NVIDIA",
    tagline: "Tensor Cores • Generative AI • Data Center Scale",
    accentColor: "#76B900",
    secondaryColor: "#A3E635",
    ctaLabel: "Explore AI Compute",
    videoUrl: null,
    scenes: [
      { kicker: "ACCELERATED COMPUTE", headline: "Powering The New Industrial Era", subline: "Next-gen GPU fabrics engineered for training and real-time inference.", metricLabel: "THROUGHPUT", metricValue: "30×" },
      { kicker: "CUDA ECOSYSTEM", headline: "From Research To Production", subline: "Unified software stack trusted by millions of AI engineers globally.", metricLabel: "DEVELOPERS", metricValue: "5M+" },
      { kicker: "AI FACTORIES", headline: "Build Smarter. Run Greener.", subline: "Dramatically lower energy cost per token across modern hyperscale clouds.", metricLabel: "EFFICIENCY", metricValue: "25×" },
    ],
  },
  {
    title: "Stripe Global Treasury & Payments",
    advertiser: "Stripe Inc.",
    category: "FinTech",
    durationSeconds: 15,
    revenueUSD: "8.50",
    targetUrl: "https://stripe.com",
    brandKey: "stripe",
    brandName: "Stripe",
    tagline: "Financial Infrastructure • Global Payouts • Instant API",
    accentColor: "#635BFF",
    secondaryColor: "#00D4FF",
    ctaLabel: "Explore Stripe",
    videoUrl: null,
    scenes: [
      { kicker: "PAYMENTS ENGINE", headline: "Accept Payments In 135+ Currencies", subline: "Adaptive fraud radar, one-click checkout, and sub-second authorization.", metricLabel: "API UPTIME", metricValue: "99.999%" },
      { kicker: "TREASURY & PAYOUTS", headline: "Move Money Globally With Ease", subline: "Automated reconciliation, instant Connect payouts, and multi-entity ledgers.", metricLabel: "COUNTRIES", metricValue: "46+" },
      { kicker: "FINTECH STANDARD", headline: "Built For Internet Revenue", subline: "From ambitious startups to global leaders processing trillions annually.", metricLabel: "AUTH LIFT", metricValue: "+1.8%" },
    ],
  },
  {
    title: "Netflix Ad-Supported Brand Spotlight",
    advertiser: "Netflix Inc.",
    category: "Media",
    durationSeconds: 15,
    revenueUSD: "8.20",
    targetUrl: "https://about.netflix.com",
    brandKey: "netflix",
    brandName: "Netflix",
    tagline: "Cinema Storytelling • Global Reach • Brand Safe",
    accentColor: "#E50914",
    secondaryColor: "#B20710",
    ctaLabel: "View Media Kit",
    videoUrl: null,
    scenes: [
      { kicker: "STREAMING SCALE", headline: "Stories That Move The World", subline: "Connect brand messages with deeply engaged audiences in 4K HDR.", metricLabel: "GLOBAL REACH", metricValue: "280M+" },
      { kicker: "PREMIUM FORMATS", headline: "Unmissable Cultural Moments", subline: "Live events, award-winning originals, and brand-safe placements.", metricLabel: "ATTENTION", metricValue: "92%" },
      { kicker: "MEDIA SPOTLIGHT", headline: "Cinema-Grade Impact", subline: "Verified full-screen completion metrics on living room TVs and mobile.", metricLabel: "VTR SCORE", metricValue: "96.4%" },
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
    { kicker: "THANK YOU", headline: "Ready To Claim Reward", subline: "Your verified view duration is complete. Claim directly into your USD ledger.", metricLabel: "STATUS", metricValue: "LIVE" },
  ],
};

export function resolveCampaignMeta(task: { title: string; advertiser: string; targetUrl: string }): MncCampaignMeta {
  const hay = `${task.advertiser} ${task.title} ${task.targetUrl}`.toLowerCase();
  const matched = MNC_AD_TASKS.find((m) => hay.includes(m.brandKey));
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
