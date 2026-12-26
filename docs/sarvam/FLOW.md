# How a sentence travels through Inko

- **Blue:** Sarvam does this step
- **Green:** our own code does it
- **Dashed grey:** planned, not built yet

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
    numbers --> llm["Sarvam 105B<br/>chooses one or more of six actions"]
    llm --> check{"Our checks:<br/>was it really said?"}
    check -- "Unclear or off topic" --> ask["Show a question<br/>for example: Which exercise?"]
    ask -. You answer .-> speak
    check -- "Weight or reps not said" --> drop["Remove that number"]
    check -- "All good" --> show["Show the action"]
    drop --> show
    show --> save[("App fills in and<br/>ticks the set")]
    save -.-> bulbul["Bulbul<br/>speaks the reply"]

    classDef sarvam fill:#dbe7ff,stroke:#2f5fd0,color:#10224f
    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    classDef planned fill:#f4f4f4,stroke:#888,color:#444,stroke-dasharray:5 5
    class saaras,llm sarvam
    class record,server,kind,numbers,check,drop,ask,show,save ours
    class bulbul planned
```

For what happens inside "Our checks", see [CHECKS.md](CHECKS.md).

If only the reps are missing, the app remembers that it asked, so you can answer
just "8". An answer to any other question is handled as a new sentence, so say the
whole set again.

## One sentence, step by step

| Step | Who | Result |
|---|---|---|
| 1. Speak | You | "Bench 60 kilo, 8 reps ho gaye" |
| 2. Hear | Saaras V4 | "Bench 60 kg, 8 reps हो गए।" |
| 3. Find numbers | Our code | 60, 8 |
| 4. Understand | Sarvam 105B | `log_sets`: flat barbell bench, 1 set, 8 reps, 60 kg |
| 5. Check | Our code | 60 and 8 were both said, so keep them |
| 6. Show | Page | "Add 1 set of Flat barbell bench, 60 kg, 8 reps" |
| 7. Save | Database | Not built yet |
| 8. Speak | Bulbul | Not built yet |

More detail: [Saaras](SAARAS.md), [Sarvam 105B](SARVAM_105B.md) and
[our checks](CHECKS.md).
