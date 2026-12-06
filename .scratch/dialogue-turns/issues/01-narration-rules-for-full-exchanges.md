# 01: Narration rules for full exchanges

**What to build:** Every world's built-in Narration rules make the storyteller carry a conversation through. The rules say:

- the player's action is always carried out
- other characters finish their side of a conversation: a full answer, a reaction and a follow-up
- the turn ends where it's clearly the player's move
- the storyteller never writes the player character's words or reply
- all speech goes in double quotes, opened and closed

The paragraph range becomes 3–10, or 4–10 on the opening turn, and the narration's reply format uses the same minimums until ticket 02 removes it.

Everything the Narration rules already say stays. They stay ahead of the world's Author style and instructions, and those can't override them. See the spec: `.scratch/dialogue-turns/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The Narration rules include the action, full-exchange, end-on-the-player's-move, no-player-reply and double-quote rules
- [x] The opening turn asks for 4–10 paragraphs, and later turns ask for 3–10
- [x] The narration's reply format has a minimum of 4 on the opening turn and 3 on later turns
- [x] Prompt tests cover the new rules and ranges through the public builders
- [x] Quality checks and the test suite pass
