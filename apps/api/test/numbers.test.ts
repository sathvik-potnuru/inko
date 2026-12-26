import { describe, expect, it } from "vitest";
import { NUMBER_WORDS, numbersSaid } from "../src/actions/numbers";

describe("number words", () => {
  it("never gives one word two values", () => {
    const seen = new Map<string, number>();
    const clash = NUMBER_WORDS.filter(([word, value]) => {
      const before = seen.get(word);
      seen.set(word, value);
      return before !== undefined && before !== value;
    });
    expect(clash).toEqual([]);
  });

  it("leaves out words that mean something else elsewhere", () => {
    const words = new Set(NUMBER_WORDS.map(([word]) => word));
    for (const word of ["be", "so", "don", "तेरा"]) expect(words.has(word)).toBe(false);
  });

  it.each([
    ["Hindi", "बेंच साठ किलो आठ reps"],
    ["Marathi", "बेंच साठ किलो आठ वेळा"],
    ["Bengali", "বেঞ্চ ষাট কেজি আট"],
    ["Gujarati", "બેન્ચ સાઠ કિલો આઠ"],
    ["Punjabi", "ਬੈਂਚ ਸੱਠ ਕਿਲੋ ਅੱਠ"],
    ["Tamil", "பெஞ்ச் அறுபது கிலோ எட்டு"],
    ["Telugu", "బెంచ్ అరవై కిలో ఎనిమిది"],
    ["Kannada", "ಬೆಂಚ್ ಅರವತ್ತು ಕಿಲೋ ಎಂಟು"],
    ["Malayalam", "ബെഞ്ച് അറുപത് കിലോ എട്ട്"],
    ["Odia", "ବେଞ୍ଚ ଷାଠିଏ କିଲୋ ଆଠ"],
    ["Tamil in English letters", "bench arubadhu kilo ettu reps"],
    ["Telugu in English letters", "bench aravai kilo enimidi reps"],
  ])("hears 60 and 8 in %s", (_, sentence) => {
    expect(numbersSaid(sentence)).toEqual([60, 8]);
  });

  it.each([
    ["saadhe saat kilo", 7.5],
    ["साढ़े बारह किलो", 12.5],
    ["সাড়ে সাত কেজি", 7.5],
    ["ఏడున్నర కిలోలు", 7.5],
    ["அறுபத்தஞ்சு கிலோ", 65],
    ["ఇరవై ఐదు కిలోలు", 25],
    ["నూట ఇరవై కిలోలు", 120],
    ["ನೂರ ಇಪ್ಪತ್ತು ಕೆಜಿ", 120],
    ["একশো কুড়ি কেজি", 120],
  ])("hears %s", (sentence, value) => {
    expect(numbersSaid(sentence)).toContain(value);
  });

  it("does not hear numbers that weren't said", () => {
    expect(numbersSaid("so don't be late, bench ho gaya")).toEqual([]);
  });
});
