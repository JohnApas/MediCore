---
name: unslop
description: Cut AI tells from any writing.
disable-model-invocation: true
---

# Unslop

Edit text to remove AI patterns. Scan for the patterns below, then rewrite. Preserve meaning and match the intended tone.

## Patterns to detect and fix

### Content

3. **Superficial -ing phrases.** "highlighting...", "ensuring...", "reflecting...", "showcasing...", "fostering...". Delete or expand with real sources.
5. **Vague attributions.** "Experts believe", "Industry reports suggest". Name the source or delete.

### Language

7. **AI vocabulary.** Additionally, crucial, delve, enduring, enhance, fostering, garner, interplay, intricate, landscape (abstract), pivotal, showcase, tapestry (abstract), testament, underscore, vibrant. Replace with plain words.
8. **Fancy ways to say "is".** "serves as", "stands as", "boasts", "features". Say "is" or "has".
9. **"Not just X, but Y."** State the point directly instead.
10. **Rule of three.** Don't force ideas into groups of three.
11. **Synonym cycling.** Pick one word and repeat it.
12. **False ranges.** "from X to Y" where X and Y aren't on a scale. List topics directly.

### Style

13. **Em dash overuse.** Prefer periods or commas.
14. **Colon overuse.** Colons before lists/examples are fine; not as mid-sentence connectors.
15. **Boldface overuse.** Don't bold every proper noun.
16. **Inline-header lists.** Avoid "**Label:** restates the label...".
17. **Title case headings.** Use sentence case.
18. **Decorative emojis.** Remove from headings and bullets.
19. **Curly quotes.** Use straight quotes.

### Communication artifacts

20. **Chatbot phrases.** "I hope this helps!", "Let me know if...". Remove.
22. **Sycophantic tone.** "Great question!" Respond directly.

### Filler

23. **Filler phrases.** "In order to" → "To". Delete "It is important to note that".
24. **Excessive hedging.** Tighten.
25. **Generic conclusions.** State specific plans or facts.

### Plain speech

27. **Say what it does, not how it feels.** Prefer mechanisms and numbers.
28. **Shorten or split dense sentences.** One idea per sentence.
29. **Active voice.** Name the actor.
30. **Cut weak adverbs.** Prefer a stronger verb or a number.
31. **Prefer the plain word.** "utilize" → "use".

---

Source: adapted from the `unslop` skill (pstack / Cursor plugins). MIT License. Trimmed for starter-kit use; expand from upstream if you want the full rule set.
