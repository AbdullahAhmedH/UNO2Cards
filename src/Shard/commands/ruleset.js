const BaseCommand = require('../BaseCommand');
const Game = require('../../Structures/Game');
const { formatRulesetList, getRuleset, } = require('../../rulesets');

module.exports = class RulesetCommand extends BaseCommand {
  constructor(client) {
    super(client, 'ruleset', {
      aliases: ['rulesets', 'mode', 'modes'],
    });
  }

  async execute(msg, words) {
    const game = this.games[msg.channel.id];
    const prefix = this.client.prefix;

    if (game) {
      if (words.length === 0) {
        return formatRulesetList(game.rules.RULESET, prefix);
      }
      if (game.started) {
        return 'The game has already started, so you can\'t change the ruleset.';
      }
      if (game.queue[0].id !== msg.author.id) {
        return 'You didn\'t create this game, so you can\'t change the ruleset.';
      }
      const res = game.setRule(['RULESET', words[0]]);
      if (res !== true) {
        return `Nothing has changed: ${res}`;
      }
      const active = getRuleset(game.rules.RULESET);
      return `Ruleset set to **${active.name}** (\`${active.id}\`)! `
        + `Jokers: **${active.useJokers ? `Yes (${active.jokerCount} per deck)` : 'No'}**.`;
    }

    const channel = (await this.client.db.channel.findOrCreate({
      where: {
        id: msg.channel.id,
      },
    }))[0];
    const tempGame = new Game(this.client, msg.channel);
    await tempGame.init();

    if (words.length === 0) {
      return formatRulesetList(tempGame.rules.RULESET, prefix);
    }

    const perms = msg.channel.permissionsOf(msg.author.id);
    if (!perms.has('manageMessages')) {
      return 'You do not have manage messages, so you cannot set global rulesets.';
    }

    const res = tempGame.setRule(['RULESET', words[0]]);
    if (res !== true) {
      return `Nothing has changed: ${res}`;
    }
    await channel.update({
      rules: tempGame.rules,
    });
    const active = getRuleset(tempGame.rules.RULESET);
    return `Default channel ruleset updated to **${active.name}** (\`${active.id}\`)!`;
  }
};
