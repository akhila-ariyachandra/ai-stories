# 04: Remember the viewed turn

**What to build:** Each playthrough remembers its **viewed turn**, so leaving the play screen or restarting the app brings the player back to the turn they were reading. The Library's Continue card says when they're partway back. See user stories 23–27, and the Playthrough detail contract, Playthrough store interface and Library card decisions in `.scratch/turn-view/spec.md`.

**Blocked by:** 01 (Green build and load from turn in the playthrough store), 02 (One turn per view with navigation)

**Status:** resolved

- [x] The store's set viewed turn saves the turn being read. Saving the current turn stores "follow the current turn". It does not change the Library's most-recently-played order.
- [x] The playthrough detail and the Library listing include the viewed turn. A saved turn past the current turn reads back as following the current turn.
- [x] Taking a turn clears the saved viewed turn, so the new current turn comes into view.
- [x] The play screen opens on the saved viewed turn. Navigating updates the screen immediately and saves in the background.
- [x] The Continue card shows "Reading turn X of N" when a viewed turn is saved, and just the turn number otherwise.
- [x] Store tests cover saving, the current-turn case, clamping, the unchanged Library order, and clearing on a new turn (with the model step stubbed, or the save path tested on its own). Play-screen tests cover opening on a saved turn and saving on navigation.
- [x] Quality checks pass.

## Comments

Resolved on the `turn-view` integration branch by commit a7f818f. Code-review fixes landed in 198d1f9.
