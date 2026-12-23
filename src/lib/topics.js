// Assigns topics from keywords. A mention in the title counts most, passing mentions in the body least.
const KEYWORDS = {
  batteries: /\b(batter(y|ies)|cells?|chemistr(y|ies)|cathodes?|anodes?|electrolytes?|lfp|lmfp|nmc|lithium|sodium-ion|solid-state|electrodes?|black mass|packs?)\b/gi,
  charging: /\b(charg(e|es|er|ers|ing)|megawatt|nacs|ccs|plugs?|battery[- ]swap(ping)?|v2g|bidirectional)\b/gi,
  motors: /\b(motors?|rotors?|stators?|windings?|magnets?|rare[- ]earths?|hairpin)\b/gi,
  'power-electronics': /\b(inverters?|sic|silicon carbide|gan|mosfets?|igbts?|power electronics|dc[-/]dc|onboard chargers?|800[- ]?v(olt)?|900[- ]?v(olt)?)\b/gi,
  gearboxes: /\b(gearbox(es)?|gears?|transmissions?|drivetrains?|drive units?|e-axles?|reducers?|two-speed|multi-speed)\b/gi,
  manufacturing: /\b(factor(y|ies)|plants?|manufactur\w*|production|supply chain|recycl\w*|materials?|assembly|capacity)\b/gi,
  software: /\b(software|compute|computing|architectures?|controllers?|autonom\w*|over-the-air|super cruise|electronics)\b/gi,
  policy: /\b(polic(y|ies)|mandates?|tariffs?|regulat\w*|trade|rules?|parliament|subsid\w*|sales|demand|market share|emissions?)\b/gi,
};

const count = (pattern, text) => (text.match(pattern) ?? []).length;

export function topicsFor({ title = '', summary = '', headings = [], body = '' }, max = 3) {
  return Object.entries(KEYWORDS)
    .map(([slug, pattern]) => ({
      slug,
      score:
        count(pattern, title) * 6 +
        count(pattern, summary) * 3 +
        count(pattern, headings.join(' \n ')) * 3 +
        Math.min(count(pattern, body), 16) * 0.5,
    }))
    .filter(({ score }) => score >= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map(({ slug }) => slug);
}
