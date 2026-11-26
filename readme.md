# Playing Cards Discord Bot

A multiplayer Discord bot for playing shedding-style playing-card games (such as Crazy Eights, Switch, Mau Mau, and Classic Matching) with extensible rulesets.

## Features

- **Standard 52-card deck** (or **54 cards with 2 Jokers** when the chosen ruleset uses Jokers)
- **Selectable & extensible rulesets** (`cards rulesets` / `cards ruleset <name>`) configurable before starting each game
- **Channel & per-game rules** (`cards rules <key> <value>`)
- **Private hands via DM** + interactive **Hand** button on table embeds

## Built-in Rulesets

| ID | Name | Deck | Special Cards |
| --- | --- | --- | --- |
| `crazy_eights` | Crazy Eights (default) | 52 cards (No Jokers) | `8` = Wild (choose suit) |
| `switch` | Switch (UNO-Style) | 54 cards (2 Jokers) | `8` = Wild, `A` = Skip, `J` = Reverse, `2` = Draw 2 (stackable), `JOKER` = Wild Draw 4 |
| `mau_mau` | Mau Mau | 52 cards (No Jokers) | `J` = Wild, `7` = Draw 2 (stackable), `8` = Skip, `A` = Reverse |
| `classic` | Classic Matching | 52 cards (No Jokers) | None (pure suit/rank matching) |

To add a new ruleset, create a new `.js` file inside `src/rulesets/definitions/` (see existing files for the format).

## Commands

```
CARDS HELP - Shows available commands
CARDS JOIN - Joins (or creates) a game in the current channel
CARDS QUIT - Quits the game
CARDS START - Starts the game (game creator only)
CARDS TABLE - Shows everyone at the table
CARDS PLAY <suit> <rank> - Plays a card (e.g. cards play spades ace, cards play as, cards play h8 spades)
CARDS PICKUP (or DRAW) - Picks up a card
CARDS HAND - Checks your hand
CARDS RULESET [name] - Lists rulesets or selects one before the game starts
CARDS RULES [key] [value] - Checks or sets the game rules
```

You can run up to two commands in a single message separated by `&&`.

## Setup & Testing

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the automated test suite (no Discord token required):
   ```bash
   npm test
   ```
3. To run the bot against a real Discord server:
   - Copy `config.example.json` to `config.json` and fill in your Discord bot `token`.
   - Copy `config/config.example.json` to `config/config.json`.
   - Run database migrations:
     ```bash
     npm run sequelize db:migrate
     ```
   - Start the bot:
     ```bash
     node index.js
     ```
