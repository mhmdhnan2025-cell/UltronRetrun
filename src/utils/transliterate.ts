// Comprehensive utility to convert Devanagari / Hindi script to clean, natural Roman Urdu

const COMMON_URDU_WORDS: Record<string, string> = {
  // Common pronouns and particles
  "नहीं": "nahi",
  "नही": "nahi",
  "ना": "na",
  "मैं": "main",
  "मै": "main",
  "हम": "hum",
  "तुम": "tum",
  "आप": "aap",
  "वो": "woh",
  "वह": "woh",
  "ये": "yeh",
  "यह": "yeh",
  "वे": "woh",
  "तो": "toh",
  "के": "ke",
  "की": "ki",
  "का": "ka",
  "को": "ko",
  "से": "se",
  "में": "mein",
  "पे": "pe",
  "पर": "par",
  "तक": "tak",
  "ने": "ne",
  "भी": "bhi",
  "ही": "hi",
  "और": "aur",
  "या": "ya",
  "लेकिन": "lekin",
  "मगर": "magar",
  "परंतु": "lekin",

  // Verbs & Tenses
  "बारे": "baare",
  "बोल": "bol",
  "बोलो": "bolo",
  "बोलना": "bolna",
  "रहा": "raha",
  "रही": "rahi",
  "रहे": "rahe",
  "हूं": "hoon",
  "हूँ": "hoon",
  "हो": "ho",
  "है": "hai",
  "हैं": "hain",
  "था": "tha",
  "थी": "thi",
  "थे": "the",
  "होगी": "hogi",
  "होगा": "hoga",
  "होंगे": "honge",
  "करो": "karo",
  "कर": "kar",
  "करना": "karna",
  "करते": "karte",
  "करती": "karti",
  "करता": "karta",
  "किया": "kiya",
  "कीजिए": "kijiye",
  "कीजिये": "kijiye",
  "दीजिए": "dijiye",
  "दीजिये": "dijiye",
  "लीजिए": "lijiye",
  "लीजिये": "lijiye",
  "दिखाओ": "dikhao",
  "देखो": "dekho",
  "देख": "dekh",
  "देखना": "dekhna",
  "खोलो": "kholo",
  "खोल": "khol",
  "खोलना": "kholna",
  "बंद": "band",
  "चलाओ": "chalao",
  "चला": "chala",
  "चलाना": "chalana",
  "सुनो": "suno",
  "सुनाओ": "sunao",
  "बताओ": "batao",
  "बता": "bata",
  "बताना": "batana",
  "रखो": "rakho",
  "रख": "rakh",
  "रखना": "rakhna",
  "बढ़ाओ": "badhao",
  "घटाओ": "ghatao",
  "रुको": "ruko",
  "जाओ": "jao",
  "आओ": "aao",
  "आया": "aaya",
  "आई": "aayi",
  "गया": "gaya",
  "गई": "gayi",

  // Question words
  "क्या": "kya",
  "क्यों": "kyun",
  "क्यो": "kyun",
  "क्यु": "kyun",
  "कैसे": "kaise",
  "कैसा": "kaisa",
  "कैसी": "kaisi",
  "कब": "kab",
  "कहाँ": "kahan",
  "कहा": "kahan",
  "यहाँ": "yahan",
  "यहा": "yahan",
  "वहाँ": "wahan",
  "वहा": "wahan",
  "कौन": "kaun",
  "कितना": "kitna",
  "कितनी": "kitni",
  "कितने": "kitne",
  "किस": "kis",
  "किसका": "kiska",
  "किसकी": "kiski",
  "किसके": "kiske",

  // Adjectives & Expressions
  "अच्छा": "acha",
  "अच्‍छा": "acha",
  "अच्छी": "achi",
  "अच्छे": "ache",
  "ठीक": "theek",
  "बहुत": "bohot",
  "बोहोत": "bohot",
  "ज्यादा": "zyada",
  "ज़्यादा": "zyada",
  "कम": "kam",
  "थोड़ा": "thoda",
  "थोड़ी": "thodi",
  "थोड़े": "thode",
  "बड़ा": "bada",
  "बड़ी": "badi",
  "बड़े": "bade",
  "छोटा": "chota",
  "छोटी": "choti",
  "छोटे": "chote",
  "शुक्रिया": "shukriya",
  "धन्यवाद": "shukriya",
  "नमस्ते": "salaam",
  "नमस्कार": "salaam",
  "सलाम": "salaam",
  "दोस्त": "dost",
  "यार": "yaar",
  "भाई": "bhai",
  "बात": "baat",
  "अरे": "arey",
  "हाँ": "haan",
  "हां": "haan",
  "ज़रूर": "zaroor",
  "जरूर": "zaroor",
  "बिल्कुल": "bilkul",
  "वाकई": "waqai",
  "सच": "sach",
  "झूठ": "jhoot",
  "मदद": "madad",
  "हाल": "haal",
  "चाल": "chaal",

  // Pronoun possessives & inflections
  "मुझे": "mujhe",
  "तुझे": "tujhe",
  "हमें": "humein",
  "उन्हें": "unhein",
  "इन्हें": "inhein",
  "इसे": "isey",
  "उसे": "usey",
  "इसका": "iska",
  "उसका": "uska",
  "इसकी": "iski",
  "उसकी": "uski",
  "इसके": "iske",
  "उसके": "uske",
  "हमारा": "humara",
  "हमारी": "humari",
  "हमारे": "humare",
  "तुम्हारा": "tumhara",
  "तुम्हारी": "tumhari",
  "तुम्हारे": "tumhare",
  "आपका": "aapka",
  "आपकी": "aapki",
  "आपके": "aapke",
  "मेरा": "mera",
  "मेरी": "meri",
  "मेरे": "mere",
  "तेरा": "tera",
  "तेरी": "teri",
  "तेरे": "tere",
  "अपना": "apna",
  "अपनी": "apni",
  "अपने": "apne",
  "कोई": "koi",
  "कुछ": "kuch",
  "सब": "sab",
  "सभी": "sabhi",
  "हर": "har",

  // Specific Names & Words
  "मिर्ज़ा": "Mirza",
  "मिर्जा": "Mirza",
  "ग़ालिब": "Ghalib",
  "गालिब": "Ghalib",
  "क़ायद": "Quaid",
  "कायदे": "Quaid-e",
  "आज़म": "Azam",
  "आजम": "Azam",
  "पाकिस्तान": "Pakistan",
  "उर्दू": "Urdu",
  "हिंदी": "Hindi",
  "इंग्लिश": "English",
  "अंग्रेज़ी": "English",
  "अंग्रेजी": "English",
  "गाना": "gaana",
  "गाने": "gaane",
  "गीत": "geet",
  "वीडियो": "video",
  "आवाज": "aawaz",
  "आवाज़": "aawaz",
  "शायरी": "shayari",
  "शायर": "shayar",
  "शेर": "sher",
  "ज़िंदगी": "zindagi",
  "जिंदगी": "zindagi",
  "नाम": "naam",
  "पूरा": "poora",
  "काम": "kaam",
  "वक्त": "waqt",
  "समय": "waqt",
  "मौसम": "mausam",
  "खबर": "khabar",
  "खबरें": "khabrein",
  "ताज़ा": "taaza",
  "ताजा": "taaza",
  "यूट्यूब": "YouTube",
  "गूगल": "Google",
  "क्रोम": "Chrome",
  "स्क्रीन": "screen",
  "कंप्यूटर": "computer",
  "लैपटॉप": "laptop",
};

