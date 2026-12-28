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
}

export const REMINDER_TEXT: Record<Lang, ReminderText> = {
  en: {
    train: "Time to train",
    goal: (n) => `Your goal this week: ${n} ${n === 1 ? "day" : "days"}.`,
    progress: (done, goal) => `${done} of ${goal} days done this week.`,
    weeklyGoal: "Your weekly goal",
    left: (n) => `${n} workouts left, and ${n} days to do them.`,
    lastDay: "1 workout left. Today is the last day.",
  },
  hi: {
    train: "Workout का समय हो गया",
    goal: (n) => `इस हफ़्ते का goal: ${n} दिन।`,
    progress: (done, goal) => `इस हफ़्ते ${goal} में से ${done} दिन हो गए।`,
    weeklyGoal: "हफ़्ते का goal",
    left: (n) => `${n} workout बाकी हैं, और ${n} दिन बचे हैं।`,
    lastDay: "1 workout बाकी है। आज आख़िरी दिन है।",
  },
  te: {
    train: "Workout సమయం అయింది",
    goal: (n) => `ఈ వారం goal: ${n} ${n === 1 ? "రోజు" : "రోజులు"}.`,
    progress: (done, goal) => `ఈ వారం ${goal} రోజుల్లో ${done} పూర్తయ్యాయి.`,
    weeklyGoal: "ఈ వారం goal",
    left: (n) => `${n} workouts మిగిలాయి, ${n} రోజులు ఉన్నాయి.`,
    lastDay: "1 workout మిగిలింది. ఈరోజే చివరి రోజు.",
  },
  ta: {
    train: "Workout நேரம் வந்துவிட்டது",
    goal: (n) => `இந்த வார goal: ${n} ${n === 1 ? "நாள்" : "நாட்கள்"}.`,
    progress: (done, goal) => `இந்த வாரம் ${goal} நாட்களில் ${done} முடிந்தது.`,
    weeklyGoal: "இந்த வார goal",
    left: (n) => `${n} workouts மீதி உள்ளன, ${n} நாட்கள் உள்ளன.`,
    lastDay: "1 workout மீதி உள்ளது. இன்றுதான் கடைசி நாள்.",
  },
  kn: {
    train: "Workout ಸಮಯ ಆಯಿತು",
    goal: (n) => `ಈ ವಾರದ goal: ${n} ದಿನ.`,
    progress: (done, goal) => `ಈ ವಾರ ${goal} ದಿನಗಳಲ್ಲಿ ${done} ಮುಗಿದಿದೆ.`,
    weeklyGoal: "ಈ ವಾರದ goal",
    left: (n) => `${n} workouts ಬಾಕಿ ಇವೆ, ${n} ದಿನಗಳಿವೆ.`,
    lastDay: "1 workout ಬಾಕಿ ಇದೆ. ಇಂದೇ ಕೊನೆಯ ದಿನ.",
  },
  ml: {
    train: "Workout സമയമായി",
    goal: (n) => `ഈ ആഴ്ചത്തെ goal: ${n} ദിവസം.`,
    progress: (done, goal) => `ഈ ആഴ്ച ${goal} ദിവസത്തിൽ ${done} കഴിഞ്ഞു.`,
    weeklyGoal: "ഈ ആഴ്ചത്തെ goal",
    left: (n) => `${n} workouts ബാക്കിയുണ്ട്, ${n} ദിവസമുണ്ട്.`,
    lastDay: "1 workout ബാക്കിയുണ്ട്. ഇന്നാണ് അവസാന ദിവസം.",
  },
  mr: {
    train: "Workout ची वेळ झाली",
    goal: (n) => `या आठवड्याचा goal: ${n} दिवस.`,
    progress: (done, goal) => `या आठवड्यात ${goal} पैकी ${done} दिवस झाले.`,
    weeklyGoal: "आठवड्याचा goal",
    left: (n) => `${n} workouts बाकी आहेत, आणि ${n} दिवस उरले आहेत.`,
    lastDay: "1 workout बाकी आहे. आज शेवटचा दिवस आहे.",
  },
  bn: {
    train: "Workout-এর সময় হয়েছে",
    goal: (n) => `এই সপ্তাহের goal: ${n} দিন।`,
    progress: (done, goal) => `এই সপ্তাহে ${goal} দিনের মধ্যে ${done} দিন হয়েছে।`,
    weeklyGoal: "সপ্তাহের goal",
    left: (n) => `${n}টি workout বাকি, আর ${n} দিন আছে।`,
    lastDay: "1টি workout বাকি। আজই শেষ দিন।",
  },
  gu: {
    train: "Workout નો સમય થયો",
    goal: (n) => `આ અઠવાડિયાનો goal: ${n} દિવસ.`,
    progress: (done, goal) => `આ અઠવાડિયે ${goal} માંથી ${done} દિવસ થયા.`,
    weeklyGoal: "અઠવાડિયાનો goal",
    left: (n) => `${n} workouts બાકી છે, અને ${n} દિવસ છે.`,
    lastDay: "1 workout બાકી છે. આજે છેલ્લો દિવસ છે.",
  },
  pa: {
    train: "Workout ਦਾ ਸਮਾਂ ਹੋ ਗਿਆ",
    goal: (n) => `ਇਸ ਹਫ਼ਤੇ ਦਾ goal: ${n} ਦਿਨ।`,
    progress: (done, goal) => `ਇਸ ਹਫ਼ਤੇ ${goal} ਵਿੱਚੋਂ ${done} ਦਿਨ ਹੋ ਗਏ।`,
    weeklyGoal: "ਹਫ਼ਤੇ ਦਾ goal",
    left: (n) => `${n} workout ਬਾਕੀ ਹਨ, ਅਤੇ ${n} ਦਿਨ ਬਚੇ ਹਨ।`,
    lastDay: "1 workout ਬਾਕੀ ਹੈ। ਅੱਜ ਆਖਰੀ ਦਿਨ ਹੈ।",
  },
  or: {
    train: "Workout ସମୟ ହୋଇଗଲା",
    goal: (n) => `ଏହି ସପ୍ତାହର goal: ${n} ଦିନ।`,
    progress: (done, goal) => `ଏହି ସପ୍ତାହରେ ${goal} ଦିନରୁ ${done} ଦିନ ହୋଇଗଲା।`,
    weeklyGoal: "ସପ୍ତାହର goal",
    left: (n) => `${n}ଟି workout ବାକି ଅଛି, ଆଉ ${n} ଦିନ ଅଛି।`,
    lastDay: "1ଟି workout ବାକି ଅଛି। ଆଜି ଶେଷ ଦିନ।",
  },
};
