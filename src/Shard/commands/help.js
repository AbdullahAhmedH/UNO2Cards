const BaseCommand = require('../BaseCommand');

module.exports = class HelpCommand extends BaseCommand {
  constructor(client) {
    super(client, 'help');
  }

  execute() {
    const prefix = this.client.prefix.toUpperCase();

    return `:spades: **__Playing Cards Commands__** :hearts:\n
**${prefix} HELP** - Shows this message!
**${prefix} SUPPORT** - Gets a link to my support guild!
**${prefix} JOIN** - Joins (or creates) a game in the current channel!
**${prefix} QUIT** - Quits the game! Party pooper.
**${prefix} START** - Starts the game! Can only be used by the player who joined first.
**${prefix} TABLE** - Shows everyone at the table.
**${prefix} PLAY <suit> <rank>** - Plays a card (e.g. \`${this.client.prefix} play spades ace\`, \`${this.client.prefix} play as\`).
**${prefix} PICKUP** - Picks up a card!
**${prefix} HAND** - Checks your hand!
**${prefix} RULESET [name]** - Lists available rulesets or selects one before the game starts!
**${prefix} RULES** - Checks or sets the game rules!

You can execute up to two commands in a single message by separating them with \`&&\`!`;
  }
};
