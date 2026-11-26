const BaseCommand = require('../BaseCommand');
const { formatRulesetList, getRuleset, } = require('../../rulesets');

module.exports = class RulesetCommand extends BaseCommand {
  constructor(client) {
    super(client, 'ruleset', {
      aliases: ['rulesets', 'mode', 'modes'],
    });
  }

  execute(msg, words) {
    const game = this.games[msg.channel.id];
    const prefix = this.client.prefix;

    if (!game) {
      return `No game is running. Do \`${prefix} join\` first, then use \`${prefix} ruleset <name>\` to pick a ruleset before starting.`;
    }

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
};
