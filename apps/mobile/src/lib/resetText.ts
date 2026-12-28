/**
 * The words on the "Forgot password" page. Labels and buttons stay in English,
 * as on the other sign-in pages. The languages after Telugu still need checking
 * by people who speak them.
 */
import type { Lang } from "./signInText";

interface ResetText {
  ask: string;
  sent: string;
  choose: string;
  linkExpired: string;
  changed: string;
}

export const RESET_TEXT: Record<Lang, ResetText> = {
  en: {
    ask: "Enter your email and we'll send you a link to choose a new password.",
    sent: "If this email has an Inko account, a link is on its way. Look in spam too. It works once.",
    choose: "Choose a new password. Every phone then has to sign in with it.",
    linkExpired: "This link is too old or was already used. Ask for a new one.",
    changed: "Your new password works. Sign in with it.",
  },
  hi: {
    ask: "अपना email डालो, नया password चुनने का लिंक आ जाएगा।",
    sent: "अगर इस email से Inko account बना है, तो लिंक आ रहा है। Spam में भी देखो। लिंक एक ही बार चलता है।",
    choose: "नया password चुनो। इसके बाद हर फ़ोन पर उसी से sign in करना होगा।",
    linkExpired: "यह लिंक पुराना है या पहले इस्तेमाल हो चुका है। नया लिंक मँगाओ।",
    changed: "नया password चालू है। उसी से sign in करो।",
  },
  te: {
    ask: "నీ email ఇవ్వు, కొత్త password ఎంచుకునే లింక్ వస్తుంది.",
    sent: "ఈ email తో Inko account ఉంటే, లింక్ వస్తోంది. Spam లో కూడా చూడు. లింక్ ఒక్కసారే పనిచేస్తుంది.",
    choose: "కొత్త password ఎంచుకో. తర్వాత ప్రతి ఫోన్‌లో దానితోనే sign in అవ్వాలి.",
    linkExpired: "ఈ లింక్ పాతది లేదా ఇప్పటికే వాడినది. కొత్త లింక్ అడుగు.",
    changed: "కొత్త password పనిచేస్తోంది. దానితో sign in అవ్వు.",
  },
  ta: {
    ask: "உன் email-ஐ உள்ளிடு, புதிய password தேர்வு செய்ய இணைப்பு வரும்.",
    sent: "இந்த email-இல் Inko account இருந்தால், இணைப்பு வந்துகொண்டிருக்கிறது. Spam-இலும் பார். இணைப்பு ஒரு முறை மட்டுமே வேலை செய்யும்.",
    choose: "புதிய password தேர்வு செய். பிறகு எல்லா ஃபோனிலும் அதையே கொண்டு sign in செய்ய வேண்டும்.",
    linkExpired: "இந்த இணைப்பு பழையது அல்லது ஏற்கனவே பயன்படுத்தப்பட்டது. புதியதைக் கேள்.",
    changed: "புதிய password வேலை செய்கிறது. அதைக் கொண்டு sign in செய்.",
  },
  kn: {
    ask: "ನಿನ್ನ email ಹಾಕು, ಹೊಸ password ಆರಿಸಲು ಲಿಂಕ್ ಬರುತ್ತದೆ.",
    sent: "ಈ email ನಲ್ಲಿ Inko account ಇದ್ದರೆ, ಲಿಂಕ್ ಬರುತ್ತಿದೆ. Spam ನಲ್ಲೂ ನೋಡು. ಲಿಂಕ್ ಒಂದೇ ಸಲ ಕೆಲಸ ಮಾಡುತ್ತದೆ.",
    choose: "ಹೊಸ password ಆರಿಸು. ನಂತರ ಎಲ್ಲ ಫೋನ್‌ಗಳಲ್ಲೂ ಅದರಿಂದಲೇ sign in ಆಗಬೇಕು.",
    linkExpired: "ಈ ಲಿಂಕ್ ಹಳೆಯದು ಅಥವಾ ಈಗಾಗಲೇ ಬಳಸಲಾಗಿದೆ. ಹೊಸ ಲಿಂಕ್ ಕೇಳು.",
    changed: "ಹೊಸ password ಕೆಲಸ ಮಾಡುತ್ತಿದೆ. ಅದರಿಂದ sign in ಆಗು.",
  },
  ml: {
    ask: "നിന്റെ email നൽകുക, പുതിയ password തിരഞ്ഞെടുക്കാനുള്ള ലിങ്ക് വരും.",
    sent: "ഈ email-ൽ Inko account ഉണ്ടെങ്കിൽ ലിങ്ക് വരുന്നുണ്ട്. Spam-ലും നോക്കുക. ലിങ്ക് ഒരു തവണ മാത്രമേ പ്രവർത്തിക്കൂ.",
    choose: "പുതിയ password തിരഞ്ഞെടുക്കുക. പിന്നെ എല്ലാ ഫോണിലും അതുപയോഗിച്ച് sign in ചെയ്യണം.",
    linkExpired: "ഈ ലിങ്ക് പഴയതാണ് അല്ലെങ്കിൽ നേരത്തെ ഉപയോഗിച്ചതാണ്. പുതിയത് ചോദിക്കുക.",
    changed: "പുതിയ password പ്രവർത്തിക്കുന്നു. അതുപയോഗിച്ച് sign in ചെയ്യുക.",
  },
  mr: {
    ask: "तुझा email टाक, नवीन password निवडण्यासाठी लिंक येईल.",
    sent: "या email वर Inko account असेल तर लिंक येत आहे. Spam मध्येही बघ. लिंक एकदाच चालते.",
    choose: "नवीन password निवड. त्यानंतर प्रत्येक फोनवर त्यानेच sign in करावं लागेल.",
    linkExpired: "ही लिंक जुनी आहे किंवा आधीच वापरली आहे. नवीन लिंक माग.",
    changed: "नवीन password चालू आहे. त्याने sign in कर.",
  },
  bn: {
    ask: "তোমার email দাও, নতুন password বেছে নেওয়ার লিংক আসবে।",
    sent: "এই email-এ Inko account থাকলে লিংক আসছে। Spam-এও দেখো। লিংক একবারই কাজ করে।",
    choose: "নতুন password বেছে নাও। এরপর সব ফোনে সেটা দিয়েই sign in করতে হবে।",
    linkExpired: "এই লিংক পুরোনো বা আগেই ব্যবহার করা হয়েছে। নতুন লিংক চাও।",
    changed: "নতুন password কাজ করছে। সেটা দিয়ে sign in করো।",
  },
  gu: {
    ask: "તારો email નાખ, નવો password પસંદ કરવાની લિંક આવશે.",
    sent: "આ email પર Inko account હશે તો લિંક આવી રહી છે. Spam માં પણ જો. લિંક એક જ વાર ચાલે છે.",
    choose: "નવો password પસંદ કર. પછી દરેક ફોન પર એનાથી જ sign in કરવું પડશે.",
    linkExpired: "આ લિંક જૂની છે અથવા પહેલાં વપરાઈ ગઈ છે. નવી લિંક માગ.",
    changed: "નવો password ચાલુ છે. એનાથી sign in કર.",
  },
  pa: {
    ask: "ਆਪਣਾ email ਪਾ, ਨਵਾਂ password ਚੁਣਨ ਦਾ ਲਿੰਕ ਆ ਜਾਵੇਗਾ।",
    sent: "ਜੇ ਇਸ email 'ਤੇ Inko account ਹੈ, ਤਾਂ ਲਿੰਕ ਆ ਰਿਹਾ ਹੈ। Spam ਵਿੱਚ ਵੀ ਵੇਖ। ਲਿੰਕ ਇੱਕੋ ਵਾਰ ਚੱਲਦਾ ਹੈ।",
    choose: "ਨਵਾਂ password ਚੁਣ। ਫਿਰ ਹਰ ਫ਼ੋਨ 'ਤੇ ਉਸੇ ਨਾਲ sign in ਕਰਨਾ ਪਵੇਗਾ।",
    linkExpired: "ਇਹ ਲਿੰਕ ਪੁਰਾਣਾ ਹੈ ਜਾਂ ਪਹਿਲਾਂ ਵਰਤਿਆ ਜਾ ਚੁੱਕਾ ਹੈ। ਨਵਾਂ ਲਿੰਕ ਮੰਗ।",
    changed: "ਨਵਾਂ password ਚਾਲੂ ਹੈ। ਉਸੇ ਨਾਲ sign in ਕਰ।",
  },
  or: {
    ask: "ତୁମର email ଦିଅ, ନୂଆ password ବାଛିବା ପାଇଁ ଲିଙ୍କ୍ ଆସିବ।",
    sent: "ଏହି email ରେ Inko account ଥିଲେ ଲିଙ୍କ୍ ଆସୁଛି। Spam ରେ ବି ଦେଖ। ଲିଙ୍କ୍ ଥରେ ମାତ୍ର କାମ କରେ।",
    choose: "ନୂଆ password ବାଛ। ତାପରେ ସବୁ ଫୋନରେ ସେଥିରେ ହିଁ sign in କରିବାକୁ ହେବ।",
    linkExpired: "ଏହି ଲିଙ୍କ୍ ପୁରୁଣା କିମ୍ବା ଆଗରୁ ବ୍ୟବହାର ହୋଇସାରିଛି। ନୂଆ ଲିଙ୍କ୍ ମାଗ।",
    changed: "ନୂଆ password କାମ କରୁଛି। ସେଥିରେ sign in କର।",
  },
};
