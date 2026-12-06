# A turn is three requests, with the narration in plain text

The storyteller writes each turn in three requests to LM Studio:

1. **Judge:** a short JSON reply with the evaluation and where/when.
2. **Narrate:** the narration, in plain text.
3. **Wrap up:** a short JSON reply with the secret notes, suggested actions, tracked changes, events, and victory or defeat. It reads the narration just written.

We used to send one JSON reply with the narration inside it. LM Studio holds the model to the JSON structure, and there a straight `"` ends a string. Whenever a character spoke, the model's opening or closing quote ended the paragraph, so speech was cut off or lost its opening quote, and the model learned to avoid dialogue. Asking for single or curly quotes didn't stop it.

## Considered Options

- **Single quotes for speech, in one JSON reply.** A stray `"` still cuts the text, and turning `'` into proper quotes for display would also catch apostrophes.
- **Dialogue as structured items** (a speaker and their words). The structure is enforced, but separating "she says" from the speech makes the prose stiff.
- **Two requests** (narrate, then wrap up). This loses the step where the storyteller judges the action before writing, which is why the evaluation came first in the old reply.

## Consequences

- LM Studio no longer enforces the narration's paragraph count. The storyteller is asked for a range, and the app keeps whatever it writes.
- A turn costs two extra short requests.
