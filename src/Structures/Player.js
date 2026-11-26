const Card = require('./Card');

const SUIT_ALIASES = {
  s: 'S',
  spade: 'S',
  spades: 'S',
  '♠': 'S',
  '♠️': 'S',
  h: 'H',
  heart: 'H',
  hearts: 'H',
  '♥': 'H',
  '♥️': 'H',
  d: 'D',
  diamond: 'D',
  diamonds: 'D',
  '♦': 'D',
  '♦️': 'D',
  c: 'C',
  club: 'C',
  clubs: 'C',
  '♣': 'C',
  '♣️': 'C',
};

const RANK_ALIASES = {
  a: 'A',
  ace: 'A',
  '1': 'A',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  j: 'J',
  jack: 'J',
  q: 'Q',
  queen: 'Q',
  k: 'K',
  king: 'K',
  joker: 'JOKER',
  jok: 'JOKER',
  jk: 'JOKER',
};

module.exports = class Player {
  constructor(member, game) {
    this.member = member;
    this.game = game;
    this.id = member.id;
    this.hand = [];
    this.finished = false;
    this.cardsPlayed = 0;
  }

  cardsChanged() {
    this.sortHand();
  }

  static async deserialize(obj, game) {
    let member = game.channel.guild.members.get(obj.id);
    if (!member) {
      member = await game.channel.guild.getRESTMember(obj.id);
    }
    const player = new Player(member, game);
    player.finished = Boolean(obj.finished);
    player.hand = obj.hand.map(c => Card.deserialize(c));
    player.cardsPlayed = obj.cardsPlayed || 0;

    player.cardsChanged();

    return player;
  }

  serialize() {
    return {
      id: this.id,
      hand: this.hand.map(c => c.serialize()),
      finished: this.finished,
      cardsPlayed: this.cardsPlayed,
    };
  }

  sortHand() {
    this.hand.sort((a, b) => a.value - b.value);
  }

  static parseSuit(suit) {
    if (!suit) {return '';}
    return SUIT_ALIASES[suit.toString().trim().toLowerCase()] || '';
  }

  static parseRank(rank) {
    if (!rank) {return '';}
    return RANK_ALIASES[rank.toString().trim().toLowerCase()] || '';
  }

  parseSuit(suit) {
    return Player.parseSuit(suit);
  }

  parseRank(rank) {
    return Player.parseRank(rank);
  }

  outputFormat() {
    return {
      id: this.id,
      cardsPlayed: this.cardsPlayed,
      name: this.member.user.username,
      discriminator: this.member.user.discriminator,
    };
  }

  _splitCompactToken(token) {
    const cleaned = token.replace(/\uFE0F/g, '').trim();
    if (!cleaned) {return null;}

    const firstSuit = this.parseSuit(cleaned[0]);
    if (firstSuit && cleaned.length > 1) {
      const rank = this.parseRank(cleaned.substring(1));
      if (rank) {return { suit: firstSuit, rank, };}
    }

    const lastSuit = this.parseSuit(cleaned[cleaned.length - 1]);
    if (lastSuit && cleaned.length > 1) {
      const rank = this.parseRank(cleaned.substring(0, cleaned.length - 1));
      if (rank) {return { suit: lastSuit, rank, };}
    }

    return null;
  }

  async _promptForSuit(card) {
    let chosenSuit = '';
    let first = true;
    while (!chosenSuit) {
      const msg = await this.game.client.awaitQuery(
        this.game.channel.id,
        this.id,
        first
          ? `You played a **wild card** (**${card}**)! In your next message, say the suit you want it to be (`
            + '**spades**, **hearts**, **diamonds**, or **clubs**).'
          : 'Say just the suit for your **wild card**. One of: **spades**, **hearts**, **diamonds**, or **clubs**.'
      );
      chosenSuit = this.parseSuit(msg.content);
      first = false;
    }
    return chosenSuit;
  }

  async getCard(words) {
    const prefix = this.game.client.prefix;
    const filtered = (words || [])
      .map(w => w.trim())
      .filter(w => w && w.toLowerCase() !== 'of');

    if (filtered.length === 0) {
      await this.game.send(`Please specify a card to play! Example: \`${prefix} play spades ace\` or \`${prefix} play as\`.`);
      return null;
    }

    let suit = '';
    let rank = '';
    let chosenWildSuit = '';

    const compact = this._splitCompactToken(filtered[0]);
    if (compact) {
      suit = compact.suit;
      rank = compact.rank;
      if (filtered[1]) {
        chosenWildSuit = this.parseSuit(filtered[1]);
      }
    } else if (filtered.length === 1) {
      const maybeRank = this.parseRank(filtered[0]);
      if (maybeRank) {
        rank = maybeRank;
      } else {
        await this.game.send(
          `Invalid card! Example: \`${prefix} play hearts 7\` or \`${prefix} play h7\`.`
        );
        return null;
      }
    } else {
      const s0 = this.parseSuit(filtered[0]);
      const r1 = this.parseRank(filtered[1]);
      const r0 = this.parseRank(filtered[0]);
      const s1 = this.parseSuit(filtered[1]);

      if (s0 && r1) {
        suit = s0;
        rank = r1;
      } else if (r0 && s1) {
        rank = r0;
        suit = s1;
      } else if (r0 === 'JOKER') {
        rank = 'JOKER';
        chosenWildSuit = s1;
      } else if (r1 === 'JOKER') {
        rank = 'JOKER';
        chosenWildSuit = s0;
      } else {
        await this.game.send(
          'You have to specify a valid suit and rank! Suits are **spades**, **hearts**, **diamonds**, and **clubs**.'
          + `\nExample: \`${prefix} play hearts 7\` or \`${prefix} play h7\``
        );
        return null;
      }

      if (filtered[2] && !chosenWildSuit) {
        chosenWildSuit = this.parseSuit(filtered[2]);
      }
    }

    let card;
    if (rank === 'JOKER') {
      card = this.hand.find(c => c.id === 'JOKER');
      if (!chosenWildSuit && suit) {
        chosenWildSuit = suit;
      }
    } else if (suit) {
      card = this.hand.find(c => c.id === rank && c.suit === suit);
    } else {
      const matches = this.hand.filter(c => c.id === rank);
      if (matches.length === 1) {
        card = matches[0];
      } else if (matches.length > 1) {
        await this.game.send(
          `You have multiple **${rank}** cards (${matches.map(c => c.toString()).join(', ')}). `
          + `Please include the suit, e.g. \`${prefix} play ${matches[0].shortName}\`.`
        );
        return null;
      } else {
        return undefined;
      }
    }

    if (!card) {return undefined;}

    if (this.game.isWildCard(card)) {
      card.activeSuit = chosenWildSuit || await this._promptForSuit(card);
    } else {
      card.activeSuit = null;
    }

    return card;
  }

  async send(content) {
    try {
      const chan = await this.member.user.getDMChannel();
      await chan.createMessage(content);
    } catch (err) {
      await this.game.send(`Hey <@${this.id}>, I can't DM you! `
        + `Please make sure your DMs are enabled, and run \`${this.game.client.prefix} hand\` to see your cards.`);
    }
  }

  getHand(turn = false) {
    this.sortHand();

    return (turn ? "It's your turn! " : '')
      + 'Here is your hand:\n\n'
      + this.hand.map(h => `**${h}** (\`${h.shortName}\`)`).join(' | ')
      + `\n\nYou currently have ${this.hand.length} card(s).`;
  }

  async sendHand(turn) {
    await this.send(this.getHand(turn));
  }
};