// Nukta combined consonants
const NUKTA_CONSONANTS: Record<string, string> = {
  "क़": "q",
  "ख़": "kh",
  "ग़": "gh",
  "ज़": "z",
  "ड़": "r",
  "ढ़": "rh",
  "फ़": "f",
  "य़": "y",
};

// Standard consonants
const CONSONANTS: Record<string, string> = {
  "क": "k",
  "ख": "kh",
  "ग": "g",
  "घ": "gh",
  "ङ": "ng",
  "च": "ch",
  "छ": "chh",
  "ज": "j",
  "झ": "jh",
  "ञ": "ny",
  "ट": "t",
  "ठ": "th",
  "ड": "d",
  "ढ": "dh",
  "ण": "n",
  "त": "t",
  "थ": "th",
  "द": "d",
  "ध": "dh",
  "न": "n",
  "प": "p",
  "फ": "ph",
  "ब": "b",
  "भ": "bh",
  "म": "m",
  "य": "y",
  "र": "r",
  "ल": "l",
  "व": "w",
  "श": "sh",
  "ष": "sh",
  "स": "s",
  "ह": "h",
};

// Independent vowels
const INDEPENDENT_VOWELS: Record<string, string> = {
  "अ": "a",
  "आ": "aa",
  "इ": "i",
  "ई": "ee",
  "उ": "u",
  "ऊ": "oo",
  "ऋ": "ri",
  "ए": "e",
  "ऐ": "ai",
  "ओ": "o",
  "औ": "au",
};

