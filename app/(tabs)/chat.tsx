import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { speakText, stopSpeaking, localeForLanguage } from "../../src/utils/tts";

let ImagePicker: any = null;
let isImagePickerAvailable = false;

try {
  ImagePicker = require("expo-image-picker");
  isImagePickerAvailable = Boolean(
    ImagePicker &&
    typeof ImagePicker.launchCameraAsync === "function" &&
    typeof ImagePicker.launchImageLibraryAsync === "function"
  );
} catch {
  ImagePicker = null;
  isImagePickerAvailable = false;
}

let ExpoSpeechRecognitionModule: any = null;
let useSpeechRecognitionEvent: ((eventName: string, listener: (event: any) => void) => void) | null = null;

try {
  const speechRecognitionPackage: any = require("expo-speech-recognition");
  ExpoSpeechRecognitionModule = speechRecognitionPackage.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = speechRecognitionPackage.useSpeechRecognitionEvent;
} catch {
  ExpoSpeechRecognitionModule = null;
  useSpeechRecognitionEvent = null;
}

function useOptionalSpeechRecognitionEvent(eventName: string, listener: (event: any) => void) {
  if (useSpeechRecognitionEvent) {
    useSpeechRecognitionEvent(eventName, listener);
  }
}
import { Camera, Heart, Mic, Plus, SendHorizontal, Volume2, VolumeX } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LanguageSelector } from "@/components/LanguageSelector";
import { EmergencySupportButton } from "@/components/EmergencySupportButton";

import {
  ChatMedia,
  ChatMessage,
  ChatSource,
  convertFileUriToBase64,
  sendChat,
} from "@/services/api";
import { colors, fonts } from "@/constants/theme";
import foodData from "@/data/foodData";
import { foods as foodCatalog } from "@/data/foods";
import { useApp } from "@/context/AppContext";

type FoodItem = {
  id: string;
  name: string;
  vitamin: string;
  image: string;
  category?: "fruit" | "vegetable" | "protein" | "dairy" | "other";
  advantages: string[];
  disadvantages: string[];
  nutrients?: string[];
  recommendedIntake?: string;
  trimesterSuitability?: string;
  warnings?: string[];
};

type Exchange = {
  id: string;
  question: string;
  answer: string;
  sources?: ChatSource[];
  media?: ChatMedia[];
};

const quickActions = [
  "Quick Actions",
  "What should I eat today?",
  "Is light exercise safe?",
  "What are warning signs I should not ignore?",
] as const;

const introText =
  "Hello! I'm your Maternal AI assistant. Ask anything and I will respond with live, grounded support.";

const nutritionKeywords = [
  "eat",
  "eating",
  "food",
  "nutrition",
  "meal",
  "diet",
  "fruit",
  "vegetable",
  "protein",
  "iron",
  "hydration",
  "water",
  "snack",
  "trimester",
  "pregnancy",
  "avoid",
  "banana",
  "healthy",
];

const languageToLocale: Record<string, string> = {
  English: "en-US",
  தமிழ்: "ta-IN",
  "हिन्दी": "hi-IN",
  తెలుగు: "te-IN",
  मराठी: "mr-IN",
  "മലയാളം": "ml-IN",
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function getSpeechTranscript(event: any) {
  return (
    event?.results?.[0]?.transcript?.trim() ??
    event?.result?.text?.trim() ??
    event?.value?.trim() ??
    event?.transcript?.trim() ??
    event?.bestTranscription?.formattedString?.trim() ??
    ""
  );
}

function buildFoodOnlyAnswer(question: string) {
  const normalizedQuestion = normalizeText(question);
  const hasNutritionIntent = nutritionKeywords.some((keyword) => normalizedQuestion.includes(keyword));

  if (!hasNutritionIntent) return null;

  const questionTokens = normalizedQuestion
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);

  const directMatches = Object.entries(foodData)
    .filter(([name]) => {
      const normalizedName = normalizeText(name);
      return questionTokens.some((token) => normalizedName.includes(token));
    })
    .slice(0, 4);

  const fallbackFoods = ["avocado", "banana", "spinach", "dates", "lentils", "yogurt"];
  const selectedEntries = directMatches.length
    ? directMatches
    : fallbackFoods
        .map((key) => [key, foodData[key]] as const)
        .filter((entry) => Boolean(entry[1]))
        .slice(0, 6);

  if (selectedEntries.length === 0) {
    return [
      "I could not find enough food details right now. Try asking about a specific fruit, vegetable, or meal item like spinach, banana, or paneer.",
      "For pregnancy nutrition, focus on balanced meals with protein, iron, fiber, healthy fats, and hydration.",
      "Avoid unwashed produce, raw meat, and food that may cause foodborne illness.",
    ].join("\n");
  }

  const lines = selectedEntries.map(([name, details]) => {
    const safeName = name
      .split(" ")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

    const mainBenefit = details.advantages[0] ?? "Nutritious in moderation";
    const caution = details.disadvantages[0] ?? "Use moderate portions";

    return `- ${safeName}: ${mainBenefit}. Caution: ${caution}.`;
  });

  return [
    "Based on our food data, these are relevant pregnancy-friendly options:",
    ...lines,
    "Use variety and moderate portions through the day.",
  ].join("\n");
}

