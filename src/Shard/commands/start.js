const BaseCommand = require('../BaseCommand');

module.exports = class StartCommand extends BaseCommand {
  constructor(client) {
    super(client, 'start');
  }

  async execute(msg) {
    const game = this.games[msg.channel.id];
    if (!game) {
      return "A game isn't running right now.";
    }

    if (game.queue.length > 1) {
      if (game.started) {return 'The game has already started!';}

      if (game.player.id !== msg.author.id) {
        return "Sorry, but you can't start a game you didn't create!";
      }
      await game.start();

      return game.embed(`The game has begun with ${game.queue.length} players using the **${game.ruleset.name}** ruleset! `
        + `The currently flipped card is: **${game.flipped.toString(true)}**.\n\nIt is now ${game.player.member.user.username}'s turn!`);
    }
    return "There aren't enough people to play!";
  }
};
