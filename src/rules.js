const { defaultRulesetId, } = require('./rulesets');

module.exports = {};

module.exports.rules = {
  RULESET: {
    desc: 'The playing-card ruleset to use (determines special card effects and whether Jokers are included).',
    value: defaultRulesetId,
    name: 'Ruleset',
    type: 'ruleset',
  },
  DECKS: {
    desc: 'The number of decks to use.',
    value: 1,
    name: 'Decks',
    type: 'integer',
    max: 8,
    min: 1,
  },
  INITIAL_CARDS: {
    desc: 'How many cards to pick up at the beginning.',
    value: 7,
    name: 'Initial Cards',
    type: 'integer',
    min: 1,
    max: 5000,
  },
  DRAW_SKIP: {
    desc: 'Whether draw cards (e.g. Draw 2, Wild Draw 4) should also skip the next person\'s turn.',
    value: true,
    name: 'Draws Skip',
    type: 'boolean',
  },
  REVERSE_SKIP: {
    desc: 'Whether reverse cards skip turns when there\'s only two players left.',
    value: true,
    name: 'Reverses Skip',
    type: 'boolean',
  },
  MUST_PLAY: {
    desc: 'Whether someone must play a card if they are able to.',
    value: false,
    name: 'Must Play',
    type: 'boolean',
  },
  DRAW_AUTOPLAY: {
    desc: 'Automatically plays a card after drawing, if possible. If a wild card is drawn, will give a prompt for suit.',
    value: false,
    name: 'Automatically Play After Draw',
    type: 'boolean',
  },
  AUTOPASS: {
    desc: 'Automatically proceeds to the next turn after drawing, meaning that you cannot play drawn cards (without DRAW_AUTOPLAY).',
    wip: true,
    value: true,
    name: 'Automatically Pass Turns (WIP)',
    type: 'boolean',
  },
  OUTPUT_SCORE: {
    desc: 'Output the game\'s score as a JSON file after the game.',
    value: false,
    name: 'Output Scores',
    type: 'boolean',
  },
  TRANSCRIPT: {
    desc: 'Output the game\'s transcript as a JSON file after the game. Requires OUTPUT_SCORES to be enabled.',
    wip: true,
    value: false,
    name: 'Transcript',
    type: 'boolean',
  },
};

module.exports.ruleKeys = Object.keys(module.exports.rules);
