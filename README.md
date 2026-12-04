# Color Code Puzzle

A dependency-free Mastermind-style browser game with two independent campaigns.

- Simple mode: positional feedback under each color.
- Advanced mode: aggregate feedback only.
- Each password contains four distinct colors from a six-color palette.
- Levels 1–5 have eight attempts, 6–10 have seven, and 11 onward have six.
- Solve a level to unlock the next; retrying generates a new password at the same level.
- Both campaigns, including the current draft and secret, persist in localStorage. Existing v2 saves migrate into level 1 of their original mode.
- Progress is local to the browser and is not synchronized between devices.

## Development

```sh
npm test
npm start
```

`game.js` contains the scoring and password-generation rules; `campaign.js` manages campaign state and persistence; `index.js` renders the UI.
