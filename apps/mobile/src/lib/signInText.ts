/**
 * The explanations and problems on the welcome, sign-in and create-account pages,
 * in English and 10 Indian languages. Labels and buttons stay in English, so
 * words that name them (email, password, account, "Sign in") do too.
 */
import { GREETINGS } from "./greetings";

export type Lang = (typeof GREETINGS)[number]["lang"];

export const isLang = (code: unknown): code is Lang => GREETINGS.some((g) => g.lang === code);

/** Matches the shortest password set in Supabase. */
export const MIN_PASSWORD = 8;

export type SignInProblem =
  | "offline"
  | "notSetUp"
  | "tooEasy"
  | "wrongLogin"
  | "hasAccount"
  | "badEmail"
  | "confirmEmail"
  | "tooMany"
  | "unknown"
  | "noPassword"
  | "tooShort"
  | "notDownloaded"
  | "notSaved"
  | "googleFailed"
  | "otherAccount";

export const isProblem = (code: unknown): code is SignInProblem => typeof code === "string" && Object.hasOwn(SIGN_IN_TEXT.en.problems, code);

/** The box a problem is about. The others are about the whole form. */
export const PROBLEM_FIELD: Partial<Record<SignInProblem, "email" | "password">> = {
  badEmail: "email",
  hasAccount: "email",
  noPassword: "password",
  tooShort: "password",
  tooEasy: "password",
  wrongLogin: "password",
};

interface Texts {
  create: string;
  signin: string;
  again: string;
  keepSafe: string;
  guests: string;
  demo: string;
  handsFree: string;
  micRefused: string;
  problems: Record<SignInProblem, string>;
}

