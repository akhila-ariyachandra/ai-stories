# 05: Sidebar as of the viewed turn

**What to build:** The sidebar shows the playthrough as it stood after the **viewed turn** (health, tracked items, known characters, summary), so the player can see what their character had at that point. In storyteller mode, tracked values can be edited only on the **current turn**. See user stories 33–34, and the Playthrough detail contract and Sidebar decisions in `.scratch/turn-view/spec.md`.

**Blocked by:** 02 (One turn per view with navigation)

**Status:** ready-for-agent

- [ ] The playthrough detail includes each turn's state snapshot.
- [ ] The sidebar reads from the viewed turn's snapshot, or from the starting state before turn 1.
- [ ] On earlier turns, tracked values are shown read-only even in storyteller mode. On the current turn they stay editable.
- [ ] The agent-driven play-screen test covers values changing as the viewed turn changes, and read-only versus editable values in storyteller mode.
- [ ] Quality checks pass.
