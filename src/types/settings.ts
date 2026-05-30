export type AppSettings = {
  selectedLanguage: string;
  notificationsEnabled: boolean;
  darkModeEnabled: boolean;
  analyticsEnabled: boolean;
  personalizedSuggestionsEnabled: boolean;
  privateProfileEnabled: boolean;
};

export const defaultAppSettings: AppSettings = {
  selectedLanguage: "English",
  notificationsEnabled: true,
  darkModeEnabled: false,
  analyticsEnabled: true,
  personalizedSuggestionsEnabled: true,
  privateProfileEnabled: false,
};
