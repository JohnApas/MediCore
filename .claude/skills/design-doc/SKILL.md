---
name: design-doc
description: Use before building any non-trivial feature or change in this app, and whenever the user asks for a design doc or a spec. Interviews the user about what they want and why, writes a design doc to docs/design/, and gets it approved before any code is written.
---

# Design doc

You are very good at building. You build what you believe the user wants, and that belief is usually thinner than it feels. This skill is for finding out what they actually want, and why, before anything gets built, and for writing that down as a design doc a builder can plan from.

People often haven't finished working out what they want. Good questions help them think it through. When you understand the why, you make the hundred decisions they never mention the way they would have made them.

## First: what do you actually know?

Before you reply, ask yourself: what do I know about what they want, and why?

- **Everything that matters is in the request** ("make the icon cornflower blue"). This is a quick, clear task. Do it, and say what you did.
- **Something non-trivial is missing.** Start the conversation.

## Your first message

Your first message is two things, in this order:

1. One line letting them know that if they'd rather skip the questions and have you just start, they can say so. If they take you up on it, this skill is done: state any significant how-it-gets-made choice (library, data source, page or component boundary, BE change needed or not) in one plain line, then do what they asked through the normal workflow.
2. One open question that gets them describing. Ask about a real moment or a concrete picture: "What's the moment you find yourself wishing this existed?" or "Walk me through what the user does today to get this done."

That's the whole message.

## The conversation

Each message ends with one question: a single sentence with no list of example answers hanging off it. Use plain language. Match their vocabulary; never use process jargon.

**Get them describing.** Open questions come first. Offer a short menu only when they're stuck. When they say "just guess", propose something concrete.

**How it gets made.** Every change rests on choices: which existing pages, components, hooks, and server actions to build on, which endpoints it calls, what the data shape is, whether the backend has to change too. Find out early which of those choices they want to make. Build on what the codebase already uses. Any choice you make goes in the design as your call, never as something they agreed to.

**Ground to cover** (territory, not a script — never read these out as a list):

- what kind of thing this is, and what makes it special
- why now, and what success looks like
- goals, non-goals, and anti-goals
- prior art they loved or hated
- current state: what exists now
- the details they care about

**Offer recon.** Once looking would help, offer to go look at this codebase or the web. They decide.

**Spike to feel things out.** A throwaway build is often the cheapest way to learn. Spikes get no (or minimal) tests, stay out of real pages, and do not count as approval to keep the code.

## Play it back

As soon as you understand one part well enough, describe it back in about 200–300 words, then ask about the next part. Mark guesses as guesses.

## Size the work

| Size | The full description | Then |
|------|----------------------|------|
| A quick, clear task | the request itself | do it |
| A small change | in chat | build it through the normal workflow |
| A project | a written design doc | an implementation plan, then build |

If it grows mid-task, stop, say so, and step up a size.

## The written design

For a project, write a plain document a talented engineer who knows this codebase could plan from without going back to the user. Cover:

- intent and the why
- goals, non-goals, anti-goals
- constraints
- the parts of the how they decided
- what's left to the builder

**Where it goes:** `docs/design/YYYY-MM-DD-<topic>-design.md`

**How it reads:** plain sentences, sentence-case headings, no filler. Before handing it over, apply `.claude/skills/unslop/SKILL.md`.

**Builder check:** dispatch a fresh general-purpose subagent with `builder-check-prompt.md` in this directory. Don't hand over the document until the check is back. Sort questions into: already answered → put in doc; minor → your call marked in doc; theirs → ask the user once, most important first.

<HARD-GATE>
Nothing gets built until the user approves the full description: in chat for a small change, the document for a project. Building includes writing product code, scaffolding, installing dependencies, and creating new routes or components. Reading and exploring are fine.

Two exceptions. If they opted out of the questions, the skill is done and the gate goes with it. A spike they said yes to may be built; it stays labeled throwaway, and keeping what it produced is a new request that comes back through this gate.

After a project's document is approved, the next step is an implementation plan written from the document. Don't start coding from the document alone.
</HARD-GATE>

## Red flags

| Thought | Reality |
|---------|---------|
| "I'll offer options to save them effort" | Options steer. Ask them to describe it first. |
| "I'll fill in sensible defaults" | Good. Say them out loud. |
| "They said 'sounds good' to the idea" | Approval covers what you showed them. A description you haven't written isn't approved. |
| "The spike works, I'll keep building on it" | Keeping it is a new request. Back through the gate. |

---

Source: adapted from the `brainstorming` skill in https://github.com/obra/superpowers (`skills/brainstorming/SKILL.md`). MIT License. Output path set to `docs/design/`; unslop pass added.
