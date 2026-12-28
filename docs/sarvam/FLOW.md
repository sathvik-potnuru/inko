# How a sentence travels through Inko

- **Blue:** Sarvam does this step
- **Green:** our own code does it

## 1. From Saaras to Sarvam 105B

```mermaid
flowchart TD
    clip([Voice clip]) --> saaras["Saaras V4<br/>speech to text"]
    saaras --> heard{Any words?}
    heard -- No --> nospeech["Show: No speech heard"]
    heard -- Yes --> text["Bench 60 kg, 8 reps"]
    text --> numbers["Our code finds the numbers<br/>60 and 8"]
    numbers --> llm["Sarvam 105B<br/>chooses an action"]
    llm --> format{Correct format?}
    format -- "No, first time" --> llm
    format -- "No, second time" --> unclear["Show: Samajh nahi aaya"]
    format -- Yes --> action(["log_sets<br/>bench, 1 set, 60 kg, 8 reps"])

    classDef sarvam fill:#dbe7ff,stroke:#2f5fd0,color:#10224f
    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    class saaras,llm sarvam
    class numbers,heard,format ours
```

## 2. The complete flow

```mermaid
flowchart TD
    speak([You speak]) --> record["Page records the clip"]
    type([You type]) --> server
    record --> server["Inko server<br/>checks the request, adds the secret key"]
    server --> kind{Voice or text?}
    kind -- Voice --> saaras["Saaras V4<br/>speech to text"]
    kind -- Text --> numbers
    saaras --> numbers["Find the numbers in the sentence"]
    numbers -- "Only skip rest, next exercise…" --> control["App changes the rest timer<br/>or the page"]
    control --> bulbul
    numbers --> llm["Sarvam 105B<br/>chooses one or more of six actions"]
    llm --> check{"Our checks:<br/>was it really said?"}
    check -- "Unclear or off topic" --> ask["Show a question<br/>for example: Which exercise?"]
    ask -. You answer .-> speak
    check -- "Weight or reps not said" --> drop["Remove that number"]
    check -- "All good" --> prism{"Sarvam Prism:<br/>is this what was meant?"}
    drop --> prism
    prism -- "Doubtful" --> ask
    prism -- "Yes, or turned off" --> show["Show the action"]
    show --> save[("App fills in and<br/>ticks the set")]
    save --> bulbul["Bulbul V4 Flash<br/>speaks the reply"]

    classDef sarvam fill:#dbe7ff,stroke:#2f5fd0,color:#10224f
    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    class saaras,llm,prism,bulbul sarvam
    class record,server,kind,numbers,control,check,drop,ask,show,save ours
```

Commands about the rest timer or the page, such as "skip rest" and "next exercise", never
reach 105B. Our own rules read them (`apps/api/src/actions/control.ts`), but not when it
also has a set, an exercise, a "don't" or a question in it. "Next exercise, squat 80 kilo 5 reps" still goes to 105B.

"No, incline bench" and "not this exercise" take a small detour. If the sentence has a word
such as "no", "wrong" or "change" in any of our languages, 105B first gets one small question
of its own: was the last exercise wrong, and which one is right
(`apps/api/src/sarvam/wrongExercise.ts`)? If it was, the app moves the set. If not, the
sentence goes on as usual.

For what happens inside "Our checks", see [CHECKS.md](CHECKS.md). For the second opinion,
see [PRISM.md](PRISM.md).

If only the reps are missing, the app remembers that it asked, so you can answer
just "8". After "not this exercise", you can answer with just the name. An answer to any other question is handled as a new sentence, so say the
whole set again.

## One sentence, step by step

| Step | Who | Result |
|---|---|---|
| 1. Speak | You | "Bench 60 kilo, 8 reps ho gaye" |
| 2. Hear | Saaras V4 | "Bench 60 kg, 8 reps हो गए।" |
| 3. Find numbers | Our code | 60, 8 |
| 4. Understand | Sarvam 105B | `log_sets`: flat barbell bench, 1 set, 8 reps, 60 kg |
| 5. Check | Our code | 60 and 8 were both said, so keep them |
| 6. Double-check | Sarvam Prism | Scores it 0.78, so it goes through |
| 7. Show | Page | "Add 1 set of Flat barbell bench, 60 kg, 8 reps" |
| 8. Save | The app | Fills in and ticks the set on the phone |
| 9. Speak | Bulbul V4 Flash | "Flat barbell bench, 60 किलो, 8 reps. Set 1." |

More detail: [Saaras](SAARAS.md), [Sarvam 105B](SARVAM_105B.md), [our checks](CHECKS.md)
and [Prism](PRISM.md).
