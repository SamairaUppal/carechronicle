/** Strings for new pages (landing, dashboard, settings). */
export const AUTH = {
  welcomeTitle: "Understand your health,\nin plain language.",
  welcomeSubtitle:
    "AI-powered medical literacy for everyone. Upload reports, chat with your AI health assistant, and track your medical history — all in one secure place.",
  getStarted: "Get Started Free",
  signIn: "Sign In",
  features: {
    chat: { title: "AI Health Chat", desc: "Ask questions about your health, medications, and medical terms in plain language." },
    reports: { title: "Report Analysis", desc: "Upload any medical report and get a clear, structured explanation of your results." },
    timeline: { title: "Health Timeline", desc: "Keep a permanent, chronological record of your medical history." },
    medicines: { title: "Medicine Lookup", desc: "Search any medication for dosage, side effects, and interactions." },
    dictionary: { title: "Medical Dictionary", desc: "Look up complex medical terms explained in simple language." },
    multilingual: { title: "Multilingual", desc: "Available in English, Hindi, Spanish, and Mandarin." },
  },
};

export const DASHBOARD = {
  greetingGeneric: "Welcome back!",
  morning: "morning",
  afternoon: "afternoon",
  evening: "evening",
  quickActions: "Quick Actions",
  newChat: "New Chat",
  uploadReport: "Upload Report",
  addTimeline: "Add Timeline Entry",
  lookUpMedicine: "Look Up Medicine",
  medicalDictionary: "Medical Dictionary",
  recentChats: "Recent Conversations",
  recentReports: "Recent Reports",
  recentTimeline: "Health Timeline",
  savedMeds: "Saved Medications",
  viewAll: "View All",
  noChats: "No conversations yet. Start chatting!",
  noReports: "No reports uploaded yet.",
  noTimeline: "No timeline entries yet.",
  noMeds: "No saved medications yet.",
};

export const SETTINGS_STRINGS = {
  title: "Settings",
  account: "Account",
  name: "Name",
  email: "Email address",
  preferences: "Preferences",
  language: "Language",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  save: "Save",
  saved: "Saved!",
  dangerZone: "Danger Zone",
  deleteAccount: "Delete Account",
  deleteComingSoon: "Account deletion is coming soon. Contact support to delete your account.",
};

export type FeatureKey = keyof typeof AUTH.features;
