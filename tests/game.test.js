const { describe, it, } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Card = require('../src/Structures/Card');
const Game = require('../src/Structures/Game');
const GameManager = require('../src/Shard/GameManager');
const { rules, ruleKeys, } = require('../src/rules');
const {
  rulesets,
  resolveRulesetId,
  getRuleset,
  getDeckSize,
} = require('../src/rulesets');

function createMockClient(options = {}) {
  const sentMessages = [];
  const dmMessages = {};
  const queryQueue = [...(options.queryResponses || [])];

  const client = {
    prefix: 'cards',
    rules,
    ruleKeys,
    get ruleset() {
      const obj = {};
      for (const key of Object.keys(rules)) {
        obj[key] = rules[key].value;
      }
      return obj;
    },
    db: {
      channel: {
        async findByPk() { return null; },
        async findOrCreate({ where, }) {
          return [{
            id: where.id,
            rules: null,
            async update() {},
          }];
        },
      },
    },
    commands: {},
    commandMap: {},
    async createMessage(channelId, content) {
      sentMessages.push({ channelId, content, });
    },
    async awaitQuery(_channelId, _userId, prompt) {
      sentMessages.push({ prompt, });
      const next = queryQueue.shift();
      return { content: next || 'spades', };
    },
    getCommand(name) {
      const commandName = this.commandMap[name];
      return this.commands[commandName];
    },
    sentMessages,
    dmMessages,
  };

  client.gameManager = new GameManager(client);
  clearInterval(client.gameManager.saveGameInterval);
  clearInterval(client.gameManager.timeoutInterval);
  Object.defineProperty(client, 'games', {
    get() { return client.gameManager.games; },
  });

  const cmdDir = path.join(__dirname, '..', 'src', 'Shard', 'commands');
  for (const file of fs.readdirSync(cmdDir)) {
    if (!file.endsWith('.js')) {continue;}
    const Command = require(path.join(cmdDir, file));
    const command = new Command(client);
    client.commands[command.name] = command;
    client.commandMap[command.name] = command.name;
    for (const alias of command.aliases) {
      client.commandMap[alias] = command.name;
    }
  }

  return client;
}

function createMockMember(id, username, dmLog) {
  return {
    id,
    user: {
      id,
      username,
      discriminator: '0001',
      async getDMChannel() {
        return {
          async createMessage(content) {
            if (!dmLog[id]) {dmLog[id] = [];}
            dmLog[id].push(content);
          },
        };
      },
    },
  };
}

function createMockChannel(id = 'chan-1', name = 'card-table') {
  return {
    id,
    name,
    guild: {
      id: 'guild-1',
      members: new Map(),
    },
    permissionsOf() {
      return { has: () => true, };
    },
    async createMessage() {},
  };
}

