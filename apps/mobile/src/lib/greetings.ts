/** Inko's hello on the welcome screen, its good morning, afternoon and evening, and its praise after a workout, English first. "set" stays in English, like everywhere in the app. */
export const GREETINGS = [
  { lang: "en", name: "English", english: "English", praise: "Great work!", hello: "Hi there!", morning: "Good morning!", afternoon: "Good afternoon!", evening: "Good evening!", lead: "I'm Inko, your gym buddy. I'll remember every set. You just lift." },
  { lang: "hi", name: "हिन्दी", english: "Hindi", praise: "बढ़िया!", hello: "नमस्ते!", morning: "सुप्रभात!", afternoon: "शुभ दोपहर!", evening: "शुभ संध्या!", lead: "मैं Inko हूँ, तुम्हारा जिम बडी। हर set मुझे याद रहेगा, तुम बस लिफ़्ट करो।" },
  { lang: "te", name: "తెలుగు", english: "Telugu", praise: "శభాష్!", hello: "నమస్తే!", morning: "శుభోదయం!", afternoon: "శుభ మధ్యాహ్నం!", evening: "శుభ సాయంత్రం!", lead: "నేను Inko, నీ జిమ్ బడ్డీని. ప్రతి set నేను గుర్తుంచుకుంటాను, నువ్వు లిఫ్ట్ చెయ్యి చాలు." },
  { lang: "ta", name: "தமிழ்", english: "Tamil", praise: "அருமை!", hello: "வணக்கம்!", morning: "காலை வணக்கம்!", afternoon: "மதிய வணக்கம்!", evening: "மாலை வணக்கம்!", lead: "நான் Inko, உன் ஜிம் நண்பன். ஒவ்வொரு set-ஐயும் நான் நினைவில் வைத்துக்கொள்கிறேன், நீ தூக்கினால் போதும்." },
  { lang: "kn", name: "ಕನ್ನಡ", english: "Kannada", praise: "ಅದ್ಭುತ!", hello: "ನಮಸ್ಕಾರ!", morning: "ಶುಭೋದಯ!", afternoon: "ಶುಭ ಮಧ್ಯಾಹ್ನ!", evening: "ಶುಭ ಸಂಜೆ!", lead: "ನಾನು Inko, ನಿನ್ನ ಜಿಮ್ ಗೆಳೆಯ. ಪ್ರತಿ set ನಾನು ನೆನಪಿಟ್ಟುಕೊಳ್ಳುತ್ತೇನೆ, ನೀನು ಲಿಫ್ಟ್ ಮಾಡಿದರೆ ಸಾಕು." },
  { lang: "ml", name: "മലയാളം", english: "Malayalam", praise: "കൊള്ളാം!", hello: "നമസ്കാരം!", morning: "സുപ്രഭാതം!", afternoon: "ശുഭ ഉച്ച!", evening: "ശുഭ സായാഹ്നം!", lead: "ഞാൻ Inko, നിന്റെ ജിം ബഡ്ഡി. ഓരോ set-ഉം ഞാൻ ഓർത്തുവയ്ക്കാം, നീ ലിഫ്റ്റ് ചെയ്താൽ മതി." },
  { lang: "mr", name: "मराठी", english: "Marathi", praise: "मस्त!", hello: "नमस्कार!", morning: "शुभ सकाळ!", afternoon: "शुभ दुपार!", evening: "शुभ संध्याकाळ!", lead: "मी Inko, तुझा जिम बडी. प्रत्येक set मी लक्षात ठेवेन, तू फक्त लिफ्ट कर." },
  { lang: "bn", name: "বাংলা", english: "Bengali", praise: "দারুণ!", hello: "নমস্কার!", morning: "সুপ্রভাত!", afternoon: "শুভ দুপুর!", evening: "শুভ সন্ধ্যা!", lead: "আমি Inko, তোমার জিমের বন্ধু। প্রতিটি set আমি মনে রাখব, তুমি শুধু লিফট করো।" },
  { lang: "gu", name: "ગુજરાતી", english: "Gujarati", praise: "સરસ!", hello: "નમસ્તે!", morning: "સુપ્રભાત!", afternoon: "શુભ બપોર!", evening: "શુભ સાંજ!", lead: "હું Inko, તારો જિમ બડી. દરેક set હું યાદ રાખીશ, તું બસ લિફ્ટ કર." },
  { lang: "pa", name: "ਪੰਜਾਬੀ", english: "Punjabi", praise: "ਵਧੀਆ!", hello: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ!", morning: "ਸ਼ੁਭ ਸਵੇਰ!", afternoon: "ਸ਼ੁਭ ਦੁਪਹਿਰ!", evening: "ਸ਼ੁਭ ਸ਼ਾਮ!", lead: "ਮੈਂ Inko ਹਾਂ, ਤੇਰਾ ਜਿਮ ਬਡੀ। ਹਰ set ਮੈਨੂੰ ਯਾਦ ਰਹੇਗਾ, ਤੂੰ ਬੱਸ ਲਿਫਟ ਕਰ।" },
  { lang: "or", name: "ଓଡ଼ିଆ", english: "Odia", praise: "ବଢ଼ିଆ!", hello: "ନମସ୍କାର!", morning: "ସୁପ୍ରଭାତ!", afternoon: "ଶୁଭ ଅପରାହ୍ନ!", evening: "ଶୁଭ ସନ୍ଧ୍ୟା!", lead: "ମୁଁ Inko, ତୁମର ଜିମ୍ ସାଙ୍ଗ। ପ୍ରତ୍ୟେକ set ମୁଁ ମନେ ରଖିବି, ତୁମେ ଖାଲି ଲିଫ୍ଟ କର।" },
] as const;

/** The words for the chosen language, or English before one is chosen. */
export const wordsIn = (lang: string | null) => GREETINGS.find((g) => g.lang === lang) ?? GREETINGS[0];