function buildStructuredNutritionAnswer(question: string) {
  const normalizedQuestion = normalizeText(question);
  const hasNutritionIntent = nutritionKeywords.some((keyword) => normalizedQuestion.includes(keyword));
  if (!hasNutritionIntent) return null;

  const hydrationAdvice = [
    "Drink 8 to 10 cups of water daily, more when you are active or in warm weather.",
    "Add hydrating foods like watermelon, cucumber, yogurt, and soups to your meals.",
  ];

  if (normalizedQuestion.includes("what should i eat today") || normalizedQuestion.includes("what should i eat")) {
    return [
      "Pregnancy day plan:",
      "- Breakfast: Oats or idli with banana, yogurt, and a handful of almonds.",
      "- Mid-morning snack: Apple, dates, or pomegranate with water.",
      "- Lunch: Brown rice or roti, dal or lentils, cooked spinach, carrot, and paneer.",
      "- Afternoon snack: Cucumber sticks with hummus, boiled chickpeas, or fresh fruit.",
      "- Dinner: Vegetable stew or soup, sweet potato, broccoli, and a glass of milk.",
      "Top choices:",
      "- Apple, banana, orange, avocado, spinach, broccoli, lentils, yogurt, paneer, and dates.",
      "Why this helps:",
      "- This combination supports iron, calcium, protein, fiber, healthy fats, and vitamins that are important during pregnancy.",
      "Safety notes:",
      "- Wash produce well, cook legumes thoroughly, choose pasteurized dairy, and keep foods fresh.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("is banana good") || (normalizedQuestion.includes("banana") && normalizedQuestion.includes("pregnancy"))) {
    return [
      "Banana is a pregnancy-friendly fruit.",
      "Benefits:",
      "- Provides potassium, vitamin B6, fiber, and gentle energy.",
      "Recommended intake:",
      "- One small to medium banana per day is a good choice.",
      "Trimester note:",
      "- Safe in all trimesters, but choose ripe bananas if you are sensitive to digestion.",
      "Warnings:",
      "- Eat in moderation if you are managing blood sugar or gestational diabetes.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("foods rich in iron") || normalizedQuestion.includes("iron rich") || normalizedQuestion.includes("iron foods")) {
    return [
      "Iron-rich pregnancy foods:",
      "- Spinach, beetroot, lentils, chickpeas, paneer, dates, and fortified milk.",
      "Benefits:",
      "- Supports red blood cell production, reduces fatigue, and supports baby growth.",
      "How to eat:",
      "- Pair plant-based iron sources with vitamin C foods like orange, tomato, or guava for better absorption.",
      "Recommended intake:",
      "- Include one iron-rich meal each day, plus iron-supporting snacks such as dates or almonds.",
      "Warnings:",
      "- Avoid excessive raw greens and take supplements only as advised by your healthcare provider.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("first trimester")) {
    return [
      "First trimester nutrition:",
      "- Focus on gentle, easy-to-digest foods like banana, yogurt, cooked spinach, and light soups.",
      "- Try small frequent meals with protein, fiber, and hydration.",
      "Benefits:",
      "- Helps manage nausea while supporting early fetal development.",
      "Recommended intake:",
      "- Choose a mix of fruit, vegetables, protein, and whole grains in smaller portions.",
      "Warnings:",
      "- Avoid spicy or fried foods if they cause discomfort, and avoid raw or undercooked protein.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("third trimester")) {
    return [
      "Third trimester nutrition:",
      "- Choose nutrient-dense foods like milk, paneer, lentils, broccoli, sweet potato, and dates.",
      "Benefits:",
      "- Supports baby’s rapid growth, bone development, and energy needs.",
      "Recommended intake:",
      "- Have a balanced plate with protein, vegetables, whole grains, and dairy at each meal.",
      "Warnings:",
      "- Avoid very large meals that may cause reflux or discomfort, and keep meals light in the evening.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("how much water") || normalizedQuestion.includes("drink water") || normalizedQuestion.includes("hydration")) {
    return [
      "Hydration during pregnancy:",
      "- Aim for 8 to 10 cups of water daily, more when you are active or in warm weather.",
      "- Include hydrating foods like watermelon, cucumber, buttermilk, and soups.",
      "- Sip water regularly instead of drinking large amounts at once.",
      "Benefits:",
      "- Helps digestion, supports blood volume, and reduces swelling.",
    ].join("\n");
  }

  if (normalizedQuestion.includes("healthy snacks") || normalizedQuestion.includes("snack")) {
    return [
      "Healthy pregnancy snacks:",
      "- Yogurt with fruit or nuts, roasted chickpeas, sliced cucumber with hummus, and boiled eggs.",
      "- Fresh fruit like apple, orange, guava, or grapes paired with a protein source.",
      "Benefits:",
      "- Provides steady energy, protein, fiber, and micronutrients between meals.",
      "Recommended intake:",
      "- Choose light, balanced snacks and avoid overly processed or sugary treats.",
      ...hydrationAdvice,
    ].join("\n");
  }

  if (normalizedQuestion.includes("what foods should i avoid") || normalizedQuestion.includes("foods should i avoid") || normalizedQuestion.includes("avoid")) {
    return [
      "Foods to avoid during pregnancy:",
      "- Alcohol, raw or undercooked seafood, raw eggs, unpasteurized dairy, and high-mercury fish.",
      "- Unwashed produce, deli meats, raw sprouts, and overly processed snack foods.",
      "Safety notes:",
      "- Confirm with your clinician before trying new foods or supplements.",
      "Recommended alternative:",
      "- Choose cooked vegetables, pasteurized dairy, well-cooked protein, and fresh fruit.",
      ...hydrationAdvice,
    ].join("\n");
  }

  return [
    "During pregnancy, focus on fruits, vegetables, protein-rich foods, dairy products, and hydration.",
    "Eat a variety of apples, bananas, spinach, lentils, yogurt, paneer, and hydrating fruits like watermelon.",
    "Keep meals balanced, choose cooked or pasteurized foods, and discuss any special diet with your health provider.",
  ].join("\n");
}

function buildQuickSupportFallbackAnswer(question: string) {
  const normalizedQuestion = normalizeText(question);

  const hasNutritionIntent =
    normalizedQuestion.includes("what should i eat") ||
    normalizedQuestion.includes("nutrition") ||
    normalizedQuestion.includes("hungry") ||
    normalizedQuestion.includes("meal") ||
    normalizedQuestion.includes("food");

  if (hasNutritionIntent) {
    return [
      "Try this simple pregnancy-safe meal plan for today:",
      "- Breakfast: Oats or idli with fruit + nuts.",
      "- Lunch: Rice/roti, dal, leafy veg, and curd.",
      "- Snack: Fruit + roasted chana or seeds.",
      "- Dinner: Protein + vegetables + whole grains.",
      "Hydrate through the day and include iron + vitamin C foods.",
    ].join("\n");
  }

  const hasExerciseIntent =
    normalizedQuestion.includes("exercise") ||
    normalizedQuestion.includes("workout") ||
    normalizedQuestion.includes("walk") ||
    normalizedQuestion.includes("yoga");

  if (hasExerciseIntent) {
    return [
      "Light exercise is usually helpful in pregnancy if your clinician has not restricted activity:",
      "- 20 to 30 min gentle walk.",
      "- Prenatal stretches or breathing.",
      "- Stop if you feel pain, dizziness, bleeding, contractions, or shortness of breath.",
      "If you have high-risk pregnancy conditions, confirm your routine with your doctor first.",
    ].join("\n");
  }

  const hasSleepIntent =
    normalizedQuestion.includes("sleep") ||
    normalizedQuestion.includes("insomnia") ||
    normalizedQuestion.includes("night");

  if (hasSleepIntent) {
    return [
      "To sleep better during pregnancy, try:",
      "- Left-side sleeping with a pillow between knees.",
      "- Light dinner 2 to 3 hours before bed.",
      "- No caffeine late evening and reduce screen time before sleep.",
      "- Slow breathing for 5 minutes before bed.",
    ].join("\n");
  }

  const hasMentalHealthIntent =
    normalizedQuestion.includes("mental") ||
    normalizedQuestion.includes("stress") ||
    normalizedQuestion.includes("anxiety") ||
    normalizedQuestion.includes("lonely") ||
    normalizedQuestion.includes("overwhelm");

  if (hasMentalHealthIntent) {
    return [
      "You are not alone. Try this 5-minute reset now:",
      "- Inhale 4 sec, exhale 6 sec for 10 rounds.",
      "- Drink water and sit in a comfortable position.",
      "- Message one trusted person and share how you feel.",
      "If low mood or anxiety lasts several days, please reach out to a clinician.",
    ].join("\n");
  }

  const hasWarningSignsIntent =
    normalizedQuestion.includes("warning") ||
    normalizedQuestion.includes("danger") ||
    normalizedQuestion.includes("emergency");

  if (hasWarningSignsIntent) {
    return [
      "Urgent warning signs in pregnancy include:",
      "- Heavy bleeding or leaking fluid.",
      "- Severe abdominal pain or regular painful contractions.",
      "- Severe headache, blurred vision, or face/hand swelling.",
      "- Fever, chest pain, or breathing difficulty.",
      "If any are present, seek emergency care immediately.",
    ].join("\n");
  }

  return null;
}

function quickSupportTopicPrompt(topic: string) {
  const normalizedTopic = topic.trim().toLowerCase();

  if (normalizedTopic === "nutrition") {
    return "Please provide clear pregnancy nutrition guidance focusing on a balanced diet, hydration, and safe foods.";
  }

  if (normalizedTopic === "exercise") {
    return "Please provide safe pregnancy exercises and movement recommendations that are gentle and appropriate for pregnancy.";
  }

  if (normalizedTopic === "sleep") {
    return "Please provide pregnancy sleep recommendations for comfort, positioning, and getting better rest.";
  }

  if (normalizedTopic === "mental health") {
    return "Please provide emotional wellness support during pregnancy, including stress management and mood care.";
  }

  return `Please provide pregnancy guidance about ${topic}.`;
}

export default function ChatScreen() {
  const { selectedLanguage } = useApp();
  const router = useRouter();
  const locale = languageToLocale[selectedLanguage] ?? "en-US";

  const scrollRef = useRef<ScrollView | null>(null);
  const params = useLocalSearchParams<{ q?: string; topic?: string }>();
  const consumedPrefillRef = useRef<string>("");

  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const canUseSpeechRecognition = Boolean(
    ExpoSpeechRecognitionModule &&
      useSpeechRecognitionEvent &&
      typeof ExpoSpeechRecognitionModule.requestPermissionsAsync === "function"
  );

  useOptionalSpeechRecognitionEvent("start", () => {
    setIsRecording(true);
  });

  useOptionalSpeechRecognitionEvent("end", async () => {
    setIsRecording(false);
    if (!canUseSpeechRecognition) return;

    try {
      await ExpoSpeechRecognitionModule.stop();
    } catch {
      // Some platforms already stop automatically on speech end.
    }
  });

  useOptionalSpeechRecognitionEvent("result", (event: any) => {
    const transcript = getSpeechTranscript(event);
    if (!transcript) return;
    setInput((current) => (current.trim() ? `${current.trim()} ${transcript}` : transcript));
  });

  useOptionalSpeechRecognitionEvent("error", (event: any) => {
    setIsRecording(false);
    const message = event?.message ?? event?.error ?? "Speech recognition failed.";
    Alert.alert("Voice input error", String(message));
  });

  const foods = useMemo<FoodItem[]>(() => {
    const fallback = {
      advantages: ["Nutritious in moderation"],
      disadvantages: ["Check portions and individual tolerance"],
      nutrients: ["Balanced macronutrients"],
      warnings: ["Follow your clinician's guidance"],
    };

    const featuredFoodKeys = [
      "apple",
      "banana",
      "orange",
      "avocado",
      "mango",
      "guava",
      "kiwi",
      "watermelon",
      "dates",
      "pomegranate",
      "grapes",
      "spinach",
      "carrot",
      "beetroot",
      "broccoli",
      "pumpkin",
      "sweet potato",
      "tomato",
      "cucumber",
      "peas",
      "green beans",
      "lentils",
      "chickpeas",
      "eggs",
      "yogurt",
      "milk",
      "paneer",
      "almonds",
    ];

    const featured = featuredFoodKeys
      .map((key) => {
        const catalogItem = foodCatalog.find((item) => item.name.toLowerCase() === key);
        const details = foodData[key];
        if (!catalogItem && !details) return null;

        return {
          id: key,
          name: catalogItem?.name ?? key.charAt(0).toUpperCase() + key.slice(1),
          vitamin: details?.nutrients?.[0] ?? "Nutrient-rich",
          image: details?.image ?? catalogItem?.image ?? "",
          category: details?.category,
          advantages: details?.advantages ?? fallback.advantages,
          disadvantages: details?.disadvantages ?? fallback.disadvantages,
          nutrients: details?.nutrients ?? fallback.nutrients,
          recommendedIntake: details?.recommendedIntake,
          trimesterSuitability: details?.trimesterSuitability,
          warnings: details?.warnings ?? fallback.warnings,
        };
      })
      .filter((item): item is FoodItem => item !== null);

    if (featured.length > 0) {
      return featured;
    }

    return foodCatalog.slice(0, 12).map((item) => {
      const key = item.name.toLowerCase();
      const details = foodData[key];
      return {
        id: key,
        name: item.name,
        vitamin: details?.nutrients?.[0] ?? item.nutrition ?? "Nutrient-rich",
        image: details?.image ?? item.image,
        category: details?.category,
        advantages: details?.advantages ?? fallback.advantages,
        disadvantages: details?.disadvantages ?? fallback.disadvantages,
        nutrients: details?.nutrients ?? fallback.nutrients,
        recommendedIntake: details?.recommendedIntake,
        trimesterSuitability: details?.trimesterSuitability,
        warnings: details?.warnings ?? fallback.warnings,
      };
    });
  }, []);

  const requiredFruitIds = [
    "apple",
    "banana",
    "orange",
    "avocado",
    "mango",
    "guava",
    "kiwi",
    "watermelon",
    "dates",
    "pomegranate",
    "grapes",
  ] as const;

  const fruitFoods = useMemo(
    () => requiredFruitIds
      .map((key) => foods.find((item) => item.id === key))
      .filter((item): item is FoodItem => Boolean(item)),
    [foods]
  );
  const vegetableFoods = useMemo(() => foods.filter((item) => item.category === "vegetable"), [foods]);
  const proteinFoods = useMemo(() => foods.filter((item) => item.category === "protein" || item.category === "dairy"), [foods]);
  const hasTypedInput = input.trim().length > 0;

  const formatFoodDetails = (food: FoodItem) => {
    return [
      `Here is some pregnancy-safe guidance for ${food.name}:`,
      `Benefits: ${food.advantages.join(", ")}.`,
      `Nutrients: ${food.nutrients?.join(", ") ?? food.vitamin}.`,
      `Recommended intake: ${food.recommendedIntake ?? "Include this food in moderate portions as part of balanced meals."}`,
      `Trimester suitability: ${food.trimesterSuitability ?? "Suitable throughout pregnancy when eaten in moderation."}`,
      `Warnings: ${food.warnings?.join(", ") ?? food.disadvantages.join(", ")}.`,
    ].join("\n");
  };

  const onSelectFood = (food: FoodItem) => {
    setSelectedFoodId(food.id);
    setExchanges((prev) => [
      ...prev,
      {
        id: `food-${Date.now()}`,
        question: `Tell me about ${food.name}`,
        answer: formatFoodDetails(food),
      },
    ]);
    scrollToBottom();
  };

  const onQuickAction = (action: (typeof quickActions)[number]) => {
    if (action === "Quick Actions") return;
    setInput(action);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
  };

  const animateAnswer = async (exchangeId: string, fullText: string) => {
    const chunks = fullText.split(" ");
    let next = "";

    for (const chunk of chunks) {
      next = next ? `${next} ${chunk}` : chunk;
      setExchanges((prev) =>
        prev.map((item) => (item.id === exchangeId ? { ...item, answer: next } : item))
      );
      scrollToBottom();
      await sleep(28);
    }
  };

  const getLatestImageContextMessages = useCallback(
    async (question: string) => {
      const lastImageExchange = [...exchanges]
        .reverse()
        .find((exchange) => exchange.media?.some((item) => item.type === "image"));

      if (!lastImageExchange) return [];

      const visualQuery = /\b(this|image|photo|picture|analyze|safe|food|eat|what is|how is)\b/i;
      if (!visualQuery.test(question)) return [];

      const getImageMimeType = (url: string): string => {
        if (url.includes(".png")) return "image/png";
        if (url.includes(".gif")) return "image/gif";
        if (url.includes(".webp")) return "image/webp";
        return "image/jpeg"; // default to JPEG
      };

      const imageMessages = await Promise.all(
        lastImageExchange.media
          ?.filter((item) => item.type === "image")
          .map(async (item) => {
            try {
              // Convert file URI to base64 data URL
              const base64 = await convertFileUriToBase64(item.url);
              const mimeType = getImageMimeType(item.url);
              const dataUrl = `data:${mimeType};base64,${base64}`;
              console.log("Image converted to data URL for AI:", item.title, mimeType);
              return {
                role: "user" as const,
                content: { type: "image", image_url: { url: dataUrl } },
              };
            } catch (err) {
              console.warn("Failed to convert image URI to base64:", item.url, err);
              // Fallback: try using the URL directly
              return {
                role: "user" as const,
                content: { type: "image", image_url: { url: item.url } },
              };
            }
          }) ?? []
      );

      return imageMessages;
    },
    [exchanges]
  );

  const sendQuestion = useCallback(
    async (textValue: string) => {
      const text = textValue.trim();
      if (!text || loading) return;

      setInput("");

      const imageContextMessages = await getLatestImageContextMessages(text);
      const shouldUseAi = imageContextMessages.length > 0;

      if (!shouldUseAi) {
        const structuredNutritionAnswer = buildStructuredNutritionAnswer(text);
        if (structuredNutritionAnswer) {
          setExchanges((prev) => [
            ...prev,
            {
              id: `${Date.now()}`,
              question: text,
              answer: structuredNutritionAnswer,
            },
          ]);
          scrollToBottom();
          return;
        }

        const foodOnlyAnswer = buildFoodOnlyAnswer(text);
        if (foodOnlyAnswer) {
          setExchanges((prev) => [
            ...prev,
            {
              id: `${Date.now()}`,
              question: text,
              answer: foodOnlyAnswer,
            },
          ]);
          scrollToBottom();
          return;
        }
      }

      const quickSupportFallbackAnswer = buildQuickSupportFallbackAnswer(text);

      const exchangeId = `${Date.now()}`;
      setExchanges((prev) => [
        ...prev,
        {
          id: exchangeId,
          question: text,
          answer: "",
          sources: [],
          media: [],
        },
      ]);
      setLoading(true);
      scrollToBottom();

      const previousHistory: ChatMessage[] = exchanges.flatMap((exchange) => {
        const historyMessages: ChatMessage[] = [{ role: "user", content: exchange.question }];
        if (exchange.answer?.trim()) {
          historyMessages.push({ role: "assistant", content: exchange.answer });
        }
        return historyMessages;
      });

      const messages = [
        {
          role: "system" as const,
          content:
            "You are Maa, a warm maternal health assistant. Keep responses concise, practical, and medically cautious.",
        },
        ...previousHistory,
        ...imageContextMessages,
        { role: "user" as const, content: text },
      ];

      try {
        const result = await sendChat(messages, selectedLanguage);
        const finalText =
          result.text?.trim() ||
          quickSupportFallbackAnswer ||
          "I hit a temporary issue. Please try again in a moment.";

        await animateAnswer(exchangeId, finalText);

        setExchanges((prev) =>
          prev.map((item) =>
            item.id === exchangeId
              ? {
                  ...item,
                  answer: finalText,
                  sources: result.sources ?? [],
                  media: result.media ?? [],
                }
              : item
          )
        );
        setLoading(false);
      } catch {
        setExchanges((prev) =>
          prev.map((item) =>
            item.id === exchangeId
              ? {
                  ...item,
                  answer:
                    quickSupportFallbackAnswer ||
                    "I hit a temporary issue. Please try again in a moment.",
                }
              : item
          )
        );
        setLoading(false);
      }
    },
    [loading, selectedLanguage, getLatestImageContextMessages, exchanges]
  );

  const onSend = async () => {
    await sendQuestion(input);
  };

  const onAttachFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf", "text/plain"],
        copyToCacheDirectory: false,
      });
      if (result.type !== "success") return;

      const uri = result.uri || (Array.isArray((result as any).assets) ? (result as any).assets[0]?.uri : undefined);
      const name = result.name || (Array.isArray((result as any).assets) ? (result as any).assets[0]?.name : "Attachment");
      const mimeType = result.mimeType || (Array.isArray((result as any).assets) ? (result as any).assets[0]?.mimeType : undefined);
      if (!uri) {
        Alert.alert("Upload cancelled", "No file was selected.");
        return;
      }

      console.log("File selected - Raw URI:", uri, "MIME:", mimeType);
      const isImage = mimeType?.startsWith("image") || uri.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/i);
      const displayUri = uri.startsWith("file://") || uri.startsWith("content://") ? uri : `file://${uri}`;
      console.log("File selected - Display URI:", displayUri, "Is Image:", isImage);

      const newExchange = {
        id: `attachment-${Date.now()}`,
        question: "📎 Attachment: " + name,
        answer: `Uploaded ${name}.`,
        media: [
          {
            type: (isImage ? "image" : "web") as const,
            title: name,
            url: isImage ? displayUri : uri,
          },
        ],
      };

      console.log("Creating file exchange:", newExchange);
      setExchanges((prev) => {
        const updated = [...prev, newExchange];
        console.log("Exchanges updated. Total count:", updated.length);
        return updated;
      });
      setTimeout(() => scrollToBottom(), 100);
      Alert.alert("Upload successful", `Attached ${name}.`);
    } catch (error) {
      console.error("attachment upload error", error);
      Alert.alert("Upload error", "Could not attach file right now.");
    }
  };

  const onAttachPhoto = async () => {
    if (!isImagePickerAvailable || !ImagePicker) {
      Alert.alert("Upload unavailable", "Image uploads are not supported on this device.");
      return;
    }

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      const granted = permission?.granted || permission?.status === "granted";
      if (!granted) {
        Alert.alert("Permission required", "Allow gallery access to select an image.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });

      const cancelled = (result as any).cancelled || (result as any).canceled;
      if (cancelled) return;

      const uri = (result as any).uri || (Array.isArray((result as any).assets) ? (result as any).assets[0]?.uri : undefined);
      const name = `photo-${Date.now()}.jpg`;
      if (!uri) {
        Alert.alert("Upload cancelled", "No image was selected.");
        return;
      }

      const displayUri = uri.startsWith("file://") || uri.startsWith("content://") ? uri : `file://${uri}`;
      const newExchange = {
        id: `photo-${Date.now()}`,
        question: "📷 Photo uploaded",
        answer: `Image uploaded successfully: ${name}`,
        media: [
          {
            type: "image" as const,
            title: name,
            url: displayUri,
          },
        ],
      };

      setExchanges((prev) => [...prev, newExchange]);
      setTimeout(() => scrollToBottom(), 100);
      Alert.alert("Upload successful", `Image uploaded successfully.`);
    } catch (error) {
      console.error("photo upload error", error);
      Alert.alert("Upload error", "Could not upload image right now.");
    }
  };

  const onTakePhotoFromCamera = async () => {
    if (!isImagePickerAvailable || !ImagePicker) {
      Alert.alert(
        "Camera unavailable",
        "Camera capture is not available on this device. You can choose an image from the gallery instead.",
        [{ text: "Open gallery", onPress: () => onAttachPhoto() }, { text: "Cancel", style: "cancel" }]
      );
      return;
    }

    try {
      let permission = null;
      if (typeof ImagePicker.getCameraPermissionsAsync === "function") {
        permission = await ImagePicker.getCameraPermissionsAsync();
      }

      if (!permission || permission?.status !== "granted") {
        if (typeof ImagePicker.requestCameraPermissionsAsync === "function") {
          permission = await ImagePicker.requestCameraPermissionsAsync();
        }
      }

      const granted = permission?.granted || permission?.status === "granted";
      if (!granted) {
        Alert.alert("Camera permission required", "Allow camera access to take a photo.");
        return;
      }

      const isCameraSupported =
        typeof ImagePicker.isAvailableAsync === "function"
          ? await ImagePicker.isAvailableAsync().catch(() => false)
          : true;

      if (!isCameraSupported) {
        Alert.alert(
          "Camera unavailable",
          "Camera capture is not supported on this device. You can choose an image from the gallery instead.",
          [{ text: "Open gallery", onPress: () => onAttachPhoto() }, { text: "Cancel", style: "cancel" }]
        );
        return;
      }

      const photoResult = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });

      const cancelled = (photoResult as any).cancelled || (photoResult as any).canceled;
      if (cancelled) return;

      const uri = (photoResult as any).uri || (Array.isArray((photoResult as any).assets) ? (photoResult as any).assets[0]?.uri : undefined);
      const name = `photo-${Date.now()}.jpg`;
      if (!uri) {
        Alert.alert("Upload error", "Could not capture photo.");
        return;
      }

      const displayUri = uri.startsWith("file://") || uri.startsWith("content://") ? uri : `file://${uri}`;
      const newExchange = {
        id: `camera-${Date.now()}`,
        question: "📸 Camera: " + name,
        answer: `Photo captured successfully.`,
        media: [
          {
            type: "image" as const,
            title: name,
            url: displayUri,
          },
        ],
      };

      setExchanges((prev) => [...prev, newExchange]);
      setTimeout(() => scrollToBottom(), 100);
      Alert.alert("Upload successful", "Photo captured and attached.");
    } catch (error) {
      console.error("camera capture error", error);
      Alert.alert("Camera error", "Unable to capture photo right now.");
    }
  };

  const onOpenAttachmentOptions = () => {
    Alert.alert("Add attachment", "Choose how you want to attach a photo.", [
      { text: "Choose from gallery", onPress: () => onAttachPhoto() },
      { text: "Take photo", onPress: () => onTakePhotoFromCamera() },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const onOpenCameraOptions = () => {
    onTakePhotoFromCamera();
  };

  const onStartRecording = async () => {
    if (isRecording) return;
    if (!canUseSpeechRecognition) {
      Alert.alert(
        "Voice input unavailable",
        "Speech recognition is not available on this device. You can still type your question."
      );
      return;
    }

    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      const granted = permission?.granted || permission?.status === "granted";
      if (!granted) {
        setIsRecording(false);
        Alert.alert(
          "Microphone permission required",
          "Enable microphone access to use voice input.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings().catch(() => undefined) },
          ]
        );
        return;
      }

      setIsRecording(true);
      await ExpoSpeechRecognitionModule.start({
        lang: locale,
        interimResults: false,
        continuous: false,
        addsPunctuation: true,
      });
    } catch (error) {
      console.log("voice input error", error);
      setIsRecording(false);
      Alert.alert("Voice input error", "Unable to start speech recognition right now.");
    }
  };

  const onStopRecording = async () => {
    if (!canUseSpeechRecognition) {
      setIsRecording(false);
      return;
    }

    try {
      await ExpoSpeechRecognitionModule.stop();
    } catch {
      // ignore stop failures
    } finally {
      setIsRecording(false);
    }
  };

  const onToggleRecording = () => {
    if (isRecording) {
      onStopRecording().catch(() => undefined);
      return;
    }

    onStartRecording().catch(() => undefined);
  };

  const fallbackFruitImage =
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80";

  function FruitImage({ sourceUri, style }: { sourceUri: string; style: any }) {
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
      setHasError(false);
    }, [sourceUri]);

    return (
      <Image
        source={{ uri: hasError || !sourceUri ? fallbackFruitImage : sourceUri }}
        style={style}
        onError={() => setHasError(true)}
      />
    );
  }

  const onSpeakLastAnswer = async () => {
    const lastAnswer = exchanges[exchanges.length - 1]?.answer?.trim();
    if (!lastAnswer) return;

    const locale = localeForLanguage(selectedLanguage);

    if (isSpeaking) {
      await stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    try {
      await speakText(lastAnswer, locale);
    } catch (err) {
      console.debug("TTS speak failed", err);
      Alert.alert("Audio error", "Could not play speech on this device.");
    } finally {
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    const topic = typeof params.topic === "string" ? params.topic.trim() : "";
    const prefilledQuestion = typeof params.q === "string" ? params.q.trim() : "";
    const initialPrompt = prefilledQuestion || (topic ? quickSupportTopicPrompt(topic) : "");
    if (!initialPrompt) return;

    const identifier = prefilledQuestion ? `q:${prefilledQuestion}` : `topic:${topic}`;
    if (identifier === consumedPrefillRef.current) return;

    consumedPrefillRef.current = identifier;
    sendQuestion(initialPrompt).catch(() => undefined);
  }, [params.q, params.topic, sendQuestion]);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 22 : 0}
    >
      <View style={styles.headerWrap}>
        <View style={styles.headerLeft}>
          <View style={styles.logoCircle}>
            <Heart size={16} color={colors.white} fill={colors.white} />
          </View>
          <View>
            <Text style={styles.logoText}>Maternal</Text>
            <View style={styles.aiRow}>
              <View style={styles.aiDot} />
              <Text style={styles.aiText}>AI ASSISTANT</Text>
            </View>
          </View>
        </View>

        <View style={styles.headerRight}>
          <LanguageSelector />
          <EmergencySupportButton onPress={() => router.push("/emergency")} />
          <TouchableOpacity style={styles.iconPillBtn} onPress={() => onSpeakLastAnswer().catch(() => undefined)}>
            {isSpeaking ? <VolumeX size={16} color={colors.brand} /> : <Volume2 size={16} color={colors.brand} />}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.conversationArea}
        contentContainerStyle={styles.conversationContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.assistantIntroCard}>
          <Text style={styles.assistantIntroText}>{introText}</Text>
          <Text style={styles.languageHint}>Language: {selectedLanguage}</Text>
        </View>

        {vegetableFoods.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Pregnancy-safe vegetables</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {vegetableFoods.map((food) => {
                const active = selectedFoodId === food.id;
                return (
                  <TouchableOpacity
                    key={food.id}
                    style={[styles.categoryCard, active && styles.categoryCardActive]}
                    onPress={() => onSelectFood(food)}
                  >
                    <Image source={{ uri: food.image }} style={styles.categoryCardImage} />
                    <Text numberOfLines={1} style={styles.categoryCardName}>{food.name}</Text>
                    <Text numberOfLines={2} style={styles.categoryCardMeta}>{food.nutrients?.join(", ") ?? "Balanced nutrients"}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {exchanges.map((exchange) => (
          <View key={exchange.id} style={styles.exchangeBlock}>
            <View style={styles.userQuestionWrap}>
              <View style={styles.userQuestionBubble}>
                <Text style={styles.userQuestionText}>{exchange.question}</Text>
              </View>
            </View>
            <View style={styles.assistantFollowUpCard}>
              <Text style={styles.assistantIntroText}>{exchange.answer || "..."}</Text>

              {exchange.media && exchange.media.length > 0 ? (
                <View style={styles.mediaWrap}>
                  {exchange.media.map((item) => (
                    <View key={`${exchange.id}-${item.url}`} style={styles.mediaCard}>
                      {item.type === "image" ? (
                        <Image
                          source={{ uri: item.url }}
                          style={styles.mediaImage}
                          resizeMode="cover"
                          onError={(e) => {
                            console.warn("Image load error for:", item.url, e.nativeEvent.error);
                          }}
                          onLoad={() => console.log("Image loaded:", item.title)}
                        />
                      ) : (
                        <TouchableOpacity
                          style={styles.mediaPlaceholder}
                          onPress={() => Linking.openURL(item.url).catch(() => undefined)}
                        >
                          <Text style={styles.mediaType}>{item.type.toUpperCase()}</Text>
                        </TouchableOpacity>
                      )}
                      <Text numberOfLines={1} style={styles.mediaTitle}>{item.title}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {exchange.sources && exchange.sources.length > 0 ? (
                <View style={styles.sourcesWrap}>
                  <Text style={styles.sourcesTitle}>Sources</Text>
                  {exchange.sources.map((source) => (
                    <TouchableOpacity
                      key={`${exchange.id}-${source.url}`}
                      style={styles.sourceItem}
                      onPress={() => Linking.openURL(source.url).catch(() => undefined)}
                    >
                      <Text numberOfLines={1} style={styles.sourceText}>{source.url}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        ))}

        {loading && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.brand} />
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomPanel}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.foodChipsRow}>
          {fruitFoods.map((food) => {
            const active = selectedFoodId === food.id;
            return (
              <TouchableOpacity key={food.id} style={[styles.foodChip, active && styles.foodChipActive]} onPress={() => onSelectFood(food)}>
                <FruitImage sourceUri={food.image} style={styles.foodChipImage} />
                <View>
                  <Text style={styles.foodChipName}>{food.name}</Text>
                  <Text style={styles.foodChipVitamin}>{food.nutrients?.[0] ?? food.vitamin}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickActionsRow}>
          {quickActions.map((item, index) => {
            const isPrimary = index === 0;
            return (
              <TouchableOpacity
                key={item}
                style={[styles.quickActionChip, isPrimary && styles.quickActionChipPrimary]}
                onPress={() => onQuickAction(item)}
              >
                <Text style={[styles.quickActionText, isPrimary && styles.quickActionTextPrimary]}>
                  {isPrimary ? "+   Quick Actions" : item}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.inputRow}>
          <TouchableOpacity style={styles.attachBtn} onPress={onOpenAttachmentOptions}>
            <Plus size={18} color="#6B7A9C" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.attachBtn} onPress={onOpenCameraOptions}>
            <Camera size={18} color="#6B7A9C" />
          </TouchableOpacity>

          <View style={styles.whatsappComposer}>
            <TextInput
              value={input}
              onChangeText={setInput}
              onSubmitEditing={onSend}
              multiline
              placeholder="Ask about pregnancy nutrition, symptoms, or care..."
              placeholderTextColor="#C5CCDC"
              accessibilityLabel="Chat input"
              accessibilityHint="Type your question for the maternal AI assistant."
              style={styles.whatsappInput}
              returnKeyType="send"
            />

            <TouchableOpacity
              style={[
                styles.voiceSendBtn,
                hasTypedInput && styles.voiceSendBtnSend,
                isRecording && styles.voiceSendBtnRecording,
                !hasTypedInput && !canUseSpeechRecognition && styles.sendBtnDisabled,
                loading && hasTypedInput && styles.sendBtnDisabled,
              ]}
              onPress={hasTypedInput ? onSend : onToggleRecording}
              disabled={(loading && hasTypedInput) || (!hasTypedInput && !canUseSpeechRecognition)}
              accessibilityLabel={hasTypedInput ? "Send message" : isRecording ? "Stop voice input" : "Start voice input"}
              accessibilityHint={hasTypedInput ? "Send the chat question" : "Use your microphone to add speech text to the chat input"}
            >
              {isRecording ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : hasTypedInput ? (
                <SendHorizontal size={16} color={colors.white} />
              ) : (
                <Mic size={16} color={isRecording ? colors.white : "#6C7CA0"} />
              )}
            </TouchableOpacity>
            <View style={styles.voiceStatusWrap}>
              {isRecording ? (
                <Text style={styles.voiceStatusText}>Listening...</Text>
              ) : !hasTypedInput && !canUseSpeechRecognition ? (
                <Text style={styles.voiceStatusText}>Voice input unavailable on this device.</Text>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F6F8",
  },
  headerWrap: {
    marginTop: 12,
    position: "relative",
    zIndex: 120,
    elevation: 30,
    overflow: "visible",
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: "#ECEEF4",
    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  logoText: {
    fontFamily: fonts.serif,
    fontSize: 33 / 2,
    color: "#252A39",
  },
  aiRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 1,
  },
  aiDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#25C45E",
  },
  aiText: {
    color: "#8B93AE",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    position: "relative",
    zIndex: 140,
  },
  iconPillBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#FFF1F5",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FDE2EA",
  },
  emergencyPillBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#D6285A",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#D6285A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  conversationArea: {
    flex: 1,
  },
  conversationContent: {
    paddingHorizontal: 14,
    paddingTop: 20,
    paddingBottom: 20,
    gap: 14,
  },
  assistantIntroCard: {
    width: "86%",
    alignSelf: "flex-start",
    backgroundColor: colors.white,
    borderRadius: 28,
    borderTopLeftRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 16,
    shadowColor: "#1B2A52",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  assistantIntroText: {
    color: "#243456",
    fontSize: 30 / 2,
    lineHeight: 24,
    fontWeight: "500",
  },
  languageHint: {
    marginTop: 8,
    color: "#7D8FB1",
    fontSize: 11,
    fontWeight: "700",
  },
  userQuestionWrap: {
    width: "100%",
    alignItems: "flex-end",
    marginTop: 4,
  },
  userQuestionBubble: {
    maxWidth: "74%",
    backgroundColor: colors.brand,
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  userQuestionText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
  },
  foodAnswerCard: {
    alignSelf: "center",
    width: "90%",
    backgroundColor: colors.white,
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: "#EEF0F5",
  },
  foodAnswerIntro: {
    color: "#243456",
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 14,
  },
  foodNameInline: {
    color: colors.brand,
    fontWeight: "900",
  },
  foodImage: {
    width: 96,
    height: 96,
    borderRadius: 16,
    marginBottom: 14,
  },
  foodDetailSection: {
    marginBottom: 12,
  },
  foodDetailTitle: {
    color: "#243456",
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 6,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  foodDetailText: {
    color: "#52607F",
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
  },
  sectionBlock: {
    marginTop: 12,
  },
  sectionTitle: {
    color: "#2B3A57",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  categoryRow: {
    gap: 10,
    paddingLeft: 2,
  },
  categoryCard: {
    width: 140,
    minHeight: 180,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E7ECF4",
    padding: 12,
    marginRight: 10,
    shadowColor: "#18203B",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  categoryCardActive: {
    borderColor: colors.brand,
    borderWidth: 2,
  },
  categoryCardImage: {
    width: "100%",
    height: 90,
    borderRadius: 16,
    marginBottom: 8,
  },
  categoryCardName: {
    color: "#243456",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  categoryCardMeta: {
    color: "#7F8BA9",
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
  },
  advantagesCard: {
    borderRadius: 15,
    backgroundColor: "#ECF7F1",
    borderWidth: 1,
    borderColor: "#D0EEDD",
    padding: 12,
    marginBottom: 10,
  },
  disadvantagesCard: {
    borderRadius: 15,
    backgroundColor: "#FFF8E9",
    borderWidth: 1,
    borderColor: "#F3E2B8",
    padding: 12,
  },
  advantagesTitle: {
    color: "#00A04B",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  disadvantagesTitle: {
    color: "#E09B13",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  listRow: {
    color: "#124E2F",
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
  },
  listRowWarning: {
    color: "#9E5300",
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
  },
  exchangeBlock: {
    gap: 8,
  },
  assistantFollowUpCard: {
    width: "92%",
    alignSelf: "flex-start",
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EEF0F5",
    gap: 8,
  },
  mediaWrap: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  mediaCard: {
    width: 132,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E7ECF8",
    backgroundColor: "#F8FAFF",
    overflow: "hidden",
  },
  mediaImage: {
    width: "100%",
    height: 72,
  },
  mediaPlaceholder: {
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF3FF",
  },
  mediaType: {
    color: "#5E739B",
    fontSize: 10,
    fontWeight: "900",
  },
  mediaTitle: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    color: "#425783",
    fontSize: 11,
    fontWeight: "700",
  },
  sourcesWrap: {
    gap: 6,
  },
  sourcesTitle: {
    color: "#7487AD",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  sourceItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8ECF7",
    backgroundColor: "#FAFCFF",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  sourceText: {
    color: "#60759E",
    fontSize: 11,
    fontWeight: "600",
  },
  loadingWrap: {
    paddingVertical: 10,
    alignItems: "center",
  },
  bottomPanel: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: "#ECEEF4",
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  foodChipsRow: {
    paddingHorizontal: 12,
    gap: 10,
  },
  foodChip: {
    minWidth: 112,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8EBF2",
    backgroundColor: colors.white,
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  foodChipActive: {
    borderWidth: 2,
    borderColor: "#1F2431",
  },
  foodChipImage: {
    width: 30,
    height: 30,
    borderRadius: 8,
  },
  foodChipName: {
    color: "#273455",
    fontSize: 12,
    fontWeight: "800",
  },
  foodChipVitamin: {
    color: "#9AA2BC",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 1,
  },
  quickActionsRow: {
    paddingHorizontal: 12,
    gap: 8,
  },
  quickActionChip: {
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E7EAF1",
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionChipPrimary: {
    borderColor: "#FFD4DF",
    backgroundColor: "#FFF8FA",
  },
  quickActionText: {
    color: "#607090",
    fontSize: 12,
    fontWeight: "700",
  },
  quickActionTextPrimary: {
    color: colors.brand,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 2,
    paddingBottom: 2,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E7EAF1",
    backgroundColor: "#F7FAFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1B2A52",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  whatsappComposer: {
    flex: 1,
    minHeight: 48,
    maxHeight: 108,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E7EAF1",
    backgroundColor: "#F8FAFF",
    flexDirection: "row",
    alignItems: "flex-end",
    paddingLeft: 14,
    paddingRight: 5,
    paddingTop: 6,
    paddingBottom: 5,
    gap: 6,
  },
  whatsappInput: {
    flex: 1,
    color: "#2A3757",
    fontSize: 14,
    fontWeight: "600",
    maxHeight: 90,
    paddingTop: 3,
    paddingBottom: 3,
  },
  voiceSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E9EEF8",
    borderWidth: 1,
    borderColor: "#DDE5F4",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceSendBtnSend: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  voiceSendBtnRecording: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  voiceStatusWrap: {
    marginLeft: 8,
    justifyContent: "center",
  },
  voiceStatusText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
