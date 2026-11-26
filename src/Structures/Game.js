const fs = require('fs');
const moment = require('moment');
const Player = require('./Player');
const Card = require('./Card');
const { getRuleset, resolveRulesetId, getDeckSize, } = require('../rulesets');

module.exports = class Game {
  constructor(client, channel) {
    this.client = client;
    this.channel = channel;
    this.players = {};
    this.queue = [];
    this.deck = [];
    this.discard = [];
    this.finished = [];
    this.dropped = [];
    this.started = false;
    this.confirm = false;
    this.lastChange = Date.now();
    this.drawn = 0;
    this.timeStarted = null;
    this.rules = client.ruleset;
    this.transcript = [];
  }

  async init() {
    const channel = await this.client.db.channel.findByPk(this.channel.id);
    if (channel && channel.rules) {
      this.rules = {
        ...this.client.ruleset,
        ...channel.rules,
      };
    }
  }

  get ruleset() {
    return getRuleset(this.rules.RULESET);
  }

  getCardEffect(card) {
    if (!card) {return null;}
    return this.ruleset.effects[card.id] || null;
  }

  isWildRank(rank) {
    const effect = this.ruleset.effects[rank];
    return Boolean(effect && (effect.type === 'wild' || effect.type === 'wild_draw'));
  }

  isWildCard(card) {
    if (!card) {return false;}
    return card.id === 'JOKER' || this.isWildRank(card.id);
  }

  canPlay(card) {
    const top = this.flipped;
    if (!top || !top.effectiveSuit) {return true;}
    if (this.isWildCard(card)) {return true;}
    if (card.id === top.id) {return true;}
    if (card.suit && card.suit === top.effectiveSuit) {return true;}
    return false;
  }

  static async deserialize(obj, client) {
    const channel = client.getChannel(obj.channel);
    if (!channel) {return null;}
    const game = new Game(client, channel);
    for (const id in obj.players) {
      if (obj.players[id]) {
        game.players[id] = await Player.deserialize(obj.players[id], game);
      }
    }
    game.queue = obj.queue.map(p => game.players[p]);
    game.deck = obj.deck.map(c => Card.deserialize(c));
    game.discard = obj.discard.map(c => Card.deserialize(c));
    game.finished = obj.finished.map(p => game.players[p]);
    game.dropped = obj.dropped.map(p => game.players[p]);
    game.started = obj.started;
    game.confirm = obj.confirm;
    game.lastChange = Date.now();
    game.rules = {
      ...client.ruleset,
      ...(obj.rules || {}),
    };
    game.timeStarted = obj.timeStarted || (obj.started ? Date.now() : null);
    game.drawn = obj.drawn || 0;
    game.transcript = obj.transcript || [];

    return game;
  }

  serialize() {
    const obj = {
      channel: this.channel.id,
      players: {},
      queue: this.queue.map(p => p.id),
      deck: this.deck.map(c => c.serialize()),
      discard: this.discard.map(c => c.serialize()),
      finished: this.finished.filter(p => !!p).map(p => p.id),
      dropped: this.dropped.filter(p => !!p).map(p => p.id),
      started: this.started,
      confirm: this.confirm,
      lastChange: Date.now(),
      rules: this.rules,
      timeStarted: this.timeStarted,
      drawn: this.drawn,
      transcript: this.transcript,
    };
    for (const id of Object.keys(this.players)) {
      obj.players[id] = this.players[id].serialize();
    }

    return obj;
  }

  serializeRule(key) {
    key = key.toUpperCase();
    const rule = this.client.rules[key];
    if (!rule) {return 'There is no rule with that key.';}
    return `**${rule.name}**\nKey: ${key}\nType: ${rule.type}\nValue: ${this.rules[key]}\n\n${rule.desc}`;
  }

  serializeRules() {
    const len = Object.keys(this.rules).reduce((acc, cur) => {
      return cur.length > acc ? cur.length : acc;
    }, 0);
    const f = (_, key, value) => `${key.padEnd(len, ' ')} = ${value}\n`;
    let out = '```ini\n';
    for (const key of this.client.ruleKeys) {
      if (this.client.rules[key].wip) {continue;}
      out += f`${key}${this.rules[key]}`;
    }
    out += '```';
    return out;
  }

  setRule(words) {
    if (words.length % 2 === 1) {return 'Provided a key without a value';}
    const rules = JSON.parse(JSON.stringify(this.rules));
    for (let i = 0; i < words.length; i += 2) {
      let key = words[i];
      let value = words[i + 1];
      key = key.toUpperCase();
      const rule = this.client.rules[key];
      if (!rule) {return 'invalid key';}

      switch (rule.type) {
      case 'ruleset': {
        const resolved = resolveRulesetId(value);
        if (!resolved) {
          return `${key}: Unknown ruleset \`${value}\`. Run \`${this.client.prefix} rulesets\` to view valid rulesets.`;
        }
        value = resolved;
        break;
      }
      case 'boolean':
        try {
          value = JSON.parse(value);
        } catch (err) { /* NO-OP */ }
        finally {
          if (typeof value !== 'boolean') {
            return `${key}: Expected a boolean value, but received a ${typeof value}`;
          }
        }
        break;
      case 'integer':
        try {
          value = Number(value);
        } catch (err) { /* NO-OP */ }
        finally {
          if (typeof value !== 'number' || Number.isNaN(value)) {
            return `${key}: Expected a number value, but received a ${typeof value}`;
          }
          if (typeof rule.min === 'number' && value < rule.min) {
            return `${key}: Expected a value greater than or equal to ${rule.min}, but received ${value}`;
          }
          if (typeof rule.max === 'number' && value > rule.max) {
            return `${key}: Expected a value less than or equal to ${rule.max}, but received ${value}`;
          }
        }
        break;
      }
      rules[key] = value;
    }
    this.rules = rules;
    return true;
  }

  get player() {
    return this.queue[0];
  }

  get flipped() {
    return this.discard[this.discard.length - 1];
  }

  async next() {
    this.queue.push(this.queue.shift());
    this.queue = this.queue.filter(p => !p.finished);
    if (this.player) {
      this.player.sendHand(true);
    }
    this.lastChange = Date.now();
  }

  async send(content) {
    if (content && typeof content === 'object' && content.files) {
      const { files, ...rest } = content;
      return await this.client.createMessage(this.channel.id, rest, files);
    }
    await this.client.createMessage(this.channel.id, content);
  }

  addPlayer(member) {
    this.lastChange = Date.now();
    if (!this.players[member.id]) {
      const player = this.players[member.id] = new Player(member, this);
      this.queue.push(player);
      return player;
    }
    return null;
  }

  async notifyPlayer(player, cards = player.hand) {
    try {
      await player.send('You were dealt the following card(s):\n' + cards.map(c => `**${c}**`).join(' | '));
    } catch (err) {
      await this.send(`Hey <@${player.id}>, I can't DM you! Please make sure your DMs are enabled, `
        + `and run \`${this.client.prefix} hand\` to see your cards.`);
    }
  }

  embed(desc) {
    const flipped = this.flipped;
    const deckSize = getDeckSize(this.ruleset);
    const embedObj = {
      description: desc,
      color: flipped ? flipped.colorCode : 0x2c2f33,
      footer: {
        text: `Ruleset: ${this.ruleset.name} | Decks: ${this.rules.DECKS} (${this.rules.DECKS * deckSize} cards) | `
          + `Remaining: ${this.deck.length} | Discarded: ${this.discard.length}`,
      },
      timestamp: moment(this.timeStarted),
    };

    const payload = {
      embeds: [embedObj],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              custom_id: 'hand',
              style: 1,
              label: 'Hand',
            }
          ],
        }
      ],
    };

    if (flipped && fs.existsSync(flipped.assetPath)) {
      embedObj.thumbnail = { url: `attachment://${flipped.filename}`, };
      payload.files = [{
        name: flipped.filename,
        file: fs.readFileSync(flipped.assetPath),
      }];
    }

    return payload;
  }

  scoreboard() {
    let out = 'The game is now over. Thanks for playing! Here is the scoreboard:\n';
    for (let i = 0; i < this.finished.length; i++) {
      const user = this.finished[i].member.user;
      out += `${i + 1}. **${user.username}#${user.discriminator}**\n`;
    }
    const diff = moment.duration(moment() - this.timeStarted);
    let d = [];
    if (diff.days() > 0) {d.push(`${diff.days()} day${diff.days() === 1 ? '' : 's'}`);}
    if (diff.hours() > 0) {d.push(`${diff.hours()} hour${diff.hours() === 1 ? '' : 's'}`);}
    d.push(`${diff.minutes()} minute${diff.minutes() === 1 ? '' : 's'}`);
    if (d.length > 1) {
      d[d.length - 1] = 'and ' + d[d.length - 1];
    }
    d = d.join(', ');
    this.log('finish');

    out += `\nThis game lasted **${d}**, and **${this.drawn}** cards were drawn!`;

    if (this.rules.OUTPUT_SCORE) {
      const finished = this.finished;
      const dropped = this.dropped;
      const channel = this.channel;
      setTimeout(async() => {
        const file = {
          finished: finished.map(p => p.outputFormat()),
          quit: dropped.map(p => p.outputFormat()),
        };
        if (this.rules.TRANSCRIPT) {file.transcript = this.transcript;}
        await channel.createMessage('Here\'s the score from the latest game:', {
          file: JSON.stringify(file),
          name: 'score.json',
        });
      }, 1000);
    }

    return out;
  }

  log(_type, _player, _context = {}) {
    // NO-OP
  }

  async start() {
    this.log('start', null, {
      players: this.queue.map(p => p.id),
      ruleset: this.ruleset.id,
    });
    this.generateDeck();

    this.discard.push(this.deck.pop());
    await this.dealAll(this.rules.INITIAL_CARDS);
    this.started = true;
    this.timeStarted = Date.now();
  }

  async dealAll(number, players = this.queue) {
    const cards = {};
    for (let i = 0; i < number; i++) {
      let br = false;
      for (const player of players) {
        if (this.deck.length === 0) {
          if (this.discard.length <= 1) { br = true; break; }
          this.shuffleDeck();
        }
        const c = this.deck.pop();
        if (!c) { br = true; break; }
        if (!cards[player.id]) {cards[player.id] = [];}
        cards[player.id].push(c.toString());
        player.hand.push(c);
        this.drawn++;
      }
      if (br) {break;}
    }
    for (const player of players) {
      player.cardsChanged();
      if (cards[player.id] && cards[player.id].length > 0) {
        await this.notifyPlayer(player, cards[player.id]);
        this.log('draw', player.id, {
          count: cards[player.id].length,
          cards: cards[player.id].map(c => c.toString()),
        });
      }
    }
  }

  async deal(player, number) {
    const cards = [];
    for (let i = 0; i < number; i++) {
      if (this.deck.length === 0) {
        if (this.discard.length <= 1) {break;}
        this.shuffleDeck();
      }
      const c = this.deck.pop();
      if (!c) {break;}
      cards.push(c);
      player.hand.push(c);
      this.drawn++;
    }
    player.cardsChanged();
    if (cards.length > 0) {
      await this.notifyPlayer(player, cards.map(c => c.toString()));
      this.log('draw', player.id, {
        count: cards.length,
        cards: cards.map(c => c.toString()),
      });
    }
    return cards;
  }

  generateDeck() {
    this.deck = [];
    const ruleset = this.ruleset;

    for (let d = 0; d < this.rules.DECKS; d++) {
      for (const suit of Card.SUITS) {
        for (const rank of Card.RANKS) {
          this.deck.push(new Card(rank, suit, this.isWildRank(rank)));
        }
      }
      if (ruleset.useJokers) {
        for (let j = 0; j < ruleset.jokerCount; j++) {
          this.deck.push(new Card('JOKER', null, true));
        }
      }
    }

    this.shuffleDeck();
  }

  shuffleDeck() {
    const top = this.discard.pop();
    const a = [].concat(this.deck, this.discard);
    this.discard = [];
    if (a.length > 0) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const x = a[i];
        a[i] = a[j];
        a[j] = x;
      }
    }
    this.deck = a;
    for (const card of this.deck) {
      card.activeSuit = null;
    }
    if (top) {
      this.discard.push(top);
    }
    this.send('*Thfwwp!* The deck has been shuffled.');
    this.log('shuffle', null, { total: this.deck.length, });
  }
};
