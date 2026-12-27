/**
 * The words for numbers in the languages people speak to Inko, and what each means.
 *
 * Each line is a value and its spellings. English builds the rest ("sixty two") in
 * numbers.ts. Hindi can't: every number up to 100 has its own word. Telugu, Tamil and
 * Kannada join a ten and a unit into one word, so `joined` below makes those.
 *
 * Malayalam, Marathi, Bengali, Gujarati, Punjabi and Odia words aren't here yet.
 * Their digits are read, because numbers.ts knows the digits of every Indian script.
 */
const ENGLISH = `
1 one single सिंगल సింగిల్ சிங்கிள் ಸಿಂಗಲ್
2 two
3 three
4 four
5 five
6 six
7 seven
8 eight
9 nine
10 ten
11 eleven
12 twelve
13 thirteen
14 fourteen
15 fifteen
16 sixteen
17 seventeen
18 eighteen
19 nineteen
20 twenty
30 thirty
40 forty
50 fifty
60 sixty
70 seventy
80 eighty
90 ninety
100 hundred
`;

const HINDI = `
1 ek एक
2 do दो
3 teen तीन
4 char chaar चार
5 paanch panch पांच पाँच
6 chhe che chhah छह छः छे
7 saat सात
8 aath आठ
9 nau नौ
10 das दस
11 gyarah ग्यारह
12 barah baarah बारह
13 terah तेरह
14 chaudah चौदह
15 pandrah पंद्रह पन्द्रह
16 solah सोलह
17 satrah सत्रह
18 atharah अठारह
19 unnees उन्नीस
20 bees बीस
21 ikkis इक्कीस
22 baees bais बाईस बाइस
23 teis तेईस तेइस
24 chaubis चौबीस
25 pachees pachis पच्चीस
26 chhabbis छब्बीस
27 sattais सत्ताईस सत्ताइस
28 atthais अट्ठाईस अट्ठाइस अठाईस
29 untis उनतीस
30 tees तीस
31 ikattis इकतीस इकत्तीस
32 battis बत्तीस
33 taintis तैंतीस
34 chauntis चौंतीस
35 paintees पैंतीस
36 chhattis छत्तीस
37 saintis सैंतीस
38 adtis अड़तीस
39 untalis उनतालीस
40 chalis chaalis चालीस
41 iktalis इकतालीस
42 bayalis बयालीस
43 taintalis तैंतालीस
44 chauvalis चवालीस चौवालीस
45 paintalis पैंतालीस
46 chhiyalis छियालीस
47 saintalis सैंतालीस
48 adtalis अड़तालीस
49 unchas उनचास
50 pachas pachaas पचास
51 ikyavan इक्यावन
52 bavan बावन
53 tirpan तिरपन तिरेपन
54 chauvan चौवन
55 pachpan पचपन
56 chhappan छप्पन
57 sattavan सत्तावन
58 atthavan अट्ठावन अठावन
59 unsath उनसठ
60 saath sath साठ
61 iksath इकसठ
62 basath बासठ
63 tirsath तिरसठ
64 chaunsath चौंसठ
65 painsath पैंसठ
66 chhiyasath छियासठ
67 sadsath सड़सठ
68 adsath अड़सठ
69 unhattar उनहत्तर
70 sattar सत्तर
71 ikhattar इकहत्तर
72 bahattar बहत्तर
73 tihattar तिहत्तर
74 chauhattar चौहत्तर
75 pachattar पचहत्तर
76 chhihattar छिहत्तर
77 satahattar सतहत्तर
78 athahattar अठहत्तर
79 unasi उनासी उन्यासी
80 assi अस्सी
81 ikyasi इक्यासी
82 bayasi बयासी
83 tirasi तिरासी
84 chaurasi चौरासी
85 pachasi पचासी
86 chhiyasi छियासी
87 sattasi सत्तासी सतासी
88 athasi अट्ठासी अठासी
89 navasi नवासी
90 nabbe नब्बे
91 ikyanve इक्यानवे
92 banve बानवे
93 tiranve तिरानवे
94 chauranve चौरानवे
95 pachanve पचानवे पंचानवे
96 chhiyanve छियानवे
97 sattanve सत्तानवे
98 atthanve अट्ठानवे अठानवे
99 ninyanve निन्यानवे
100 sau सौ
1.5 dedh डेढ़
2.5 dhai ढाई
`;

const TELUGU = `
1 ఒకటి ఒక
2 రెండు
3 మూడు
4 నాలుగు
5 ఐదు అయిదు
6 ఆరు
7 ఏడు
8 ఎనిమిది
9 తొమ్మిది
10 పది
11 పదకొండు
12 పన్నెండు
13 పదమూడు
14 పద్నాలుగు పధ్నాలుగు
15 పదిహేను
16 పదహారు
17 పదిహేడు
18 పద్దెనిమిది
19 పంతొమ్మిది పందొమ్మిది
20 ఇరవై
30 ముప్పై
40 నలభై
50 యాభై
60 అరవై
70 డెబ్బై
80 ఎనభై
90 తొంభై
100 వంద నూట
`;

