export type HumanLinkLanguage = "en" | "hi" | "te";

const LABELS: Record<HumanLinkLanguage, Record<string, string>> = {
  en: {},
  hi: {
    "Home": "होम",
    "Discover": "खोजें",
    "Help": "मदद",
    "Messages": "संदेश",
    "Feed": "फ़ीड",
    "Communities": "समुदाय",
    "HUMI AI": "HUMI AI",
    "Impact": "प्रभाव",
    "My profile": "मेरी प्रोफ़ाइल",
    "Your HumanLink": "आपका HumanLink",
    "Community & tools": "समुदाय और टूल",
    "Administration": "प्रशासन",
    "Ask for help": "मदद माँगें",
    "Ask": "पूछें",
    "Appearance": "दिखावट",
    "Sign out": "साइन आउट",
    "Admin access": "एडमिन एक्सेस",
    "Platform metrics": "प्लेटफ़ॉर्म आँकड़े",
    "Global operations": "वैश्विक संचालन",
    "Earn with HumanLink": "HumanLink के साथ कमाएँ",
    "Admin console": "एडमिन कंसोल",
    "More from HumanLink": "HumanLink पर और",
    "More": "और",
  },
  te: {
    "Home": "హోమ్",
    "Discover": "అన్వేషించండి",
    "Help": "సహాయం",
    "Messages": "సందేశాలు",
    "Feed": "ఫీడ్",
    "Communities": "కమ్యూనిటీలు",
    "HUMI AI": "HUMI AI",
    "Impact": "ప్రభావం",
    "My profile": "నా ప్రొఫైల్",
    "Your HumanLink": "మీ HumanLink",
    "Community & tools": "కమ్యూనిటీ మరియు సాధనాలు",
    "Administration": "నిర్వహణ",
    "Ask for help": "సహాయం అడగండి",
    "Ask": "అడగండి",
    "Appearance": "రూపం",
    "Sign out": "సైన్ అవుట్",
    "Admin access": "అడ్మిన్ యాక్సెస్",
    "Platform metrics": "ప్లాట్‌ఫారమ్ గణాంకాలు",
    "Global operations": "గ్లోబల్ కార్యకలాపాలు",
    "Earn with HumanLink": "HumanLink తో సంపాదించండి",
    "Admin console": "అడ్మిన్ కన్సోల్",
    "More from HumanLink": "HumanLink నుండి మరిన్ని",
    "More": "మరిన్ని",
  },
};

export function normalizeHumanLinkLanguage(value: string | null | undefined): HumanLinkLanguage {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "te" || normalized === "telugu") return "te";
  if (normalized === "hi" || normalized === "hindi") return "hi";
  return "en";
}

export function humanLinkLabel(label: string, language: HumanLinkLanguage): string {
  return LABELS[language][label] ?? label;
}