// Dependent vowel signs (matras)
const MATRAS: Record<string, string> = {
  "ा": "aa",
  "ि": "i",
  "ी": "i",
  "ु": "u",
  "ू": "oo",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
};

// Transliterate a single word from Devanagari to Roman Urdu
function transliterateDevanagariWord(word: string): string {
  const cleanWord = word.trim();
  if (COMMON_URDU_WORDS[cleanWord]) {
    return COMMON_URDU_WORDS[cleanWord];
  }

  // Phonetic transliterator
  let result = "";
  const chars = Array.from(cleanWord);
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const nextCh = chars[i + 1];

    // Check for nukta (e.g. क + ़ = क़)
    if (nextCh === "\u093C") {
      const combined = ch + nextCh;
      if (NUKTA_CONSONANTS[combined]) {
        const base = NUKTA_CONSONANTS[combined];
        i += 2;
        const following = chars[i];
        if (following === "\u094D") {
          result += base;
          i++;
        } else if (following && MATRAS[following]) {
          result += base + MATRAS[following];
          i++;
        } else {
          const isEnd = i >= chars.length || chars[i] === "\u0902" || chars[i] === "\u0901";
          result += base + (isEnd ? "" : "a");
        }
        continue;
      }
    }

    // Check independent vowel
    if (INDEPENDENT_VOWELS[ch]) {
      result += INDEPENDENT_VOWELS[ch];
      i++;
      continue;
    }

    // Check consonant
    if (CONSONANTS[ch]) {
      const base = CONSONANTS[ch];
      i++;
      const following = chars[i];

      if (following === "\u093C") {
        const combined = ch + following;
        const nBase = NUKTA_CONSONANTS[combined] || base;
        i++;
        const afterNukta = chars[i];
        if (afterNukta === "\u094D") {
          result += nBase;
          i++;
        } else if (afterNukta && MATRAS[afterNukta]) {
          result += nBase + MATRAS[afterNukta];
          i++;
        } else {
          const isEnd = i >= chars.length || chars[i] === "\u0902" || chars[i] === "\u0901";
          result += nBase + (isEnd ? "" : "a");
        }
        continue;
      }

      if (following === "\u094D") {
        result += base;
        i++;
      } else if (following && MATRAS[following]) {
        result += base + MATRAS[following];
        i++;
      } else {
        const isEnd = i >= chars.length || chars[i] === "\u0902" || chars[i] === "\u0901";
        result += base + (isEnd ? "" : "a");
      }
      continue;
    }

    // Check Anusvara / Candrabindu (ं / ँ) -> 'n' or nasalization
    if (ch === "\u0902" || ch === "\u0901") {
      result += "n";
      i++;
      continue;
    }

    // Check Visarga
    if (ch === "\u0903") {
      result += "h";
      i++;
      continue;
    }

    // Matra without consonant (rare fallback)
    if (MATRAS[ch]) {
      result += MATRAS[ch];
      i++;
      continue;
    }

    // Any other character
    result += ch;
    i++;
  }

  // Clean phonetic artifacts
  result = result
    .replace(/aai/g, "ai")
    .replace(/aau/g, "au")
    .replace(/kkh/g, "kkh")
    .replace(/cchh/g, "chh");

  return result;
}

export function devanagariToRomanUrdu(text: string): string {
  if (!text || !/[\u0900-\u097F]/.test(text)) {
    return text;
  }

  // Replace Devanagari danda punctuation with standard punctuation
  let processed = text.replace(/॥/g, ".").replace(/।/g, ".");

  // Transliterate Devanagari words while preserving English, numbers, spaces, punctuation
  processed = processed.replace(/([\u0900-\u097F]+)/g, (match) => {
    return transliterateDevanagariWord(match);
  });

  // Capitalize sentence beginnings
  processed = processed.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, prefix, letter) => {
    return prefix + letter.toUpperCase();
  });

  return processed;
}