const TAMIL = `
1 ஒன்று ஒண்ணு ஒரு
2 இரண்டு ரெண்டு
3 மூன்று மூணு
4 நான்கு நாலு
5 ஐந்து அஞ்சு
6 ஆறு
7 ஏழு
8 எட்டு
9 ஒன்பது ஒம்பது
10 பத்து
11 பதினொன்று பதினொண்ணு
12 பன்னிரண்டு பன்னெண்டு
13 பதிமூன்று பதிமூணு
14 பதினான்கு பதினாலு
15 பதினைந்து பதினஞ்சு
16 பதினாறு
17 பதினேழு
18 பதினெட்டு
19 பத்தொன்பது பத்தொம்பது
20 இருபது இருபத்தி இருபத்து
30 முப்பது முப்பத்தி முப்பத்து
40 நாற்பது நாற்பத்தி நாற்பத்து
50 ஐம்பது அம்பது ஐம்பத்தி ஐம்பத்து
60 அறுபது அறுபத்தி அறுபத்து
70 எழுபது எழுபத்தி எழுபத்து
80 எண்பது எண்பத்தி எண்பத்து
90 தொண்ணூறு தொண்ணூற்றி தொண்ணூற்று
100 நூறு நூற்றி நூற்று
`;

const KANNADA = `
1 ಒಂದು
2 ಎರಡು
3 ಮೂರು
4 ನಾಲ್ಕು
5 ಐದು
6 ಆರು
7 ಏಳು
8 ಎಂಟು
9 ಒಂಬತ್ತು
10 ಹತ್ತು
11 ಹನ್ನೊಂದು
12 ಹನ್ನೆರಡು
13 ಹದಿಮೂರು
14 ಹದಿನಾಲ್ಕು
15 ಹದಿನೈದು
16 ಹದಿನಾರು
17 ಹದಿನೇಳು
18 ಹದಿನೆಂಟು
19 ಹತ್ತೊಂಬತ್ತು
20 ಇಪ್ಪತ್ತು
30 ಮೂವತ್ತು
40 ನಲವತ್ತು ನಲ್ವತ್ತು
50 ಐವತ್ತು
60 ಅರವತ್ತು
70 ಎಪ್ಪತ್ತು
80 ಎಂಬತ್ತು ಎಂಭತ್ತು
90 ತೊಂಬತ್ತು ತೊಂಭತ್ತು
100 ನೂರು ನೂರ
`;

type Entry = readonly [word: string, value: number];

const read = (lines: string): Entry[] =>
  lines
    .trim()
    .normalize("NFC")
    .split("\n")
    .flatMap((line) => {
      const [value, ...words] = line.split(" ");
      return words.map((word): Entry => [word, Number(value)]);
    });

/** A vowel at the start of a word, and the sign it becomes when joined to a letter before it. */
const SIGNS: Record<string, string> = {
  அ: "", ஆ: "ா", இ: "ி", ஈ: "ீ", உ: "ு", ஊ: "ூ", எ: "ெ", ஏ: "ே", ஐ: "ை", ஒ: "ொ", ஓ: "ோ",
  ಅ: "", ಆ: "ಾ", ಇ: "ಿ", ಈ: "ೀ", ಉ: "ು", ಊ: "ೂ", ಎ: "ೆ", ಏ: "ೇ", ಐ: "ೈ", ಒ: "ೊ", ಓ: "ೋ",
};

/**
 * Makes the words that join a ten and a unit, such as "அறுபத்தைந்து" (65).
 *
 * @param entries every number word of one language
 * @param ending the end of a ten that joins, such as "த்து". Other tens are left alone
 * @param links what can stand between the ten and a unit that starts with a consonant
 */
function joined(entries: Entry[], ending: string, links: readonly string[]): Entry[] {
  const tens = entries.filter(([word, value]) => value >= 20 && value < 100 && word.endsWith(ending));
  const units = entries.filter(([, value]) => value < 10);
  return tens.flatMap(([ten, tenValue]) => {
    const stem = ten.slice(0, -1);
    return units.flatMap(([unit, unitValue]) => {
      const sign = SIGNS[unit[0]!];
      const words = sign === undefined ? links.map((link) => stem + link + unit) : [stem + sign + unit.slice(1)];
      return words.map((word): Entry => [word.normalize("NFC"), tenValue + unitValue]);
    });
  });
}

/** Adds "and a half" to the words of a language that writes it as an ending: "పన్నెండున్నర" is 12.5. */
const halves = (entries: Entry[], cut: number, ending: string): Entry[] =>
  entries.map(([word, value]) => [(cut ? word.slice(0, -cut) : word) + ending, value + 0.5]);

const telugu = read(TELUGU);
const tamil = read(TAMIL);
const kannada = read(KANNADA);

/** What each number word means. English words are lower case. */
export const VALUE_OF: ReadonlyMap<string, number> = new Map([
  ...halves(telugu, 0, "న్నర"),
  ...halves(tamil, 1, "ரை"),
  ...halves(kannada, 1, "ೂವರೆ"),
  ...joined(tamil, "த்து", ["ி"]),
  ...joined(kannada, "ತ್ತು", ["", "ು"]),
  ...telugu,
  ...tamil,
  ...kannada,
  ...read(ENGLISH),
  ...read(HINDI),
]);

/** "and a half" after a number. The Hindi and Telugu words are how people write the English one. */
export const HALF: ReadonlySet<string> = new Set(["half", "हाफ", "హాఫ్"]);
/** Before a number, these add a half: "saadhe barah" is 12.5. */
export const HALF_MORE: ReadonlySet<string> = new Set(["saadhe", "sadhe", "saade", "साढ़े", "साढे"].map((w) => w.normalize("NFC")));
export const POINT: ReadonlySet<string> = new Set(["point", "पॉइंट", "प्वाइंट", "దశాంశం", "పాయింట్", "பாயிண்ட்", "ಪಾಯಿಂಟ್"].map((w) => w.normalize("NFC")));
/** "Single leg" and "single arm" are part of an exercise's name, not a count. */
export const SIDES: ReadonlySet<string> = new Set(["arm", "leg", "hand", "side"]);
