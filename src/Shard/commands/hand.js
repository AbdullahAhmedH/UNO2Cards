const BaseCommand = require('../BaseCommand');

module.exports = class HandCommand extends BaseCommand {
  constructor(client) {
    super(client, 'hand');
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

    const player = game.players[msg.author.id];
    if (!player) {
      return 'Sorry, but you are not a part of this game!';
    }
    await player.sendHand();
    return 'You got it! I\'ve DMed you your hand.';
  }

  async interact(interaction) {
    const game = this.games[interaction.channel.id];
    const prefix = this.client.prefix;
    if (!game) {
      return `Sorry, but a game hasn't been created yet! Do \`${prefix} join\` to create one.`;
    }
    if (!game.started) {
      return "Sorry, but the game hasn't been started yet!";
    }

    const player = game.players[interaction.member.id];
    if (!player) {
      return 'Sorry, but you are not a part of this game!';
    }

    return player.getHand();
  }
};
