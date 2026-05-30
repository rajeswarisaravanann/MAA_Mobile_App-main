import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { ChevronLeft, Globe } from "lucide-react-native";
import { colors, fonts } from "@/constants/theme";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useApp } from "@/context/AppContext";

function SettingCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.settingCard}>{children}</View>;
}

function SettingRow({ label, description, value, onValueChange }: { label: string; description: string; value: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <SettingCard>
      <View style={styles.settingRow}>
        <View style={styles.settingDetails}>
          <Text style={styles.settingLabel}>{label}</Text>
          <Text style={styles.settingDescription}>{description}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: "#E3E6F1", true: colors.brand }}
          thumbColor={value ? colors.white : colors.white}
        />
      </View>
    </SettingCard>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { settings, updateSettings } = useApp();

  return (
    <View style={[styles.screen, settings.darkModeEnabled && styles.screenDark]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityHint="Return to the previous screen"
        >
          <ChevronLeft size={22} color={colors.brand} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Language</Text>
          <Text style={styles.sectionSubtitle}>Pick the app language that works best for you.</Text>
        </View>
        <SettingCard>
          <View style={styles.languageRow}>
            <View style={styles.languageLabel}>
              <Globe size={16} color={colors.brand} />
              <Text style={styles.settingLabel}>Preferred language</Text>
            </View>
            <LanguageSelector />
          </View>
        </SettingCard>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <Text style={styles.sectionSubtitle}>Stay informed with reminders and updates.</Text>
        </View>
        <SettingRow
          label="Enable notifications"
          description="Receive reminder alerts and app updates."
          value={settings.notificationsEnabled}
          onValueChange={(value) => updateSettings({ notificationsEnabled: value })}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Privacy settings</Text>
          <Text style={styles.sectionSubtitle}>Control what data the app stores and shares.</Text>
        </View>
        <SettingRow
          label="Share anonymous analytics"
          description="Help improve the app while keeping your identity private."
          value={settings.analyticsEnabled}
          onValueChange={(value) => updateSettings({ analyticsEnabled: value })}
        />
        <SettingRow
          label="Profile privacy"
          description="Keep profile details private and only stored on this device."
          value={settings.privateProfileEnabled}
          onValueChange={(value) => updateSettings({ privateProfileEnabled: value })}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <Text style={styles.sectionSubtitle}>Choose the interface that feels comfortable.</Text>
        </View>
        <SettingRow
          label="Dark mode"
          description="Switch to a darker color palette for low-light environments."
          value={settings.darkModeEnabled}
          onValueChange={(value) => updateSettings({ darkModeEnabled: value })}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Profile preferences</Text>
          <Text style={styles.sectionSubtitle}>Fine-tune how your profile behaves in the app.</Text>
        </View>
        <SettingRow
          label="Personalized recommendations"
          description="Receive tips and content tailored to your pregnancy journey."
          value={settings.personalizedSuggestionsEnabled}
          onValueChange={(value) => updateSettings({ personalizedSuggestionsEnabled: value })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.ivory,
    paddingTop: 50,
    paddingHorizontal: 16,
  },
  screenDark: {
    backgroundColor: colors.textPrimary,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.textPrimary,
    fontFamily: fonts.sansMedium,
  },
  content: {
    flex: 1,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.brand,
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  settingCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  settingDetails: {
    flex: 1,
    paddingRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 6,
  },
  settingDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  languageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  languageLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
