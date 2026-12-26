import { toAsciiDigits } from "@inko/shared";

/**
 * Finds the numbers a person actually said.
 *
 * check.ts uses this to stop the model from inventing a weight. Saaras usually
 * writes digits, but typed text and some speech have words like "saath".
 *
 * A number word we don't know is treated as "not said", so Inko asks for it.
 * That is slower but never wrong. So leave a word out if it is unclear:
 * - it means another number in another language (Gujarati "sattar" is 17, but
 *   70 in Hindi), or
 * - it is an everyday word elsewhere (Gujarati "be" and "so", Marathi "don",
 *   and Marathi तेरा, which is "yours" in Hindi).
 */
const WORDS = `
English and Hindi
1 one ek एक
2 two do दो
3 three teen तीन
4 four char chaar चार
5 five paanch panch पांच पाँच
6 six chhe che chhah छह छः छे
7 seven saat सात
8 eight aath आठ
9 nine nau नौ
10 ten das दस
11 eleven gyarah ग्यारह
12 twelve barah baarah बारह
13 thirteen terah तेरह
14 fourteen chaudah चौदह
15 fifteen pandrah पंद्रह पन्द्रह
16 sixteen solah सोलह
17 seventeen satrah सत्रह
18 eighteen atharah अठारह
19 nineteen unnees उन्नीस
20 twenty bees बीस
25 pachees pachis पच्चीस
30 thirty tees तीस
35 paintees पैंतीस
40 forty chalis chaalis चालीस
45 paintalis पैंतालीस
50 fifty pachas pachaas पचास
55 pachpan पचपन
60 sixty saath sath साठ
65 painsath पैंसठ
70 seventy sattar सत्तर
75 pachattar पचहत्तर
80 eighty assi अस्सी
85 pachasi पचासी
90 ninety nabbe नब्बे
95 pachanve पचानवे
100 hundred sau सौ
1.5 dedh डेढ़
2.5 dhai ढाई

Marathi
2 दोन
5 पाच paach
6 सहा saha
9 नऊ
10 दहा daha
11 अकरा akra
12 बारा
14 चौदा
15 पंधरा pandhra
16 सोळा
17 सतरा
18 अठरा
19 एकोणीस
20 वीस vees
25 पंचवीस panchvees
35 पस्तीस
40 चाळीस
45 पंचेचाळीस
50 पन्नास pannas
55 पंचावन्न
65 पासष्ट
75 पंच्याहत्तर
80 ऐंशी
85 पंच्याऐंशी
90 नव्वद navvad
95 पंच्याण्णव
100 शंभर एकशे shambhar
1.5 दीड
2.5 अडीच adich

Bengali
1 এক একটা একটি
2 দুই দুটো দুটি dui
3 তিন তিনটে তিনটি tin
4 চার চারটে চারটি
5 পাঁচ পাঁচটা পাঁচটি
6 ছয় ছটা chhoy
7 সাত
8 আট aat
9 নয়
10 দশ dosh
11 এগারো
12 বারো
13 তেরো
14 চোদ্দো চোদ্দ চৌদ্দ
15 পনেরো ponero
16 ষোলো
17 সতেরো
18 আঠারো
19 উনিশ
20 কুড়ি বিশ kuri
25 পঁচিশ ponchish
30 ত্রিশ তিরিশ tirish
35 পঁয়ত্রিশ
40 চল্লিশ chollish
45 পঁয়তাল্লিশ
50 পঞ্চাশ ponchash
55 পঞ্চান্ন
60 ষাট shaat
65 পঁয়ষট্টি
70 সত্তর shottor
75 পঁচাত্তর
80 আশি
85 পঁচাশি
90 নব্বই nobboi
95 পঁচানব্বই
100 একশো একশ শো eksho
1.5 দেড়
2.5 আড়াই

Gujarati
1 એક
2 બે
3 ત્રણ tran
4 ચાર
5 પાંચ
6 છ
7 સાત
8 આઠ
9 નવ
10 દસ
11 અગિયાર
12 બાર
13 તેર
14 ચૌદ
15 પંદર pandar
16 સોળ
17 સત્તર
18 અઢાર
19 ઓગણીસ
20 વીસ
25 પચીસ પચ્ચીસ
30 ત્રીસ
35 પાંત્રીસ
40 ચાલીસ
45 પિસ્તાલીસ
50 પચાસ
55 પંચાવન
60 સાઠ સાઈઠ
65 પાંસઠ
70 સિત્તેર sitter
75 પંચોતેર
80 એંસી
85 પંચ્યાસી
90 નેવું nevu
95 પંચાણું
100 સો
1.5 દોઢ
2.5 અઢી

Punjabi
1 ਇੱਕ ਇਕ ikk
2 ਦੋ
3 ਤਿੰਨ tinn
4 ਚਾਰ
5 ਪੰਜ panj
6 ਛੇ
7 ਸੱਤ satt
8 ਅੱਠ atth
9 ਨੌਂ ਨੌ
10 ਦਸ
11 ਗਿਆਰਾਂ
12 ਬਾਰਾਂ
13 ਤੇਰਾਂ
14 ਚੌਦਾਂ
15 ਪੰਦਰਾਂ
16 ਸੋਲਾਂ
17 ਸਤਾਰਾਂ
18 ਅਠਾਰਾਂ
19 ਉੱਨੀ
20 ਵੀਹ veeh
25 ਪੱਚੀ pachi
30 ਤੀਹ teeh
35 ਪੈਂਤੀ
40 ਚਾਲੀ chaali
45 ਪੰਤਾਲੀ ਪੈਂਤਾਲੀ
50 ਪੰਜਾਹ panjah
55 ਪਚਵੰਜਾ
60 ਸੱਠ satth
65 ਪੈਂਹਠ
70 ਸੱਤਰ
75 ਪਚੱਤਰ
80 ਅੱਸੀ
85 ਪਚਾਸੀ
90 ਨੱਬੇ
95 ਪਚਾਨਵੇਂ
100 ਸੌ
1.5 ਡੇਢ
2.5 ਢਾਈ

Tamil
1 ஒன்று ஒண்ணு ஒரு onnu
2 இரண்டு ரெண்டு rendu
3 மூன்று மூணு moonu
4 நான்கு நாலு naalu
5 ஐந்து அஞ்சு anju
6 ஆறு aaru
7 ஏழு ezhu
8 எட்டு ettu
9 ஒன்பது ஒம்பது ombathu onbadhu
10 பத்து pathu paththu
11 பதினொன்று பதினொண்ணு
12 பன்னிரண்டு பன்னெண்டு
13 பதிமூன்று பதிமூணு
14 பதினான்கு பதினாலு
15 பதினைந்து பதினஞ்சு padhinanju
16 பதினாறு
17 பதினேழு
18 பதினெட்டு
19 பத்தொன்பது
20 இருபது irubathu irubadhu
25 இருபத்தைந்து இருபத்தஞ்சு
30 முப்பது muppathu muppadhu
35 முப்பத்தைந்து முப்பத்தஞ்சு
40 நாற்பது narpathu naapathu
45 நாற்பத்தைந்து நாற்பத்தஞ்சு
50 ஐம்பது அம்பது aimbathu ambathu
55 ஐம்பத்தைந்து ஐம்பத்தஞ்சு
60 அறுபது arubathu arubadhu
65 அறுபத்தைந்து அறுபத்தஞ்சு
70 எழுபது ezhubathu ezhubadhu
75 எழுபத்தைந்து எழுபத்தஞ்சு
80 எண்பது enbathu enbadhu
85 எண்பத்தைந்து எண்பத்தஞ்சு
90 தொண்ணூறு thonnooru
95 தொண்ணூற்றைந்து தொண்ணூத்தஞ்சு
100 நூறு நூற்று nooru
1.5 ஒன்றரை
2.5 இரண்டரை ரெண்டரை
7.5 ஏழரை
12.5 பன்னிரண்டரை

Telugu
1 ఒకటి ఒక okati
2 రెండు
3 మూడు moodu mudu
4 నాలుగు naalugu nalugu
5 ఐదు అయిదు aidu
6 ఆరు
7 ఏడు edu
8 ఎనిమిది enimidi
9 తొమ్మిది tommidi thommidi
10 పది padi
11 పదకొండు padakondu
12 పన్నెండు pannendu
13 పదమూడు
14 పద్నాలుగు
15 పదిహేను padihenu
16 పదహారు
17 పదిహేడు
18 పద్దెనిమిది
19 పంతొమ్మిది
20 ఇరవై iravai
30 ముప్పై muppai
40 నలభై nalabhai
50 యాభై yabhai yaabhai
60 అరవై aravai
70 డెబ్బై debbai
80 ఎనభై enabhai
90 తొంభై tombhai
100 వంద నూట vanda
1.5 ఒకటిన్నర
2.5 రెండున్నర
7.5 ఏడున్నర
12.5 పన్నెండున్నర

Kannada
1 ಒಂದು ondu
2 ಎರಡು eradu
3 ಮೂರು mooru
4 ನಾಲ್ಕು naalku nalku
5 ಐದು
6 ಆರು
7 ಏಳು elu
8 ಎಂಟು entu
9 ಒಂಬತ್ತು ombattu
10 ಹತ್ತು hattu
11 ಹನ್ನೊಂದು
12 ಹನ್ನೆರಡು hanneradu
13 ಹದಿಮೂರು
14 ಹದಿನಾಲ್ಕು
15 ಹದಿನೈದು hadinaidu
16 ಹದಿನಾರು
17 ಹದಿನೇಳು
18 ಹದಿನೆಂಟು
19 ಹತ್ತೊಂಬತ್ತು
20 ಇಪ್ಪತ್ತು ippattu
25 ಇಪ್ಪತ್ತೈದು
30 ಮೂವತ್ತು moovattu muvattu
35 ಮೂವತ್ತೈದು
40 ನಲವತ್ತು nalavattu
45 ನಲವತ್ತೈದು
50 ಐವತ್ತು aivattu
55 ಐವತ್ತೈದು
60 ಅರವತ್ತು aravattu
65 ಅರವತ್ತೈದು
70 ಎಪ್ಪತ್ತು eppattu
75 ಎಪ್ಪತ್ತೈದು
80 ಎಂಬತ್ತು embattu
85 ಎಂಬತ್ತೈದು
90 ತೊಂಬತ್ತು tombattu
95 ತೊಂಬತ್ತೈದು
100 ನೂರು ನೂರ
1.5 ಒಂದೂವರೆ
2.5 ಎರಡೂವರೆ
7.5 ಏಳೂವರೆ
12.5 ಹನ್ನೆರಡೂವರೆ

Malayalam
1 ഒന്ന് ഒരു
2 രണ്ട് randu
3 മൂന്ന് moonnu
4 നാല്
5 അഞ്ച് anchu
6 ആറ്
7 ഏഴ്
8 എട്ട്
9 ഒമ്പത് ഒൻപത് ompathu
10 പത്ത്
11 പതിനൊന്ന്
12 പന്ത്രണ്ട് panthrandu
13 പതിമൂന്ന്
14 പതിനാല്
15 പതിനഞ്ച് pathinanchu
16 പതിനാറ്
17 പതിനേഴ്
18 പതിനെട്ട്
19 പത്തൊമ്പത് പത്തൊൻപത്
20 ഇരുപത് irupathu
25 ഇരുപത്തഞ്ച് ഇരുപത്തിയഞ്ച്
30 മുപ്പത്
35 മുപ്പത്തഞ്ച് മുപ്പത്തിയഞ്ച്
40 നാൽപത് നാൽപ്പത് നാല്പത് nalpathu
45 നാൽപത്തഞ്ച് നാൽപ്പത്തഞ്ച് നാൽപ്പത്തിയഞ്ച്
50 അമ്പത് അൻപത് ampathu
55 അമ്പത്തഞ്ച് അമ്പത്തിയഞ്ച്
60 അറുപത് arupathu
65 അറുപത്തഞ്ച് അറുപത്തിയഞ്ച്
70 എഴുപത് ezhupathu
75 എഴുപത്തഞ്ച് എഴുപത്തിയഞ്ച്
80 എൺപത് enpathu
85 എൺപത്തഞ്ച് എൺപത്തിയഞ്ച്
90 തൊണ്ണൂറ്
95 തൊണ്ണൂറ്റഞ്ച് തൊണ്ണൂറ്റിയഞ്ച്
100 നൂറ് നൂറ്റി
1.5 ഒന്നര
2.5 രണ്ടര
7.5 ഏഴര
12.5 പന്ത്രണ്ടര

Odia
1 ଏକ ଗୋଟିଏ ଗୋଟେ gotie
2 ଦୁଇ ଦୁଇଟି
3 ତିନି ତିନୋଟି tini
4 ଚାରି ଚାରୋଟି
5 ପାଞ୍ଚ ପାଞ୍ଚଟି
6 ଛଅ
7 ସାତ
8 ଆଠ
9 ନଅ
10 ଦଶ
11 ଏଗାର
12 ବାର
13 ତେର
14 ଚଉଦ
15 ପନ୍ଦର
16 ଷୋହଳ
17 ସତର
18 ଅଠର
19 ଊଣେଇଶ
20 କୋଡ଼ିଏ kodie
25 ପଚିଶ
30 ତିରିଶ
35 ପଇଁତିରିଶ
40 ଚାଳିଶ
45 ପଇଁଚାଳିଶ
50 ପଚାଶ pachasa
55 ପଞ୍ଚାବନ
60 ଷାଠିଏ sathie
65 ପଞ୍ଚଷଠି
70 ସତୁରି saturi
75 ପଞ୍ଚସ୍ତରି
80 ଅଶୀ
85 ପଞ୍ଚାଅଶୀ
90 ନବେ nabe
95 ପଞ୍ଚାନବେ
100 ଶହେ ଶହ ଏକଶହ sahe
1.5 ଦେଢ଼
2.5 ଅଢ଼େଇ
`;