describe('Playing Cards Bot', () => {
  it('creates, formats, sorts, and serializes playing cards', () => {
    const aceSpades = new Card('A', 'S');
    const tenHearts = new Card('10', 'H');
    const joker = new Card('JOKER', null, true);

    assert.equal(aceSpades.toString(), 'Ace of Spades ♠');
    assert.equal(aceSpades.shortName, 'AS');
    assert.equal(tenHearts.toString(), '10 of Hearts ♥');
    assert.equal(tenHearts.shortName, '10H');
    assert.equal(joker.toString(), 'Joker');
    assert.equal(fs.existsSync(aceSpades.assetPath), true);
    assert.equal(fs.existsSync(joker.assetPath), true);

    joker.activeSuit = 'D';
    assert.equal(joker.effectiveSuit, 'D');
    assert.equal(joker.toString(true), 'Joker (Suit: Diamonds ♦)');

    const roundTrip = Card.deserialize(joker.serialize());
    assert.equal(roundTrip.id, 'JOKER');
    assert.equal(roundTrip.activeSuit, 'D');
    assert.equal(roundTrip.wild, true);

    const unsorted = [tenHearts, joker, aceSpades];
    unsorted.sort((a, b) => a.value - b.value);
    assert.deepEqual(unsorted.map(c => c.shortName), ['AS', '10H', 'JOKER']);
  });

  it('loads built-in rulesets and resolves aliases', () => {
    assert.ok(rulesets.crazy_eights);
    assert.ok(rulesets.switch);
    assert.ok(rulesets.mau_mau);
    assert.ok(rulesets.classic);

    assert.equal(resolveRulesetId('uno'), 'switch');
    assert.equal(resolveRulesetId('8s'), 'crazy_eights');
    assert.equal(resolveRulesetId('maumau'), 'mau_mau');

    assert.equal(getRuleset('crazy_eights').useJokers, false);
    assert.equal(getDeckSize(getRuleset('crazy_eights')), 52);

    assert.equal(getRuleset('switch').useJokers, true);
    assert.equal(getDeckSize(getRuleset('switch')), 54);
  });

  it('removes UNO callout and uno! commands', () => {
    const client = createMockClient();
    assert.equal(client.getCommand('callout'), undefined);
    assert.equal(client.getCommand('uno'), undefined);
    assert.ok(client.getCommand('ruleset'));
    assert.ok(client.getCommand('rulesets'));
  });

  it('generates 52-card or 54-card decks depending on the chosen ruleset', async() => {
    const client = createMockClient();
    const channel = createMockChannel();

    const g1 = new Game(client, channel);
    g1.generateDeck();
    assert.equal(g1.deck.length, 52);
    assert.equal(g1.deck.filter(c => c.id === 'JOKER').length, 0);

    assert.equal(g1.setRule(['RULESET', 'switch']), true);
    g1.generateDeck();
    assert.equal(g1.deck.length, 54);
    assert.equal(g1.deck.filter(c => c.id === 'JOKER').length, 2);
  });

  it('preserves printed suit of wild cards when reshuffling', async() => {
    const client = createMockClient();
    const game = new Game(client, createMockChannel());
    const eightHearts = new Card('8', 'H', true);
    eightHearts.activeSuit = 'S';
    const topCard = new Card('5', 'C');

    game.deck = [];
    game.discard = [eightHearts, topCard];
    game.shuffleDeck();

    assert.equal(game.discard.length, 1);
    assert.equal(game.discard[0].shortName, '5C');
    assert.equal(game.deck[0].suit, 'H');
    assert.equal(game.deck[0].activeSuit, null);
  });

  it('supports joining, selecting a ruleset, starting, playing, drawing, and winning', async() => {
    const client = createMockClient({ queryResponses: ['diamonds'], });
    const channel = createMockChannel();
    const p1 = createMockMember('1', 'Alice', client.dmMessages);
    const p2 = createMockMember('2', 'Bob', client.dmMessages);
    const p3 = createMockMember('3', 'Charlie', client.dmMessages);

    const joinRes1 = await client.getCommand('join').execute({ channel, member: p1, author: p1.user, });
    assert.match(joinRes1, /cards start/);
    assert.match(joinRes1, /Crazy Eights/);

    await client.getCommand('join').execute({ channel, member: p2, author: p2.user, });
    await client.getCommand('join').execute({ channel, member: p3, author: p3.user, });

    // Non-creator cannot change ruleset
    const nonCreatorRes = await client.getCommand('ruleset').execute(
      { channel, member: p2, author: p2.user, },
      ['switch']
    );
    assert.match(nonCreatorRes, /didn't create/);

    // Creator switches to 'switch' ruleset (which includes Jokers)
    const switchRes = await client.getCommand('ruleset').execute(
      { channel, member: p1, author: p1.user, },
      ['switch']
    );
    assert.match(switchRes, /Switch/);
    assert.match(switchRes, /2 per deck/);

    // Start the game
    const startRes = await client.getCommand('start').execute({ channel, member: p1, author: p1.user, });
    assert.ok(startRes.embeds);
    assert.equal(startRes.files.length, 1);
    const game = client.games[channel.id];
    assert.equal(game.started, true);

    // Force predictable hands/discard for deterministic play tests
    game.discard = [new Card('5', 'H')];
    game.players['1'].hand = [new Card('8', 'C', true), new Card('2', 'H'), new Card('K', 'S')];
    game.players['2'].hand = [new Card('2', 'D'), new Card('9', 'S'), new Card('A', 'C')];
    game.players['3'].hand = [new Card('JOKER', null, true), new Card('4', 'D')];

    // Alice plays 8 of Clubs (Wild) and chooses Diamonds via awaitQuery mock
    const play8 = await client.getCommand('play').execute(
      { channel, member: p1, author: p1.user, },
      ['8', 'of', 'clubs']
    );
    assert.ok(play8.embeds);
    assert.match(play8.embeds[0].description, /Diamonds ♦/);
    assert.equal(game.flipped.shortName, '8C');
    assert.equal(game.flipped.effectiveSuit, 'D');
    assert.equal(game.player.id, '2');

    // Bob plays 2 of Diamonds (Draw 2 + skip in switch ruleset -> Charlie draws 2 and is skipped!)
    const charlieHandBefore = game.players['3'].hand.length;
    const play2 = await client.getCommand('play').execute(
      { channel, member: p2, author: p2.user, },
      ['d2']
    );
    assert.match(play2.embeds[0].description, /picks up 2 cards/);
    assert.equal(game.players['3'].hand.length, charlieHandBefore + 2);
    assert.equal(game.player.id, '1');

    // Alice draws a card
    const aliceHandBefore = game.players['1'].hand.length;
    const drawRes = await client.getCommand('draw').execute({ channel, member: p1, author: p1.user, });
    assert.match(drawRes.embeds[0].description, /picked up a card/);
    assert.equal(game.players['1'].hand.length, aliceHandBefore + 1);
    assert.equal(game.player.id, '2');

    // Hand button interaction works
    const handInteraction = await client.getCommand('hand').interact({ channel, member: p2, });
    assert.match(handInteraction, /Here is your hand/);
  });

  it('treats 8 as non-wild under classic ruleset', async() => {
    const client = createMockClient();
    const channel = createMockChannel('chan-classic');
    const p1 = createMockMember('1', 'Alice', client.dmMessages);
    const p2 = createMockMember('2', 'Bob', client.dmMessages);

    await client.getCommand('join').execute({ channel, member: p1, author: p1.user, });
    await client.getCommand('join').execute({ channel, member: p2, author: p2.user, });
    await client.getCommand('ruleset').execute({ channel, member: p1, author: p1.user, }, ['classic']);
    await client.getCommand('start').execute({ channel, member: p1, author: p1.user, });

    const game = client.games[channel.id];
    game.discard = [new Card('5', 'H')];
    game.players['1'].hand = [new Card('8', 'C', false), new Card('5', 'S')];

    const badPlay = await client.getCommand('play').execute(
      { channel, member: p1, author: p1.user, },
      ['c8']
    );
    assert.match(badPlay, /can't play that card/);
  });

  it('supports Joker Wild+4, stackable Draw 2s, mau_mau, table, quit, and winning scoreboard', async() => {
    const client = createMockClient();
    const channel = createMockChannel('chan-switch-win');
    const p1 = createMockMember('1', 'Alice', client.dmMessages);
    const p2 = createMockMember('2', 'Bob', client.dmMessages);

    await client.getCommand('join').execute({ channel, member: p1, author: p1.user, });
    await client.getCommand('join').execute({ channel, member: p2, author: p2.user, });
    await client.getCommand('rules').execute({ channel, member: p1, author: p1.user, }, ['RULESET', 'switch', 'DRAW_SKIP', 'false']);
    await client.getCommand('start').execute({ channel, member: p1, author: p1.user, });

    const game = client.games[channel.id];
    game.discard = [new Card('2', 'H')];
    game.players['1'].hand = [new Card('2', 'S'), new Card('K', 'S')];
    game.players['2'].hand = [new Card('JOKER', null, true), new Card('9', 'C')];

    // Stackable Draw 2 on top of 2H -> 4 cards drawn, DRAW_SKIP=false so Bob takes turn
    const stackRes = await client.getCommand('play').execute({ channel, member: p1, author: p1.user, }, ['2s']);
    assert.match(stackRes.embeds[0].description, /picks up 4 cards/);
    assert.equal(game.players['2'].hand.length, 6);
    assert.equal(game.player.id, '2');

    // Bob plays Joker with inline suit 'hearts' -> Alice draws 4
    const aliceCount = game.players['1'].hand.length;
    const jokerRes = await client.getCommand('play').execute(
      { channel, member: p2, author: p2.user, },
      ['joker', 'hearts']
    );
    assert.match(jokerRes.embeds[0].description, /picks up 4! The current suit is now \*\*Hearts ♥\*\*/);
    assert.equal(game.players['1'].hand.length, aliceCount + 4);
    assert.equal(game.flipped.effectiveSuit, 'H');

    // Table and Help commands reflect Playing Cards
    const tableRes = client.getCommand('table').execute({ channel, });
    assert.match(tableRes.content, /Alice/);
    const helpRes = client.getCommand('help').execute();
    assert.match(helpRes, /CARDS PLAY/);
    assert.doesNotMatch(helpRes, /CALLOUT|UNO!/i);

    // Alice plays her last card to win 2-player game
    game.discard = [new Card('5', 'H')];
    game.players['1'].hand = [new Card('6', 'H')];
    const winRes = await client.getCommand('play').execute({ channel, member: p1, author: p1.user, }, ['6h']);
    assert.match(winRes, /scoreboard/i);
    assert.equal(client.games[channel.id], undefined);
  });
});
