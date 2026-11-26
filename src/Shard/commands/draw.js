const BaseCommand = require('../BaseCommand');

module.exports = class DrawCommand extends BaseCommand {
  constructor(client) {
    super(client, 'draw', {
      aliases: ['pickup', 'd'],
    });
  }

  async execute(msg) {
    const game = this.games[msg.channel.id];
    const prefix = this.client.prefix;
    if (!game) {
      return `Sorry, but a game hasn't been created yet! Do \`${prefix} join\` to create one.`;
    }
    if (!game.started) {
      return "Sorry, but the game hasn't been started yet!";
    }
    if (game.player.id !== msg.author.id) {
      return `It's not your turn yet! It's currently ${game.player.member.user.username}'s turn.`;
    }

    if (game.rules.MUST_PLAY === true) {
      for (const card of game.player.hand) {
        if (game.canPlay(card)) {
          return 'Sorry, you have to play a card if you\'re able!';
        }
      }
    }

    const [card] = await game.deal(game.player, 1);
    if (card && game.rules.DRAW_AUTOPLAY === true && game.canPlay(card)) {
      return await this.client.getCommand('play').execute(msg, [card.shortName], '', true);
    }

    const player = game.player;
    await game.next();
    return game.embed(`${player.member.user.username} ${card ? 'picked up a card' : 'could not pick up a card (deck is empty)'}.

A **${game.flipped.toString(true)}** was played last.

It is now ${game.player.member.user.username}'s turn!`);
  }
};
