import { useEffect, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Heart, Play, RotateCcw, Volume2, Activity, VolumeX } from "lucide-react-native";
import { LanguageSelector } from "@/components/LanguageSelector";
import { EmergencySupportButton } from "@/components/EmergencySupportButton";
import { speakText, stopSpeaking, localeForLanguage } from "../../src/utils/tts";

import { addSession } from "@/db/helpers";
import { useApp } from "@/context/AppContext";
import { formatToday } from "@/services/date";
import { colors, fonts } from "@/constants/theme";

type PoseItem = {
  id: string;
  title: string;
  seconds: number;
  image: string;
  benefit: string;
  instructions: string;
  trimesters: string[]; // e.g. ["First", "Second"]
};

const poses: PoseItem[] = [
  {
    id: "cat-cow",
    title: "Cat-Cow (Marjaryasana-Bitilasana)",
    seconds: 180,
    image: "https://images.unsplash.com/photo-1544033527-3733a7b2b8b3?auto=format&fit=crop&w=1200&q=80",
    benefit: "Gently mobilizes the spine and relieves lower back tension.",
    instructions:
      "Start on hands and knees. Inhale, drop belly and lift chest (Cow). Exhale, round spine and tuck chin (Cat). Move slowly with breath, avoiding deep compression of belly.",
    trimesters: ["First", "Second", "Third"],
  },
  {
    id: "side-lying-hip-stretch",
    title: "Side-Lying Hip Stretch",
    seconds: 150,
    image: "https://images.unsplash.com/photo-1526772662000-3f88f10405ff?auto=format&fit=crop&w=1200&q=80",
    benefit: "Opens hips and relieves pelvic tightness while remaining supported.",
    instructions:
      "Lie on your side with pillows for support. Bend top knee and bring it slightly forward. Breathe into the hips and relax for several breaths.",
    trimesters: ["Second", "Third"],
  },
  {
    id: "pelvic-tilt",
    title: "Pelvic Tilt",
    seconds: 180,
    image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80",
    benefit: "Strengthens core and pelvic muscles while easing lower back tension.",
    instructions:
      "Lie on your back with knees bent (use cushions as needed). Tilt pelvis by drawing belly button toward spine, flattening lower back to the mat, then release.",
    trimesters: ["First", "Second"],
  },
  {
    id: "seated-side-stretch",
    title: "Seated Side Stretch",
    seconds: 150,
    image: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80",
    benefit: "Relieves rib cage tightness and improves breathing capacity.",
    instructions:
      "Sit comfortably with legs crossed or supported. Inhale, reach one arm up; exhale and lean to the opposite side, keeping hips level.",
    trimesters: ["First", "Second", "Third"],
  },
  {
    id: "supported-child",
    title: "Supported Child's Pose",
    seconds: 210,
    image: "https://images.unsplash.com/photo-1551334787-21e6bd3ab135?auto=format&fit=crop&w=1200&q=80",
    benefit: "Gentle hip opening and full-body relaxation with abdominal safety.",
    instructions:
      "Kneel and widen knees, keep big toes touching. Sit back toward heels and place a bolster or pillow between thighs and torso for support. Breathe deeply.",
    trimesters: ["First", "Second", "Third"],
  },
  {
    id: "breathing-focus",
    title: "Breathing Focus",
    seconds: 240,
    image: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80",
    benefit: "Calms the nervous system and supports mindful breathing during pregnancy.",
    instructions:
      "Sit or lie comfortably. Inhale for a count of four, pause, and exhale for a count of six. Keep movements gentle and supported.",
    trimesters: ["First", "Second", "Third"],
  },
];