export const SIGN_IN_TEXT: Record<Lang, Texts> = {
  en: {
    create: "Your workouts are saved to your account, so you can sign in on any phone.",
    signin: "Your workouts and routines will be downloaded to this phone.",
    again: "Your workouts are still on this phone. Sign in to keep saving them.",
    keepSafe: "Keep your password safe. Inko can't reset it for you yet.",
    guests: "Guests can create an account later and keep their workouts.",
    demo: "A gym with 8 weeks of sample workouts. No account needed, and nothing is saved.",
    handsFree: "Just talk, no tapping. Inko listens only during a workout.",
    micRefused: "Inko can't use the microphone. Allow it in your settings, then try again.",
    problems: {
      offline: "Can't reach Inko's servers. Check your internet and try again.",
      notSetUp: "Accounts aren't set up in this version of Inko.",
      tooEasy: "That password is too easy to guess. Try a longer one.",
      wrongLogin: "Email or password is wrong.",
      hasAccount: "This email already has an account. Sign in instead.",
      badEmail: "That email doesn't look right.",
      confirmEmail: "Open the link in the email we sent you, then sign in.",
      tooMany: "Too many tries. Wait a few minutes and try again.",
      unknown: "Something went wrong. Try again.",
      noPassword: "Enter your password.",
      tooShort: `Use at least ${MIN_PASSWORD} characters for your password.`,
      notDownloaded: "Your password is right, but your workouts couldn't be downloaded. Nothing changed. Try again.",
      notSaved: "Your workouts couldn't be saved on this phone. Nothing changed.",
      googleFailed: "Google sign-in didn't finish. Nothing changed. Try again.",
      otherAccount: "That Google account has a different email. Choose the one for this account.",
    },
  },
  hi: {
    create: "तुम्हारे workouts तुम्हारे account में सेव रहेंगे, इसलिए तुम किसी भी फ़ोन पर sign in कर सकते हो।",
    signin: "तुम्हारे workouts और routines इस फ़ोन पर डाउनलोड हो जाएँगे।",
    again: "तुम्हारे workouts अब भी इस फ़ोन पर हैं। उन्हें सेव करते रहने के लिए sign in करो।",
    keepSafe: "अपना password संभालकर रखो। Inko अभी उसे बदल नहीं सकता।",
    guests: "Guest बाद में account बना सकते हैं और उनके workouts बने रहेंगे।",
    demo: "8 हफ़्तों के तैयार workouts देखिए। Account की ज़रूरत नहीं, और यहाँ कुछ भी सेव नहीं होता।",
    handsFree: "बस बोलो, टैप करने की ज़रूरत नहीं। Inko सिर्फ़ workout के दौरान सुनता है।",
    micRefused: "Inko माइक इस्तेमाल नहीं कर पा रहा। सेटिंग्स में अनुमति दो, फिर कोशिश करो।",
    problems: {
      offline: "Inko के सर्वर तक नहीं पहुँच पाए। इंटरनेट देखो और फिर कोशिश करो।",
      notSetUp: "Inko के इस वर्शन में accounts चालू नहीं हैं।",
      tooEasy: "इस password का अंदाज़ा लगाना आसान है। थोड़ा लंबा रखो।",
      wrongLogin: "Email या password गलत है।",
      hasAccount: "इस email से पहले ही account बना है। Sign in करो।",
      badEmail: "यह email सही नहीं लग रहा।",
      confirmEmail: "हमने जो email भेजा है उसका लिंक खोलो, फिर sign in करो।",
      tooMany: "बहुत बार कोशिश हो गई। कुछ मिनट रुककर फिर कोशिश करो।",
      unknown: "कुछ गड़बड़ हो गई। फिर कोशिश करो।",
      noPassword: "अपना password डालो।",
      tooShort: `Password में कम से कम ${MIN_PASSWORD} अक्षर रखो।`,
      notDownloaded: "Password सही है, पर workouts डाउनलोड नहीं हो पाए। कुछ नहीं बदला। फिर कोशिश करो।",
      notSaved: "Workouts इस फ़ोन पर सेव नहीं हो पाए। कुछ नहीं बदला।",
      googleFailed: "Google से sign in पूरा नहीं हुआ। कुछ नहीं बदला। फिर कोशिश करो।",
      otherAccount: "उस Google account का email अलग है। इस account वाला चुनो।",
    },
  },
  te: {
    create: "నీ workouts నీ account లో సేవ్ అవుతాయి, కాబట్టి ఏ ఫోన్‌లోనైనా sign in అవ్వచ్చు.",
    signin: "నీ workouts, routines ఈ ఫోన్‌లోకి డౌన్‌లోడ్ అవుతాయి.",
    again: "నీ workouts ఇంకా ఈ ఫోన్‌లోనే ఉన్నాయి. వాటిని సేవ్ చేస్తూ ఉండటానికి sign in అవ్వు.",
    keepSafe: "నీ password జాగ్రత్తగా ఉంచుకో. Inko దాన్ని ఇంకా మార్చలేదు.",
    guests: "Guest గా ఉన్నవాళ్లు తర్వాత account చేసుకోవచ్చు, workouts అలాగే ఉంటాయి.",
    demo: "8 వారాల నమూనా workouts చూడండి. Account అవసరం లేదు, ఇక్కడ ఏదీ సేవ్ అవ్వదు.",
    handsFree: "మాట్లాడితే చాలు, నొక్కాల్సిన పని లేదు. Inko workout సమయంలో మాత్రమే వింటాడు.",
    micRefused: "Inko మైక్ వాడలేకపోతున్నాడు. సెట్టింగ్స్‌లో అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించు.",
    problems: {
      offline: "Inko సర్వర్‌లను చేరుకోలేకపోయాం. ఇంటర్నెట్ చూసుకుని మళ్లీ ప్రయత్నించు.",
      notSetUp: "ఈ Inko వెర్షన్‌లో accounts అందుబాటులో లేవు.",
      tooEasy: "ఈ password ఊహించడం సులువు. ఇంకాస్త పొడవుగా పెట్టు.",
      wrongLogin: "Email లేదా password తప్పు.",
      hasAccount: "ఈ email తో ఇప్పటికే account ఉంది. Sign in అవ్వు.",
      badEmail: "ఈ email సరిగ్గా లేనట్టుంది.",
      confirmEmail: "మేము పంపిన email లోని లింక్ తెరిచి, తర్వాత sign in అవ్వు.",
      tooMany: "చాలాసార్లు ప్రయత్నించావు. కొన్ని నిమిషాలు ఆగి మళ్లీ ప్రయత్నించు.",
      unknown: "ఏదో తప్పు జరిగింది. మళ్లీ ప్రయత్నించు.",
      noPassword: "నీ password ఇవ్వు.",
      tooShort: `Password లో కనీసం ${MIN_PASSWORD} అక్షరాలు ఉండాలి.`,
      notDownloaded: "Password సరైనదే, కానీ workouts డౌన్‌లోడ్ కాలేదు. ఏమీ మారలేదు. మళ్లీ ప్రయత్నించు.",
      notSaved: "Workouts ఈ ఫోన్‌లో సేవ్ కాలేదు. ఏమీ మారలేదు.",
      googleFailed: "Google తో sign in పూర్తి కాలేదు. ఏమీ మారలేదు. మళ్లీ ప్రయత్నించు.",
      otherAccount: "ఆ Google account email వేరు. ఈ account దాన్ని ఎంచుకో.",
    },
  },
  ta: {
    create: "உன் workouts உன் account-இல் சேமிக்கப்படும், அதனால் எந்த ஃபோனிலும் sign in செய்யலாம்.",
    signin: "உன் workouts, routines இந்த ஃபோனில் பதிவிறக்கப்படும்.",
    again: "உன் workouts இன்னும் இந்த ஃபோனில் உள்ளன. தொடர்ந்து சேமிக்க sign in செய்.",
    keepSafe: "உன் password-ஐ பத்திரமாக வை. Inko-வால் அதை இன்னும் மாற்ற முடியாது.",
    guests: "Guest ஆக இருப்பவர்கள் பிறகு account உருவாக்கலாம், workouts அப்படியே இருக்கும்.",
    demo: "8 வார மாதிரி workouts பாருங்கள். Account தேவையில்லை, இங்கே எதுவும் சேமிக்கப்படாது.",
    handsFree: "பேசினால் போதும், தட்ட வேண்டாம். Inko workout நேரத்தில் மட்டுமே கேட்கும்.",
    micRefused: "Inko-வால் மைக்கைப் பயன்படுத்த முடியவில்லை. அமைப்புகளில் அனுமதி கொடுத்து மீண்டும் முயற்சி செய்.",
    problems: {
      offline: "Inko சர்வர்களை அடைய முடியவில்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயற்சி செய்.",
      notSetUp: "Inko-வின் இந்தப் பதிப்பில் accounts இல்லை.",
      tooEasy: "இந்த password எளிதில் ஊகிக்கக்கூடியது. இன்னும் நீளமாக வை.",
      wrongLogin: "Email அல்லது password தவறு.",
      hasAccount: "இந்த email-க்கு ஏற்கனவே account உள்ளது. Sign in செய்.",
      badEmail: "இந்த email சரியாகத் தெரியவில்லை.",
      confirmEmail: "நாங்கள் அனுப்பிய email-இல் உள்ள இணைப்பைத் திறந்து, பிறகு sign in செய்.",
      tooMany: "பல முறை முயற்சித்துவிட்டாய். சில நிமிடங்கள் கழித்து மீண்டும் முயற்சி செய்.",
      unknown: "ஏதோ தவறு நடந்தது. மீண்டும் முயற்சி செய்.",
      noPassword: "உன் password-ஐ உள்ளிடு.",
      tooShort: `Password-இல் குறைந்தது ${MIN_PASSWORD} எழுத்துகள் இருக்க வேண்டும்.`,
      notDownloaded: "Password சரி, ஆனால் workouts பதிவிறக்கப்படவில்லை. எதுவும் மாறவில்லை. மீண்டும் முயற்சி செய்.",
      notSaved: "Workouts இந்த ஃபோனில் சேமிக்கப்படவில்லை. எதுவும் மாறவில்லை.",
      googleFailed: "Google மூலம் sign in முடியவில்லை. எதுவும் மாறவில்லை. மீண்டும் முயற்சி செய்.",
      otherAccount: "அந்த Google account-இன் email வேறு. இந்த account-க்கானதைத் தேர்ந்தெடு.",
    },
  },
  kn: {
    create: "ನಿನ್ನ workouts ನಿನ್ನ account ನಲ್ಲಿ ಸೇವ್ ಆಗುತ್ತವೆ, ಆದ್ದರಿಂದ ಯಾವ ಫೋನ್‌ನಲ್ಲಾದರೂ sign in ಆಗಬಹುದು.",
    signin: "ನಿನ್ನ workouts ಮತ್ತು routines ಈ ಫೋನ್‌ಗೆ ಡೌನ್‌ಲೋಡ್ ಆಗುತ್ತವೆ.",
    again: "ನಿನ್ನ workouts ಇನ್ನೂ ಈ ಫೋನ್‌ನಲ್ಲಿವೆ. ಸೇವ್ ಮಾಡುತ್ತಿರಲು sign in ಮಾಡು.",
    keepSafe: "ನಿನ್ನ password ಜೋಪಾನವಾಗಿಡು. Inko ಅದನ್ನು ಇನ್ನೂ ಬದಲಾಯಿಸಲಾರ.",
    guests: "Guest ಆಗಿರುವವರು ನಂತರ account ಮಾಡಿಕೊಳ್ಳಬಹುದು, workouts ಹಾಗೆಯೇ ಇರುತ್ತವೆ.",
    demo: "8 ವಾರಗಳ ಮಾದರಿ workouts ನೋಡಿ. Account ಬೇಕಿಲ್ಲ, ಇಲ್ಲಿ ಏನೂ ಸೇವ್ ಆಗುವುದಿಲ್ಲ.",
    handsFree: "ಮಾತಾಡಿದರೆ ಸಾಕು, ಒತ್ತಬೇಕಿಲ್ಲ. Inko workout ಸಮಯದಲ್ಲಿ ಮಾತ್ರ ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಾನೆ.",
    micRefused: "Inko ಗೆ ಮೈಕ್ ಬಳಸಲು ಆಗುತ್ತಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಅನುಮತಿ ಕೊಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
    problems: {
      offline: "Inko ಸರ್ವರ್‌ಗಳನ್ನು ತಲುಪಲು ಆಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ನೋಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
      notSetUp: "Inko ನ ಈ ಆವೃತ್ತಿಯಲ್ಲಿ accounts ಇಲ್ಲ.",
      tooEasy: "ಈ password ಊಹಿಸುವುದು ಸುಲಭ. ಇನ್ನೂ ಉದ್ದವಾಗಿಡು.",
      wrongLogin: "Email ಅಥವಾ password ತಪ್ಪಾಗಿದೆ.",
      hasAccount: "ಈ email ಗೆ ಈಗಾಗಲೇ account ಇದೆ. Sign in ಆಗು.",
      badEmail: "ಈ email ಸರಿ ಇಲ್ಲ ಅನಿಸುತ್ತಿದೆ.",
      confirmEmail: "ನಾವು ಕಳಿಸಿದ email ನಲ್ಲಿರುವ ಲಿಂಕ್ ತೆರೆದು, ನಂತರ sign in ಆಗು.",
      tooMany: "ತುಂಬಾ ಸಲ ಪ್ರಯತ್ನಿಸಿದ್ದೀಯ. ಕೆಲವು ನಿಮಿಷ ಬಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
      unknown: "ಏನೋ ತಪ್ಪಾಯಿತು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
      noPassword: "ನಿನ್ನ password ಹಾಕು.",
      tooShort: `Password ನಲ್ಲಿ ಕನಿಷ್ಠ ${MIN_PASSWORD} ಅಕ್ಷರಗಳಿರಲಿ.`,
      notDownloaded: "Password ಸರಿ ಇದೆ, ಆದರೆ workouts ಡೌನ್‌ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಏನೂ ಬದಲಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
      notSaved: "Workouts ಈ ಫೋನ್‌ನಲ್ಲಿ ಸೇವ್ ಆಗಲಿಲ್ಲ. ಏನೂ ಬದಲಾಗಿಲ್ಲ.",
      googleFailed: "Google ಮೂಲಕ sign in ಪೂರ್ಣವಾಗಲಿಲ್ಲ. ಏನೂ ಬದಲಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.",
      otherAccount: "ಆ Google account ನ email ಬೇರೆ. ಈ account ನದ್ದನ್ನು ಆರಿಸು.",
    },
  },
  ml: {
    create: "നിന്റെ workouts നിന്റെ account-ൽ സേവ് ആകും, അതുകൊണ്ട് ഏത് ഫോണിലും sign in ചെയ്യാം.",
    signin: "നിന്റെ workouts, routines എന്നിവ ഈ ഫോണിലേക്ക് ഡൗൺലോഡ് ആകും.",
    again: "നിന്റെ workouts ഇപ്പോഴും ഈ ഫോണിലുണ്ട്. തുടർന്നും സേവ് ചെയ്യാൻ sign in ചെയ്യുക.",
    keepSafe: "നിന്റെ password സുരക്ഷിതമായി വയ്ക്കുക. Inko-യ്ക്ക് അത് ഇപ്പോൾ മാറ്റാൻ കഴിയില്ല.",
    guests: "Guest ആയവർക്ക് പിന്നീട് account ഉണ്ടാക്കാം, workouts അതുപോലെ ഉണ്ടാകും.",
    demo: "8 ആഴ്ചത്തെ മാതൃകാ workouts കാണൂ. Account വേണ്ട, ഇവിടെ ഒന്നും സേവ് ആകില്ല.",
    handsFree: "സംസാരിച്ചാൽ മതി, തൊടേണ്ട. Inko workout സമയത്ത് മാത്രമേ കേൾക്കൂ.",
    micRefused: "Inko-യ്ക്ക് മൈക്ക് ഉപയോഗിക്കാൻ കഴിയുന്നില്ല. സെറ്റിംഗ്സിൽ അനുമതി നൽകി വീണ്ടും ശ്രമിക്കുക.",
    problems: {
      offline: "Inko സെർവറുകളിലേക്ക് എത്താനായില്ല. ഇന്റർനെറ്റ് നോക്കി വീണ്ടും ശ്രമിക്കുക.",
      notSetUp: "Inko-യുടെ ഈ പതിപ്പിൽ accounts ലഭ്യമല്ല.",
      tooEasy: "ഈ password ഊഹിക്കാൻ എളുപ്പമാണ്. കുറച്ചുകൂടി നീളമുള്ളത് നൽകുക.",
      wrongLogin: "Email അല്ലെങ്കിൽ password തെറ്റാണ്.",
      hasAccount: "ഈ email-ൽ ഇതിനകം account ഉണ്ട്. Sign in ചെയ്യുക.",
      badEmail: "ഈ email ശരിയല്ലെന്ന് തോന്നുന്നു.",
      confirmEmail: "ഞങ്ങൾ അയച്ച email-ലെ ലിങ്ക് തുറന്ന ശേഷം sign in ചെയ്യുക.",
      tooMany: "പലതവണ ശ്രമിച്ചു. കുറച്ച് മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കുക.",
      unknown: "എന്തോ തെറ്റ് സംഭവിച്ചു. വീണ്ടും ശ്രമിക്കുക.",
      noPassword: "നിന്റെ password നൽകുക.",
      tooShort: `Password-ൽ കുറഞ്ഞത് ${MIN_PASSWORD} അക്ഷരങ്ങൾ വേണം.`,
      notDownloaded: "Password ശരിയാണ്, പക്ഷേ workouts ഡൗൺലോഡ് ആയില്ല. ഒന്നും മാറിയിട്ടില്ല. വീണ്ടും ശ്രമിക്കുക.",
      notSaved: "Workouts ഈ ഫോണിൽ സേവ് ആയില്ല. ഒന്നും മാറിയിട്ടില്ല.",
      googleFailed: "Google വഴി sign in പൂർത്തിയായില്ല. ഒന്നും മാറിയിട്ടില്ല. വീണ്ടും ശ്രമിക്കുക.",
      otherAccount: "ആ Google account-ന്റെ email വേറെയാണ്. ഈ account-ന്റേത് തിരഞ്ഞെടുക്കുക.",
    },
  },
  mr: {
    create: "तुझे workouts तुझ्या account मध्ये सेव्ह होतील, त्यामुळे तू कोणत्याही फोनवर sign in करू शकतोस.",
    signin: "तुझे workouts आणि routines या फोनवर डाउनलोड होतील.",
    again: "तुझे workouts अजूनही या फोनवर आहेत. ते सेव्ह होत राहण्यासाठी sign in कर.",
    keepSafe: "तुझा password जपून ठेव. Inko तो अजून बदलू शकत नाही.",
    guests: "Guest नंतर account बनवू शकतात आणि त्यांचे workouts तसेच राहतील.",
    demo: "8 आठवड्यांचे तयार workouts पाहा. Account ची गरज नाही, आणि इथे काहीही सेव्ह होत नाही.",
    handsFree: "फक्त बोल, टॅप करायची गरज नाही. Inko ला फक्त workout दरम्यान ऐकू येतं.",
    micRefused: "Inko ला माइक वापरता येत नाही. सेटिंग्जमध्ये परवानगी दे आणि पुन्हा प्रयत्न कर.",
    problems: {
      offline: "Inko च्या सर्व्हरपर्यंत पोहोचता आलं नाही. इंटरनेट तपास आणि पुन्हा प्रयत्न कर.",
      notSetUp: "Inko च्या या आवृत्तीत accounts उपलब्ध नाहीत.",
      tooEasy: "हा password सहज ओळखता येतो. थोडा मोठा ठेव.",
      wrongLogin: "Email किंवा password चुकीचा आहे.",
      hasAccount: "या email चं आधीच account आहे. Sign in कर.",
      badEmail: "हा email बरोबर वाटत नाही.",
      confirmEmail: "आम्ही पाठवलेल्या email मधली लिंक उघड आणि मग sign in कर.",
      tooMany: "खूप वेळा प्रयत्न झाला. काही मिनिटं थांब आणि पुन्हा प्रयत्न कर.",
      unknown: "काहीतरी चुकलं. पुन्हा प्रयत्न कर.",
      noPassword: "तुझा password टाक.",
      tooShort: `Password मध्ये किमान ${MIN_PASSWORD} अक्षरं ठेव.`,
      notDownloaded: "Password बरोबर आहे, पण workouts डाउनलोड झाले नाहीत. काहीही बदललं नाही. पुन्हा प्रयत्न कर.",
      notSaved: "Workouts या फोनवर सेव्ह झाले नाहीत. काहीही बदललं नाही.",
      googleFailed: "Google ने sign in पूर्ण झालं नाही. काहीही बदललं नाही. पुन्हा प्रयत्न कर.",
      otherAccount: "त्या Google account चा email वेगळा आहे. या account चा निवड.",
    },
  },
  bn: {
    create: "তোমার workouts তোমার account-এ সেভ থাকবে, তাই যেকোনো ফোনে sign in করতে পারবে।",
    signin: "তোমার workouts আর routines এই ফোনে ডাউনলোড হবে।",
    again: "তোমার workouts এখনও এই ফোনে আছে। সেগুলো সেভ করতে থাকতে sign in করো।",
    keepSafe: "তোমার password সাবধানে রাখো। Inko এখনও সেটা বদলাতে পারে না।",
    guests: "Guest পরে account বানাতে পারবে, workouts থেকে যাবে।",
    demo: "8 সপ্তাহের নমুনা workouts দেখুন। Account লাগবে না, এখানে কিছুই সেভ হয় না।",
    handsFree: "শুধু কথা বলো, ট্যাপ করতে হবে না। Inko শুধু workout-এর সময় শোনে।",
    micRefused: "Inko মাইক ব্যবহার করতে পারছে না। সেটিংসে অনুমতি দিয়ে আবার চেষ্টা করো।",
    problems: {
      offline: "Inko-র সার্ভারে পৌঁছানো গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।",
      notSetUp: "Inko-র এই সংস্করণে accounts চালু নেই।",
      tooEasy: "এই password সহজেই আন্দাজ করা যায়। আরেকটু লম্বা দাও।",
      wrongLogin: "Email বা password ভুল।",
      hasAccount: "এই email-এ আগে থেকেই account আছে। Sign in করো।",
      badEmail: "এই email ঠিক মনে হচ্ছে না।",
      confirmEmail: "আমাদের পাঠানো email-এর লিংক খুলে তারপর sign in করো।",
      tooMany: "অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট পরে আবার চেষ্টা করো।",
      unknown: "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করো।",
      noPassword: "তোমার password দাও।",
      tooShort: `Password-এ অন্তত ${MIN_PASSWORD}টি অক্ষর রাখো।`,
      notDownloaded: "Password ঠিক আছে, কিন্তু workouts ডাউনলোড হয়নি। কিছুই বদলায়নি। আবার চেষ্টা করো।",
      notSaved: "Workouts এই ফোনে সেভ হয়নি। কিছুই বদলায়নি।",
      googleFailed: "Google দিয়ে sign in শেষ হয়নি। কিছুই বদলায়নি। আবার চেষ্টা করো।",
      otherAccount: "ওই Google account-এর email আলাদা। এই account-এরটা বেছে নাও।",
    },
  },
  gu: {
    create: "તારા workouts તારા account માં સેવ રહેશે, એટલે તું કોઈ પણ ફોન પર sign in કરી શકે.",
    signin: "તારા workouts અને routines આ ફોન પર ડાઉનલોડ થશે.",
    again: "તારા workouts હજી આ ફોન પર છે. એને સેવ કરતા રહેવા sign in કર.",
    keepSafe: "તારો password સાચવીને રાખ. Inko હજી એને બદલી શકતો નથી.",
    guests: "Guest પછી account બનાવી શકે છે અને એમના workouts રહેશે.",
    demo: "8 અઠવાડિયાના નમૂના workouts જુઓ. Account ની જરૂર નથી, અને અહીં કંઈ સેવ થતું નથી.",
    handsFree: "બસ બોલ, ટૅપ કરવાની જરૂર નથી. Inko ફક્ત workout દરમિયાન સાંભળે છે.",
    micRefused: "Inko માઇક વાપરી શકતો નથી. સેટિંગ્સમાં પરવાનગી આપીને ફરી પ્રયત્ન કર.",
    problems: {
      offline: "Inko ના સર્વર સુધી પહોંચી ન શકાયું. ઇન્ટરનેટ તપાસીને ફરી પ્રયત્ન કર.",
      notSetUp: "Inko ના આ વર્ઝનમાં accounts ચાલુ નથી.",
      tooEasy: "આ password સહેલાઈથી ધારી શકાય એવો છે. થોડો લાંબો રાખ.",
      wrongLogin: "Email અથવા password ખોટો છે.",
      hasAccount: "આ email નું account પહેલેથી છે. Sign in કર.",
      badEmail: "આ email બરાબર નથી લાગતો.",
      confirmEmail: "અમે મોકલેલા email ની લિંક ખોલ, પછી sign in કર.",
      tooMany: "ઘણી વાર પ્રયત્ન થયો. થોડી મિનિટ રાહ જોઈને ફરી પ્રયત્ન કર.",
      unknown: "કંઈક ખોટું થયું. ફરી પ્રયત્ન કર.",
      noPassword: "તારો password નાખ.",
      tooShort: `Password માં ઓછામાં ઓછા ${MIN_PASSWORD} અક્ષર રાખ.`,
      notDownloaded: "Password સાચો છે, પણ workouts ડાઉનલોડ ન થયા. કંઈ બદલાયું નથી. ફરી પ્રયત્ન કર.",
      notSaved: "Workouts આ ફોન પર સેવ ન થયા. કંઈ બદલાયું નથી.",
      googleFailed: "Google થી sign in પૂરું ન થયું. કંઈ બદલાયું નથી. ફરી પ્રયત્ન કર.",
      otherAccount: "એ Google account નો email જુદો છે. આ account નો પસંદ કર.",
    },
  },
  pa: {
    create: "ਤੇਰੇ workouts ਤੇਰੇ account ਵਿੱਚ ਸੇਵ ਰਹਿਣਗੇ, ਇਸ ਲਈ ਤੂੰ ਕਿਸੇ ਵੀ ਫ਼ੋਨ 'ਤੇ sign in ਕਰ ਸਕਦਾ ਹੈਂ।",
    signin: "ਤੇਰੇ workouts ਅਤੇ routines ਇਸ ਫ਼ੋਨ 'ਤੇ ਡਾਊਨਲੋਡ ਹੋ ਜਾਣਗੇ।",
    again: "ਤੇਰੇ workouts ਅਜੇ ਵੀ ਇਸ ਫ਼ੋਨ 'ਤੇ ਹਨ। ਉਨ੍ਹਾਂ ਨੂੰ ਸੇਵ ਕਰਦੇ ਰਹਿਣ ਲਈ sign in ਕਰ।",
    keepSafe: "ਆਪਣਾ password ਸੰਭਾਲ ਕੇ ਰੱਖ। Inko ਅਜੇ ਉਸਨੂੰ ਬਦਲ ਨਹੀਂ ਸਕਦਾ।",
    guests: "Guest ਬਾਅਦ ਵਿੱਚ account ਬਣਾ ਸਕਦੇ ਹਨ ਅਤੇ ਉਨ੍ਹਾਂ ਦੇ workouts ਰਹਿਣਗੇ।",
    demo: "8 ਹਫ਼ਤਿਆਂ ਦੇ ਨਮੂਨਾ workouts ਵੇਖੋ। Account ਦੀ ਲੋੜ ਨਹੀਂ, ਅਤੇ ਇੱਥੇ ਕੁਝ ਵੀ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ।",
    handsFree: "ਬੱਸ ਬੋਲ, ਟੈਪ ਕਰਨ ਦੀ ਲੋੜ ਨਹੀਂ। Inko ਸਿਰਫ਼ workout ਦੌਰਾਨ ਸੁਣਦਾ ਹੈ।",
    micRefused: "Inko ਮਾਈਕ ਨਹੀਂ ਵਰਤ ਸਕਦਾ। ਸੈਟਿੰਗਾਂ ਵਿੱਚ ਇਜਾਜ਼ਤ ਦੇ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
    problems: {
      offline: "Inko ਦੇ ਸਰਵਰ ਤੱਕ ਨਹੀਂ ਪਹੁੰਚ ਸਕੇ। ਇੰਟਰਨੈੱਟ ਦੇਖ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
      notSetUp: "Inko ਦੇ ਇਸ ਵਰਜਨ ਵਿੱਚ accounts ਚਾਲੂ ਨਹੀਂ ਹਨ।",
      tooEasy: "ਇਸ password ਦਾ ਅੰਦਾਜ਼ਾ ਲਾਉਣਾ ਸੌਖਾ ਹੈ। ਥੋੜ੍ਹਾ ਲੰਮਾ ਰੱਖ।",
      wrongLogin: "Email ਜਾਂ password ਗਲਤ ਹੈ।",
      hasAccount: "ਇਸ email ਦਾ account ਪਹਿਲਾਂ ਹੀ ਹੈ। Sign in ਕਰ।",
      badEmail: "ਇਹ email ਸਹੀ ਨਹੀਂ ਲੱਗਦਾ।",
      confirmEmail: "ਸਾਡੇ ਭੇਜੇ email ਦਾ ਲਿੰਕ ਖੋਲ੍ਹ, ਫਿਰ sign in ਕਰ।",
      tooMany: "ਬਹੁਤ ਵਾਰ ਕੋਸ਼ਿਸ਼ ਹੋ ਗਈ। ਕੁਝ ਮਿੰਟ ਰੁਕ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
      unknown: "ਕੁਝ ਗੜਬੜ ਹੋ ਗਈ। ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
      noPassword: "ਆਪਣਾ password ਪਾ।",
      tooShort: `Password ਵਿੱਚ ਘੱਟੋ-ਘੱਟ ${MIN_PASSWORD} ਅੱਖਰ ਰੱਖ।`,
      notDownloaded: "Password ਸਹੀ ਹੈ, ਪਰ workouts ਡਾਊਨਲੋਡ ਨਹੀਂ ਹੋਏ। ਕੁਝ ਨਹੀਂ ਬਦਲਿਆ। ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
      notSaved: "Workouts ਇਸ ਫ਼ੋਨ 'ਤੇ ਸੇਵ ਨਹੀਂ ਹੋਏ। ਕੁਝ ਨਹੀਂ ਬਦਲਿਆ।",
      googleFailed: "Google ਨਾਲ sign in ਪੂਰਾ ਨਹੀਂ ਹੋਇਆ। ਕੁਝ ਨਹੀਂ ਬਦਲਿਆ। ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰ।",
      otherAccount: "ਉਸ Google account ਦਾ email ਵੱਖਰਾ ਹੈ। ਇਸ account ਵਾਲਾ ਚੁਣ।",
    },
  },
  or: {
    create: "ତୁମର workouts ତୁମ account ରେ ସେଭ୍ ରହିବ, ତେଣୁ ଯେକୌଣସି ଫୋନରେ sign in କରିପାରିବ।",
    signin: "ତୁମର workouts ଓ routines ଏହି ଫୋନରେ ଡାଉନଲୋଡ୍ ହେବ।",
    again: "ତୁମର workouts ଏବେ ବି ଏହି ଫୋନରେ ଅଛି। ସେଗୁଡ଼ିକୁ ସେଭ୍ କରିବା ପାଇଁ sign in କର।",
    keepSafe: "ତୁମର password ସାବଧାନରେ ରଖ। Inko ଏବେ ତାହା ବଦଳାଇ ପାରିବ ନାହିଁ।",
    guests: "Guest ପରେ account ତିଆରି କରିପାରିବେ ଏବଂ ସେମାନଙ୍କ workouts ରହିବ।",
    demo: "8 ସପ୍ତାହର ନମୁନା workouts ଦେଖନ୍ତୁ। Account ଦରକାର ନାହିଁ, ଏଠାରେ କିଛି ସେଭ୍ ହୁଏ ନାହିଁ।",
    handsFree: "ଖାଲି କୁହ, ଟ୍ୟାପ୍ କରିବା ଦରକାର ନାହିଁ। Inko କେବଳ workout ସମୟରେ ଶୁଣେ।",
    micRefused: "Inko ମାଇକ୍ ବ୍ୟବହାର କରିପାରୁନି। ସେଟିଂସରେ ଅନୁମତି ଦେଇ ପୁଣି ଚେଷ୍ଟା କର।",
    problems: {
      offline: "Inko ସର୍ଭର ପାଖରେ ପହଞ୍ଚି ହେଲା ନାହିଁ। ଇଣ୍ଟରନେଟ୍ ଦେଖି ପୁଣି ଚେଷ୍ଟା କର।",
      notSetUp: "Inko ର ଏହି ସଂସ୍କରଣରେ accounts ଚାଲୁ ନାହିଁ।",
      tooEasy: "ଏହି password ଅନୁମାନ କରିବା ସହଜ। ଟିକେ ଲମ୍ବା ରଖ।",
      wrongLogin: "Email କିମ୍ବା password ଭୁଲ୍ ଅଛି।",
      hasAccount: "ଏହି email ର account ଆଗରୁ ଅଛି। Sign in କର।",
      badEmail: "ଏହି email ଠିକ୍ ଲାଗୁନି।",
      confirmEmail: "ଆମେ ପଠାଇଥିବା email ର ଲିଙ୍କ୍ ଖୋଲ, ତାପରେ sign in କର।",
      tooMany: "ବହୁତ ଥର ଚେଷ୍ଟା ହୋଇଛି। କିଛି ମିନିଟ୍ ପରେ ପୁଣି ଚେଷ୍ଟା କର।",
      unknown: "କିଛି ଭୁଲ୍ ହେଲା। ପୁଣି ଚେଷ୍ଟା କର।",
      noPassword: "ତୁମର password ଦିଅ।",
      tooShort: `Password ରେ ଅତିକମରେ ${MIN_PASSWORD}ଟି ଅକ୍ଷର ରଖ।`,
      notDownloaded: "Password ଠିକ୍ ଅଛି, କିନ୍ତୁ workouts ଡାଉନଲୋଡ୍ ହେଲା ନାହିଁ। କିଛି ବଦଳିନି। ପୁଣି ଚେଷ୍ଟା କର।",
      notSaved: "Workouts ଏହି ଫୋନରେ ସେଭ୍ ହେଲା ନାହିଁ। କିଛି ବଦଳିନି।",
      googleFailed: "Google ଦ୍ୱାରା sign in ଶେଷ ହେଲା ନାହିଁ। କିଛି ବଦଳିନି। ପୁଣି ଚେଷ୍ଟା କର।",
      otherAccount: "ସେହି Google account ର email ଅଲଗା। ଏହି account ର ଟି ବାଛ।",
    },
  },
};
