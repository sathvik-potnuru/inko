/**
 * The words of the reminders, in English and 10 Indian languages. "workout" and
 * "goal" stay in English, like everywhere in the app. All but English, Hindi and
 * Telugu still need checking by people who speak them.
 */
import type { Lang } from "./signInText";

interface ReminderText {
  train: string;
  /** Nothing trained yet in that week. */
  goal: (days: number) => string;
  progress: (done: number, goal: number) => string;
  weeklyGoal: string;
  /** As many workouts as days left, and more than one. */
  left: (count: number) => string;
  /** One workout and one day left. */
  lastDay: string;
  /** More workouts than days left, so the goal can't be reached any more. */
  behind: string;
  /** Titles when the goal is at risk, cheekier each day it's put off. About effort, never about someone's body. */
  playful: readonly [string, string, string];
}

/** The last playful title. It stays there, however long someone puts it off. */
export const CHEEKIEST = 2;

export const REMINDER_TEXT: Record<Lang, ReminderText> = {
  en: {
    train: "Time to train",
    goal: (n) => `Your goal this week: ${n} ${n === 1 ? "day" : "days"}.`,
    progress: (done, goal) => `${done} of ${goal} days done this week.`,
    weeklyGoal: "Your weekly goal",
    left: (n) => `${n} workouts left, and ${n} days to do them.`,
    lastDay: "1 workout left. Today is the last day.",
    behind: "This week's goal has slipped, but today still counts.",
    playful: ["The dumbbells asked about you", "The barbell stopped asking. It's sulking", "Your gym shoes reported you missing"],
  },
  hi: {
    train: "Workout का समय हो गया",
    goal: (n) => `इस हफ़्ते का goal: ${n} दिन।`,
    progress: (done, goal) => `इस हफ़्ते ${goal} में से ${done} दिन हो गए।`,
    weeklyGoal: "हफ़्ते का goal",
    left: (n) => `${n} workout बाकी हैं, और ${n} दिन बचे हैं।`,
    lastDay: "1 workout बाकी है। आज आख़िरी दिन है।",
    behind: "इस हफ़्ते का goal छूट गया, पर आज का workout फिर भी गिना जाएगा।",
    playful: ["Dumbbells ने पूछा: आज मिल रहे हैं?", "Barbell ने पूछना छोड़ दिया, रूठ गया है", "जिम के जूतों ने गुमशुदगी की रिपोर्ट लिखवा दी"],
  },
  te: {
    train: "Workout సమయం అయింది",
    goal: (n) => `ఈ వారం goal: ${n} ${n === 1 ? "రోజు" : "రోజులు"}.`,
    progress: (done, goal) => `ఈ వారం ${goal} రోజుల్లో ${done} పూర్తయ్యాయి.`,
    weeklyGoal: "ఈ వారం goal",
    left: (n) => `${n} workouts మిగిలాయి, ${n} రోజులు ఉన్నాయి.`,
    lastDay: "1 workout మిగిలింది. ఈరోజే చివరి రోజు.",
    behind: "ఈ వారం goal తప్పింది, కానీ ఈరోజు workout కూడా లెక్కే.",
    playful: ["Dumbbells అడుగుతున్నాయి: ఈరోజు వస్తున్నావా?", "Barbell అడగడం మానేసింది, అలిగింది", "నీ జిమ్ బూట్లు మిస్సింగ్ కంప్లైంట్ ఇచ్చాయి"],
  },
  ta: {
    train: "Workout நேரம் வந்துவிட்டது",
    goal: (n) => `இந்த வார goal: ${n} ${n === 1 ? "நாள்" : "நாட்கள்"}.`,
    progress: (done, goal) => `இந்த வாரம் ${goal} நாட்களில் ${done} முடிந்தது.`,
    weeklyGoal: "இந்த வார goal",
    left: (n) => `${n} workouts மீதி உள்ளன, ${n} நாட்கள் உள்ளன.`,
    lastDay: "1 workout மீதி உள்ளது. இன்றுதான் கடைசி நாள்.",
    behind: "இந்த வார goal தவறிவிட்டது, ஆனால் இன்றைய workout-உம் கணக்கில் வரும்.",
    playful: ["Dumbbells கேட்கின்றன: இன்று வருகிறாயா?", "Barbell கேட்பதை நிறுத்திவிட்டது, கோபமாக உள்ளது", "உன்னைக் காணவில்லை என்று ஜிம் ஷூக்கள் புகார் கொடுத்தன"],
  },
  kn: {
    train: "Workout ಸಮಯ ಆಯಿತು",
    goal: (n) => `ಈ ವಾರದ goal: ${n} ದಿನ.`,
    progress: (done, goal) => `ಈ ವಾರ ${goal} ದಿನಗಳಲ್ಲಿ ${done} ಮುಗಿದಿದೆ.`,
    weeklyGoal: "ಈ ವಾರದ goal",
    left: (n) => `${n} workouts ಬಾಕಿ ಇವೆ, ${n} ದಿನಗಳಿವೆ.`,
    lastDay: "1 workout ಬಾಕಿ ಇದೆ. ಇಂದೇ ಕೊನೆಯ ದಿನ.",
    behind: "ಈ ವಾರದ goal ತಪ್ಪಿತು, ಆದರೆ ಇಂದಿನ workout ಕೂಡ ಲೆಕ್ಕಕ್ಕೆ ಬರುತ್ತದೆ.",
    playful: ["Dumbbells ಕೇಳುತ್ತಿವೆ: ಇಂದು ಬರುತ್ತೀಯಾ?", "Barbell ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿದೆ, ಮುನಿಸಿಕೊಂಡಿದೆ", "ನೀನು ಕಾಣೆಯಾಗಿದ್ದೀಯ ಎಂದು ಜಿಮ್ ಶೂಗಳು ದೂರು ಕೊಟ್ಟಿವೆ"],
  },
  ml: {
    train: "Workout സമയമായി",
    goal: (n) => `ഈ ആഴ്ചത്തെ goal: ${n} ദിവസം.`,
    progress: (done, goal) => `ഈ ആഴ്ച ${goal} ദിവസത്തിൽ ${done} കഴിഞ്ഞു.`,
    weeklyGoal: "ഈ ആഴ്ചത്തെ goal",
    left: (n) => `${n} workouts ബാക്കിയുണ്ട്, ${n} ദിവസമുണ്ട്.`,
    lastDay: "1 workout ബാക്കിയുണ്ട്. ഇന്നാണ് അവസാന ദിവസം.",
    behind: "ഈ ആഴ്ചത്തെ goal തെറ്റി, പക്ഷേ ഇന്നത്തെ workout-ഉം കണക്കിലുണ്ട്.",
    playful: ["Dumbbells ചോദിക്കുന്നു: ഇന്ന് വരുന്നുണ്ടോ?", "Barbell ചോദിക്കുന്നത് നിർത്തി, പിണക്കത്തിലാണ്", "നിന്നെ കാണാനില്ലെന്ന് ജിം ഷൂസ് പരാതി കൊടുത്തു"],
  },
  mr: {
    train: "Workout ची वेळ झाली",
    goal: (n) => `या आठवड्याचा goal: ${n} दिवस.`,
    progress: (done, goal) => `या आठवड्यात ${goal} पैकी ${done} दिवस झाले.`,
    weeklyGoal: "आठवड्याचा goal",
    left: (n) => `${n} workouts बाकी आहेत, आणि ${n} दिवस उरले आहेत.`,
    lastDay: "1 workout बाकी आहे. आज शेवटचा दिवस आहे.",
    behind: "या आठवड्याचा goal हुकला, पण आजचा workout तरीही मोजला जाईल.",
    playful: ["Dumbbells विचारत आहेत: आज भेटायचं का?", "Barbell ने विचारणं सोडलं, रुसून बसला आहे", "जिमच्या बुटांनी हरवल्याची तक्रार दिली आहे"],
  },
  bn: {
    train: "Workout-এর সময় হয়েছে",
    goal: (n) => `এই সপ্তাহের goal: ${n} দিন।`,
    progress: (done, goal) => `এই সপ্তাহে ${goal} দিনের মধ্যে ${done} দিন হয়েছে।`,
    weeklyGoal: "সপ্তাহের goal",
    left: (n) => `${n}টি workout বাকি, আর ${n} দিন আছে।`,
    lastDay: "1টি workout বাকি। আজই শেষ দিন।",
    behind: "এই সপ্তাহের goal ফসকে গেছে, কিন্তু আজকের workout-ও গোনা হবে।",
    playful: ["Dumbbells জিজ্ঞেস করছে: আজ আসছ?", "Barbell আর জিজ্ঞেস করছে না, অভিমান করেছে", "তোমার জিমের জুতো নিখোঁজের রিপোর্ট করেছে"],
  },
  gu: {
    train: "Workout નો સમય થયો",
    goal: (n) => `આ અઠવાડિયાનો goal: ${n} દિવસ.`,
    progress: (done, goal) => `આ અઠવાડિયે ${goal} માંથી ${done} દિવસ થયા.`,
    weeklyGoal: "અઠવાડિયાનો goal",
    left: (n) => `${n} workouts બાકી છે, અને ${n} દિવસ છે.`,
    lastDay: "1 workout બાકી છે. આજે છેલ્લો દિવસ છે.",
    behind: "આ અઠવાડિયાનો goal ચૂકી ગયા, પણ આજનો workout તોય ગણાશે.",
    playful: ["Dumbbells પૂછે છે: આજે મળીએ?", "Barbell એ પૂછવાનું બંધ કર્યું, રિસાઈ ગયું છે", "જિમના બૂટે ગુમ થયાની ફરિયાદ નોંધાવી છે"],
  },
  pa: {
    train: "Workout ਦਾ ਸਮਾਂ ਹੋ ਗਿਆ",
    goal: (n) => `ਇਸ ਹਫ਼ਤੇ ਦਾ goal: ${n} ਦਿਨ।`,
    progress: (done, goal) => `ਇਸ ਹਫ਼ਤੇ ${goal} ਵਿੱਚੋਂ ${done} ਦਿਨ ਹੋ ਗਏ।`,
    weeklyGoal: "ਹਫ਼ਤੇ ਦਾ goal",
    left: (n) => `${n} workout ਬਾਕੀ ਹਨ, ਅਤੇ ${n} ਦਿਨ ਬਚੇ ਹਨ।`,
    lastDay: "1 workout ਬਾਕੀ ਹੈ। ਅੱਜ ਆਖਰੀ ਦਿਨ ਹੈ।",
    behind: "ਇਸ ਹਫ਼ਤੇ ਦਾ goal ਖੁੰਝ ਗਿਆ, ਪਰ ਅੱਜ ਦਾ workout ਫਿਰ ਵੀ ਗਿਣਿਆ ਜਾਵੇਗਾ।",
    playful: ["Dumbbells ਪੁੱਛ ਰਹੇ ਹਨ: ਅੱਜ ਮਿਲੀਏ?", "Barbell ਨੇ ਪੁੱਛਣਾ ਛੱਡ ਦਿੱਤਾ, ਰੁੱਸ ਗਿਆ ਹੈ", "ਜਿਮ ਦੇ ਬੂਟਾਂ ਨੇ ਗੁੰਮਸ਼ੁਦਗੀ ਦੀ ਰਿਪੋਰਟ ਲਿਖਵਾ ਦਿੱਤੀ"],
  },
  or: {
    train: "Workout ସମୟ ହୋଇଗଲା",
    goal: (n) => `ଏହି ସପ୍ତାହର goal: ${n} ଦିନ।`,
    progress: (done, goal) => `ଏହି ସପ୍ତାହରେ ${goal} ଦିନରୁ ${done} ଦିନ ହୋଇଗଲା।`,
    weeklyGoal: "ସପ୍ତାହର goal",
    left: (n) => `${n}ଟି workout ବାକି ଅଛି, ଆଉ ${n} ଦିନ ଅଛି।`,
    lastDay: "1ଟି workout ବାକି ଅଛି। ଆଜି ଶେଷ ଦିନ।",
    behind: "ଏହି ସପ୍ତାହର goal ଛାଡ଼ିଗଲା, କିନ୍ତୁ ଆଜିର workout ବି ଗଣାଯିବ।",
    playful: ["Dumbbells ପଚାରୁଛନ୍ତି: ଆଜି ଆସୁଛ?", "Barbell ଆଉ ପଚାରୁନାହିଁ, ରୁଷିଯାଇଛି", "ତୁମ ଜିମ୍ ଜୋତା ନିଖୋଜ ଅଭିଯୋଗ କରିଛି"],
  },
};
