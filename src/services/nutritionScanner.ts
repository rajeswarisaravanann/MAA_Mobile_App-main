export type NutritionSafety = "safe" | "limit" | "avoid";

export type NutritionScanResult = {
  matchedFood: string;
  safety: NutritionSafety;
  guidance: string[];
  reason: string;
};

const barcodeToFood: Record<string, string> = {
  "8901030868899": "milk",
  "8901491101771": "banana chips",
  "8901063162360": "dark chocolate",
  "8901030838328": "orange juice",
  "8901491101511": "instant noodles",
};

const avoidKeywords = ["alcohol", "wine", "beer", "raw fish", "sushi", "high mercury fish", "unpasteurized"]; 
const limitKeywords = ["coffee", "caffeine", "tea", "dark chocolate", "soda", "instant noodles", "processed"]; 

const safeFoods = [
  "apple",
  "banana",
  "orange",
  "avocado",
  "pomegranate",
  "mango",
  "papaya",
  "guava",
  "watermelon",
  "kiwi",
  "dates",
  "spinach",
  "carrot",
  "beetroot",
  "broccoli",
  "sweet potato",
  "pumpkin",
  "cucumber",
  "tomato",
  "green beans",
  "peas",
  "lentils",
  "chickpeas",
  "egg",
  "eggs",
  "yogurt",
  "milk",
  "paneer",
  "nuts",
  "almonds",
  "cashews",
  "oats",
  "dal",
  "rice",
  "chapati",
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim();
}

export function lookupFoodFromBarcode(barcode: string): string | null {
  return barcodeToFood[barcode] ?? null;
}

export function classifyFoodForPregnancy(input: string, imageUri?: string): NutritionScanResult {
  const normalized = normalize(input);
  const photoNote = imageUri ? "Photo attached for reference." : undefined;

  if (!normalized) {
    return {
      matchedFood: "Unknown item",
      safety: "limit",
      reason: imageUri
        ? "A photo was captured, but no food name was provided. Enter the food name for best guidance."
        : "No food name was provided.",
      guidance: [
        imageUri ? "Your captured image is saved for reference." : "Enter a clear food name to improve guidance.",
        "Prefer cooked, fresh, and low-processed options.",
        ...(photoNote ? [photoNote] : []),
      ],
    };
  }

  const avoidHit = avoidKeywords.find((keyword) => normalized.includes(keyword));
  if (avoidHit) {
    return {
      matchedFood: input,
      safety: "avoid",
      reason: `Detected high-risk keyword: ${avoidHit}.`,
      guidance: [
        "Avoid this item during pregnancy unless cleared by your clinician.",
        "Choose pasteurized and fully cooked alternatives.",
        "If already consumed and symptoms appear, contact emergency care.",
        ...(photoNote ? [photoNote] : []),
      ],
    };
  }

  const limitHit = limitKeywords.find((keyword) => normalized.includes(keyword));
  if (limitHit) {
    return {
      matchedFood: input,
      safety: "limit",
      reason: `Detected moderation keyword: ${limitHit}.`,
      guidance: [
        "Use this item in small portions.",
        "Pair with hydration and nutrient-dense foods.",
        "Track tolerance and avoid frequent daily intake.",
        ...(photoNote ? [photoNote] : []),
      ],
    };
  }

  const safeHit = safeFoods.find((food) => normalized.includes(food));
  if (safeHit) {
    const safeGuidance = [
      "Safe in normal portions with proper hygiene.",
      "Prefer fresh and well-washed or properly cooked preparation.",
      "Maintain variety across meals for balanced nutrition.",
    ];

    if (safeHit === "papaya") {
      safeGuidance.unshift("Choose ripe papaya only and avoid unripe fruit during pregnancy.");
    }

    return {
      matchedFood: input,
      safety: "safe",
      reason: `Common pregnancy-friendly food detected: ${safeHit}.`,
      guidance: [...safeGuidance, ...(photoNote ? [photoNote] : [])],
    };
  }

  return {
    matchedFood: input,
    safety: "limit",
    reason: "Item not in local high-confidence list.",
    guidance: [
      "Start with a small portion and monitor symptoms.",
      "Avoid raw or unpasteurized versions.",
      "Ask your clinician for personal dietary restrictions.",
      ...(photoNote ? [photoNote] : []),
    ],
  };
}