/** [word, value] pairs. Exported so a test can catch a word with two values. */
export const NUMBER_WORDS: ReadonlyArray<readonly [string, number]> = WORDS.normalize("NFC")
  .split("\n")
  .filter((line) => /^\d/.test(line)) // skips the language names
  .flatMap((line) => {
    const [value, ...words] = line.split(" ");
    return words.map((word) => [word, Number(value)] as const);
  });
const VALUE_OF = new Map(NUMBER_WORDS);

/** "and a half" words that come first: "saadhe saat" is 7.5. */
const HALF = new Set("saadhe sadhe saade sade साढ़े साडे সাড়ে સાડા ਸਾਢੇ ସାଢ଼େ".normalize("NFC").split(" "));

/**
 * @param text the sentence, in any script
 * @returns every number that could be read from it, once per time it was said.
 *   "ek sau bees" gives 1, 100, 20 and 120. Extra readings are fine, because
 *   this only answers "was it said?"
 */
export function numbersSaid(text: string): number[] {
  const clean = toAsciiDigits(text.normalize("NFC").toLowerCase())
    // Invisible joiners only change how letters are drawn.
    .replace(/[\u200b-\u200d]/g, "");
  const found = (clean.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

  const words = clean.split(/[^\p{L}\p{M}]+/u).filter((word) => word && word !== "and");
  words.forEach((_, start) => {
    // Read on from each word, joining "sixty two" or "ek sau bees" as we go.
    let total = 0;
    for (const word of words.slice(start)) {
      const value = VALUE_OF.get(word);
      if (value === undefined) break;
      if (total === 0) total = value;
      else if (value === 100 && total < 10) total *= 100;
      else if (total % 100 === 0 && value < 100) total += value;
      else if (total % 10 === 0 && total % 100 >= 20 && value < 10) total += value;
      else break;
      found.push(total);
      if (HALF.has(words[start - 1] ?? "")) found.push(total + 0.5);
    }
  });
  return found;
}