export default function YogaScreen() {
  const router = useRouter();
  const { db, selectedLanguage } = useApp();
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speakPoseVoice = async (target?: PoseItem, { replay = false } = {}) => {
    const current = target || pose;
    const locale = localeForLanguage(selectedLanguage);

    const header = `Pregnancy yoga. Current pose: ${current.title}. Duration ${current.seconds} seconds.`;
    const suitability = current.trimesters && current.trimesters.length ? `Suitable for: ${current.trimesters.join(", ")}.` : "";
    const body = `${current.benefit} Instructions: ${current.instructions} ${suitability}`;

    const full = `${header} ${body}`;

    if (isSpeaking) {
      try {
        await stopSpeaking();
      } catch {}
      setIsSpeaking(false);
      if (!replay) return;
    }

    setIsSpeaking(true);
    try {
      await speakText(full, locale).catch(() => {
        throw new Error("TTS failed");
      });
    } catch (err) {
      console.debug("TTS failed on Yoga", err);
      Alert.alert("Voice error", "Unable to play voice guidance right now.");
    } finally {
      setIsSpeaking(false);
    }
  };

  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(poses[0].seconds);
  const [running, setRunning] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);

  const pose = poses[index];

  useEffect(() => {
    setRemaining(pose.seconds);
    setRunning(false);
  }, [pose.id, pose.seconds]);

  useEffect(() => {
    if (!running || remaining <= 0) return;
    const timer = setInterval(() => {
      setRemaining((value) => value - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [running, remaining]);

  useEffect(() => {
    if (remaining !== 0) return;
    setRunning(false);

    addSession(db, {
      date: formatToday(),
      posesCompleted: [pose.title],
      durationSeconds: pose.seconds,
    }).catch(() => undefined);
  }, [db, pose.seconds, pose.title, remaining]);

  const timerText = useMemo(() => {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }, [remaining]);

  const onPrimaryAction = () => {
    if (remaining <= 0) {
      setRemaining(pose.seconds);
      setRunning(true);
      if (voiceOn) speakPoseVoice(pose).catch(() => undefined);
      return;
    }

    const nextRunning = !running;
    setRunning(nextRunning);
    if (nextRunning && voiceOn) {
      speakPoseVoice(pose).catch(() => undefined);
    }
  };

  const onReset = () => {
    setRunning(false);
    setRemaining(pose.seconds);
  };

  const onNextPose = (autoSpeak = true) => {
    const next = index + 1;
    if (next >= poses.length) return;
    setIndex(next);
    setRunning(false);
    setRemaining(poses[next].seconds);
    stopSpeaking().catch(() => undefined);
    if (voiceOn && autoSpeak) speakPoseVoice(poses[next]).catch(() => undefined);
  };

  const onPrevPose = (autoSpeak = true) => {
    const prev = index - 1;
    if (prev < 0) return;
    setIndex(prev);
    setRunning(false);
    setRemaining(poses[prev].seconds);
    stopSpeaking().catch(() => undefined);
    if (voiceOn && autoSpeak) speakPoseVoice(poses[prev]).catch(() => undefined);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
          <TouchableOpacity style={styles.iconPillBtn} onPress={() => speakPoseVoice().catch(() => undefined)}>
            {isSpeaking ? <VolumeX size={16} color={colors.brand} /> : <Volume2 size={16} color={colors.brand} />}
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.pageTitle}>Pregnancy Yoga</Text>

      <View style={styles.cardWrap}>
        <View style={styles.poseHead}>
          <Text style={styles.poseTitle}>🧘  {pose.title}{"\n"}(Step {index + 1})</Text>

          <View style={styles.timerPill}>
            <Activity size={16} color={colors.brand} />
            <Text style={styles.timerPillText}>{timerText}</Text>
          </View>
        </View>

        <View style={styles.videoWrap}>
          <Image source={{ uri: pose.image }} style={styles.videoImage} />
          {!running && (
            <TouchableOpacity style={styles.playOverlayBtn} onPress={onPrimaryAction}>
              <Play size={30} color={colors.brand} fill={colors.brand} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.benefitCard}>
          <Text style={styles.benefitText}>{pose.benefit}</Text>
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ textAlign: "center", color: "#4B5B7A", fontWeight: "700", marginBottom: 6 }}>
            Suitable for: {pose.trimesters.join(", ")}
          </Text>
          <View style={{ borderRadius: 12, backgroundColor: "#FAFBFF", padding: 12, borderWidth: 1, borderColor: "#EEF3FF" }}>
            <Text style={{ color: "#2A416A", fontWeight: "800", marginBottom: 6 }}>How to do this pose</Text>
            <Text style={{ color: "#6E7F9A", lineHeight: 20 }}>{pose.instructions}</Text>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <TouchableOpacity style={styles.startBtn} onPress={onPrimaryAction}>
            {running ? <VolumeX size={22} color={colors.white} /> : <Play size={22} color={colors.white} fill={colors.white} />}
            <Text style={styles.startBtnText}>{running ? "Pause" : "Start"}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={onReset}>
            <RotateCcw size={18} color="#8CA0C2" />
            <Text style={styles.secondaryBtnTitle}>RESET</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => setVoiceOn((v) => !v)}>
            <Volume2 size={18} color={voiceOn ? colors.brand : "#8CA0C2"} />
            <Text style={[styles.secondaryBtnTitle, voiceOn && styles.voiceOnText]}>VOICE</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={() => speakPoseVoice(undefined, { replay: true }).catch(() => undefined)}>
            <Play size={18} color={colors.brand} />
            <Text style={styles.secondaryBtnTitle}>REPLAY</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={() => onPrevPose()}>
            <Text style={styles.secondaryBtnTitle}>PREV</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.nextPoseBtn} onPress={() => onNextPose()}>
          <Text style={styles.nextPoseText}>Next Pose</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F6F8",
  },
  content: {
    paddingTop: 18,
    paddingHorizontal: 16,
    gap: 14,
  },
  headerWrap: {
    marginTop: 20,
    position: "relative",
    zIndex: 120,
    elevation: 30,
    overflow: "visible",
    backgroundColor: colors.white,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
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
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  logoText: {
    fontFamily: fonts.serif,
    fontSize: 16,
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
  pillBtn: {
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F5F6FA",
    borderWidth: 1,
    borderColor: "#ECECF1",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pillBtnText: {
    color: "#596079",
    fontSize: 11,
    fontWeight: "700",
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
  pageTitle: {
    marginTop: 8,
    textAlign: "center",
    fontFamily: fonts.serif,
    color: "#1D2E52",
    fontSize: 22,
    fontStyle: "italic",
  },
  cardWrap: {
    backgroundColor: colors.white,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#ECEFF6",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    shadowColor: "#1B2A52",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  poseHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  poseTitle: {
    color: "#13284E",
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 27,
    flex: 1,
    paddingRight: 8,
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF1F5",
    borderWidth: 1,
    borderColor: "#FFE1EA",
    borderRadius: 18,
    height: 36,
    paddingHorizontal: 11,
  },
  timerPillText: {
    color: colors.brand,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  videoWrap: {
    height: 170,
    borderRadius: 22,
    overflow: "hidden",
    position: "relative",
    marginBottom: 12,
  },
  videoImage: {
    width: "100%",
    height: "100%",
  },
  playOverlayBtn: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -28 }, { translateY: -28 }],
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  benefitCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F4E9EE",
    backgroundColor: "#FFFCFD",
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  benefitText: {
    color: colors.brand,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
  },
  controlsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  startBtn: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 7,
  },
  startBtnText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "900",
  },
  secondaryBtn: {
    width: 64,
    height: 54,
    borderRadius: 16,
    backgroundColor: "#F5F8FF",
    borderWidth: 1,
    borderColor: "#E7EDF8",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  secondaryBtnTitle: {
    color: "#90A2C1",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  voiceOnText: {
    color: colors.brand,
  },
  nextPoseBtn: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EDF7",
    backgroundColor: "#F9FBFF",
    alignItems: "center",
    justifyContent: "center",
  },
  nextPoseText: {
    color: "#2A416A",
    fontSize: 15,
    fontWeight: "800",
  },
});
