/**
 * Finds the numbers a person actually said.
 *
 * check.ts uses this to stop the model from inventing a weight. Saaras usually
 * writes digits, but typed text and some speech have words like "saath".
 *
 * The word list covers English and Hindi. A number word we don't know is
 * treated as "not said", so Inko asks for it. That is slower but never wrong.
 */
const WORDS = `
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
`;

const VALUE_OF = new Map(
  WORDS.trim()
    .normalize("NFC")
    .split("\n")
    .flatMap((line) => {
      const [value, ...words] = line.split(" ");
      return words.map((word): [string, number] => [word, Number(value)]);
    }),
);

/**
 * Turns digits from any Indian script into 0-9, for example "६०" into "60".
 * In Unicode, the zero of each of these scripts sits at a position ending in 6.
 */
function toAsciiDigits(text: string): string {
  return text.replace(/[\u0966-\u0d6f]/g, (char) =>
    /\p{Nd}/u.test(char) ? String((char.charCodeAt(0) - 6) % 16) : char,
  );
}

/**
 * @param text the sentence, in any script
 * @returns every number that could be read from it, once per time it was said.
 *   "ek sau bees" gives 1, 100, 20 and 120. Extra readings are fine, because
 *   this only answers "was it said?"
 */
export function numbersSaid(text: string): number[] {
  const clean = toAsciiDigits(text.normalize("NFC").toLowerCase())
    // Saaras sometimes writes "fortyfive" as one word.
    .replace(/(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?=\p{L})/gu, "$1 ");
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
    }
  });
  return found;
}
