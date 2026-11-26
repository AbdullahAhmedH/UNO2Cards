const fs = require('fs');
const path = require('path');

const definitionsDir = path.join(__dirname, 'definitions');
const rulesets = {};
const aliasMap = {};

for (const file of fs.readdirSync(definitionsDir).sort()) {
  if (!file.endsWith('.js')) {continue;}
  const def = require(path.join(definitionsDir, file));
  if (!def || !def.id) {continue;}

  const id = def.id.toLowerCase();
  const normalized = {
    id,
    name: def.name || id,
    aliases: Array.isArray(def.aliases) ? def.aliases.map(a => a.toLowerCase()) : [],
    description: def.description || '',
    useJokers: Boolean(def.useJokers),
    jokerCount: def.useJokers ? (typeof def.jokerCount === 'number' ? def.jokerCount : 2) : 0,
    effects: def.effects || {},
  };

  rulesets[id] = normalized;
  aliasMap[id] = id;
  for (const alias of normalized.aliases) {
    aliasMap[alias] = id;
  }
}

const rulesetIds = Object.keys(rulesets);
const defaultRulesetId = rulesets.crazy_eights ? 'crazy_eights' : rulesetIds[0];

function resolveRulesetId(input) {
  if (!input) {return null;}
  const normalized = input.toString().trim().toLowerCase().replace(/\s+/g, '_');
  return aliasMap[normalized] || null;
}

function getRuleset(id) {
  const resolved = resolveRulesetId(id);
  return rulesets[resolved] || rulesets[defaultRulesetId];
}

function getDeckSize(ruleset) {
  return 52 + (ruleset.useJokers ? ruleset.jokerCount : 0);
}

function describeEffect(effect) {
  if (!effect) {return '';}
  switch (effect.type) {
  case 'wild': return 'Wild (choose suit)';
  case 'skip': return 'Skip next player';
  case 'reverse': return 'Reverse direction';
  case 'draw': return `Draw ${effect.amount}${effect.stackable ? ' (stackable)' : ''}`;
  case 'wild_draw': return `Wild + Draw ${effect.amount}${effect.stackable ? ' (stackable)' : ''}`;
  default: return effect.type;
  }
}

function formatRulesetSummary(ruleset) {
  const deckSize = getDeckSize(ruleset);
  const jokerText = ruleset.useJokers ? `${ruleset.jokerCount} Jokers` : 'No Jokers';
  const effectEntries = Object.entries(ruleset.effects);
  const effectsText = effectEntries.length > 0
    ? effectEntries.map(([rank, eff]) => `\`${rank}\`: ${describeEffect(eff)}`).join(', ')
    : 'None (pure suit/rank matching)';
  return `**${ruleset.name}** (\`${ruleset.id}\`) — ${deckSize} cards/deck (${jokerText})\n`
    + `  ${ruleset.description}\n`
    + `  Special cards: ${effectsText}`;
}

function formatRulesetList(currentId, prefix = 'cards') {
  const lines = rulesetIds.map(id => {
    const rs = rulesets[id];
    const active = id === resolveRulesetId(currentId) ? ' **(Selected)**' : '';
    return `${formatRulesetSummary(rs)}${active}`;
  });
  return '**Available Rulesets:**\n\n'
    + lines.join('\n\n')
    + `\n\nUse \`${prefix} ruleset <id>\` (or \`${prefix} rules RULESET <id>\`) before starting the game to switch rulesets.`;
}

module.exports = {
  rulesets,
  rulesetIds,
  defaultRulesetId,
  resolveRulesetId,
  getRuleset,
  getDeckSize,
  describeEffect,
  formatRulesetSummary,
  formatRulesetList,
};
