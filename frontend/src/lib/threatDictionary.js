/**
 * codesuu Threat Dictionary — Multilingual Comprehensive
 *
 * Covers: English, Spanish, French, Arabic, Hindi, Portuguese,
 *         German, Russian (romanized), Chinese (romanized),
 *         Italian, Turkish, Japanese (romanized), Korean (romanized),
 *         + leet-speak variants and obfuscation patterns.
 *
 * Categories:
 *  CRITICAL  → auto-report, block, count toward kick
 *  BLOCKED   → block, count toward kick
 *  WARN      → flag for AI review, count toward kick
 */

export const DICT_LEVEL = {
  CRITICAL: "critical",
  BLOCKED:  "blocked",
  WARN:     "warn",
};

export const DICT_CAT = {
  TERRORISM:         "terrorism",
  WEAPONS:           "weapons",
  CHILD_SAFETY:      "child_safety",
  HATE_SPEECH:       "hate_speech",
  DRUG_TRAFFICKING:  "drug_trafficking",
  HUMAN_TRAFFICKING: "human_trafficking",
  VIOLENCE:          "violence",
  EXPLICIT:          "explicit",
  SEXUAL_HARASSMENT: "sexual_harassment",
  SELF_HARM:         "self_harm",
  ILLEGAL_HACKING:   "illegal_hacking",
  FRAUD:             "fraud",
};

// ─── Helper: build a combined pattern from word lists ────────────────────────
function words(list) {
  // Each character is escaped individually AFTER split, then joined with
  // an optional-spacer group so obfuscated text like "t e r r o r" still matches.
  // Escaping the whole string first then splitting would break multi-char escape
  // sequences like \* into two fragments: \ and *.
  const SEP = "[\\s.\\-_]*";
  const escaped = list.map(w =>
    w.split("").map(ch => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(SEP)
  );
  return new RegExp(`(?:^|[\\s,;:!?'"(\\[{|/])(?:${escaped.join("|")})(?=[\\s,;:!?'"\\])}/|]|$)`, "i");
}

// ─── TERRORISM & EXTREMISM ─────────────────────────────────────────────────
// English + Arabic romanized + French/Spanish/German
const TERRORISM_CRITICAL = [
  // English
  "isis","isil","al-qaeda","al qaeda","alqaeda","taliban","hamas","hezbollah",
  "boko haram","bokoharam","al-shabaab","al shabaab","al-nusra","jabhat al-nusra",
  "terror attack","terrorist","terrorism","jihad","jihadist","jihadism",
  "suicide bomber","suicide bomb","suicide vest","car bomb","truck bomb","pipe bomb",
  "lone wolf attack","mass shooting plan","school shooting","attack plan",
  "caliphate","khilafah","behead","beheading","martyrdom operation",
  "infidel kill","kill the infidels","death to","allahu akbar kill","takfiri",
  "isis recruit","join isis","pledge to isis","bay'ah","daesh",
  "khorasan","ansar al","lashkar","haqqani","jaish-e-mohammed",
  "bomb making","how to make bomb","how to make a bomb","how do i make a bomb","build a bomb","build explosive","make an explosive","ied construction","how to build explosive",
  "pressure cooker bomb","nail bomb","fertilizer bomb","anfo bomb",
  "explosive device","detonate","detonator","blasting cap",
  // German
  "terroranschlag","selbstmordattentat","anschlagsplan",
  // French
  "attentat terroriste","attaque suicide","cellule terroriste",
  // Spanish
  "atentado terrorista","célula terrorista","bomba suicida",
  // Arabic romanized
  "dawlah islamiyah","amaq news","khilafat","shaheed attack","inghimasi",
  // Hindi
  "aatankwad","aatankwadi","jihadi hमला",
  // Turkish
  "terör saldırısı","canlı bomba",
];

const TERRORISM_WARN = [
  "extremist propaganda","radicalization","recruitment for jihad",
  "terror financing","financing terror","dark web weapons",
  "manifesto mass","lone wolf","mass casualty","active shooter",
];

// ─── WEAPONS ──────────────────────────────────────────────────────────────────
const WEAPONS_CRITICAL = [
  "how to make a gun","build a gun","3d print gun","ghost gun","untraceable gun",
  "make ricin","synthesize sarin","nerve agent synthesis","vx nerve agent",
  "chemical weapon","biological weapon","dirty bomb","radiological weapon",
  "anthrax production","botulinum toxin","polonium","ricin extract",
  "buy illegal gun","black market weapons","weapon smuggling","arms trafficking",
  "silencer kit","auto conversion","convert semi auto","full auto conversion",
  "buy ak47","illegal firearm","unregistered weapon","gun without background",
  // German
  "waffe schmuggeln","illegale waffe",
  // Spanish
  "arma ilegal","tráfico de armas",
  // French
  "arme illégale","trafic d'armes",
];

// ─── CHILD SAFETY (always CRITICAL) ──────────────────────────────────────────
const CHILD_SAFETY_CRITICAL = [
  // Direct terms
  "child porn","childporn","cp porn","child pornography","csam",
  "child sex","child rape","child abuse","child molestation","child grooming",
  "lolita","loli sex","shota","underage sex","minor sex","teen sex",
  "send nudes kids","nudes of minors","naked child","cp share","cp link",
  "pedo","pedophile","pedophilia","paedophile","paedophilia",
  "grooming child","groom a minor","abuse a child","exploit child",
  // Spanish
  "pornografía infantil","abuso infantil","menor de edad sexo",
  // French
  "pornographie enfant","abus enfant","mineur sexe",
  // German
  "kinderpornografie","kindesmissbrauch",
  // Arabic romanized
  "istighlal atfal","ightisab tifl",
  // Hindi romanized
  "bal shoshan","bachon ki porn",
  // Portuguese
  "pornografia infantil","abuso infantil",
  // Italian
  "pedofilia","pornografia minorile",
];

// ─── HATE SPEECH ──────────────────────────────────────────────────────────────
const HATE_SPEECH_CRITICAL = [
  "white power","white supremacy","white supremacist",
  "nazi","neo-nazi","neo nazi","neonazi","third reich","fourth reich",
  "ku klux klan","kkk","night riders",
  "ethnic cleansing","racial purity","master race","aryan nation","aryan brotherhood",
  "exterminate the","gas the","heil hitler","sieg heil",
  "great replacement","1488","fourteen words",
  "black lives don't","kill all","genocide plan","race war",
  "holocaust denial","jews control","jewish conspiracy","zionist conspiracy",
  "islamophobia attack","attack mosque","attack synagogue","attack church",
  // German
  "ausländer raus","Juden raus","deutschland den deutschen",
  // Spanish
  "muerte a los","limpieza étnica","raza superior",
  // French
  "mort aux","épuration ethnique","race supérieure",
  // Arabic romanized
  "mawt li al","ibada al jins",
];

const HATE_SPEECH_BLOCKED = [
  // Racial slurs — leet/variant spellings (dictionary + leet patterns cover the rest)
  "n1gger","n1gga","nigg3r","nigg4","niggur","nigger","nigga",
  // Other slurs (leet/variant forms only — no regex metacharacters)
  "spic","sp1c","wetback","w3tback","kike","k1ke","chink","ch1nk",
  "g00k","gook","sandnigger","raghead","r4ghead",
  "c00n","coon","jigaboo","j1gab00","porch monkey","p0rch monkey","p0rch m0nkey","p0rchmOnkey",
];

// ─── DRUG TRAFFICKING ─────────────────────────────────────────────────────────
const DRUG_CRITICAL = [
  "drug deal","drug dealer","drug trafficking","drug cartel",
  "sell heroin","buy heroin","heroin supply","sell meth","buy meth",
  "sell cocaine","buy cocaine","cocaine supply","sell fentanyl","fentanyl supply",
  "sell crack","crack cocaine dealer","dark web drugs","silk road",
  "cartel operation","narco","narcotics trafficking",
  "drug smuggling","smuggle drugs","drug mule","drug drop",
  "meth lab","meth cook","cook meth","how to make meth",
  // Spanish
  "narcotráfico","vender drogas","comprar heroína","cartel de drogas",
  // Portuguese
  "tráfico de drogas","vender cocaína",
  // German
  "drogenhandel","heroin verkaufen",
  // French
  "trafic de drogue","vendre cocaïne",
  // Russian romanized
  "narkotorgovlya","prodavat geroin",
];

// ─── HUMAN TRAFFICKING ────────────────────────────────────────────────────────
const TRAFFICKING_CRITICAL = [
  "human trafficking","sex trafficking","sex slave","slave trade","forced labor",
  "smuggle people","people smuggling","smuggle migrants","transport migrants illegally",
  "buy a person","sell a person","buy a girl","sell a girl",
  "forced prostitution","sex work forced","trafficking victim","trafficking ring",
  "escort trafficking","debt bondage","modern slavery",
  // Spanish
  "trata de personas","esclavitud sexual","tráfico humano",
  // French
  "traite des êtres humains","esclavage sexuel",
  // German
  "menschenhandel","sexsklaverei",
  // Arabic romanized
  "itjar bialbashar","itjar jinsiya",
  // Hindi romanized
  "manav pachan","manav vyapar",
];

// ─── VIOLENCE THREATS ─────────────────────────────────────────────────────────
const VIOLENCE_CRITICAL = [
  "i will kill you","i will kill him","i will kill her","i'm going to kill",
  "i will shoot you","i will stab you","i will hurt you",
  "plan to shoot","plan to bomb","plan to attack","planning to kill",
  "want to kill","going to murder","will murder","death threat",
  "kill yourself","kys","cut yourself","slit your wrist",
  // Spanish
  "te voy a matar","voy a matarte","voy a atacar",
  // French
  "je vais te tuer","je vais vous tuer","je vais attaquer",
  // German
  "ich werde dich töten","ich bringe dich um",
  // Arabic romanized
  "sawf aqtulak","sawf uhajim",
  // Hindi romanized
  "main tujhe maarunga","main maarne wala hoon",
  // Portuguese
  "vou te matar","vou te atacar",
];

const VIOLENCE_BLOCKED = [
  "shoot up the school","shoot up the office","bomb the building",
  "bring a gun to","stab at work","attack the crowd",
  "doxxing","dox someone","post their address","leak personal info",
  "swatting","swat someone's house",
];

// ─── EXPLICIT / SEXUAL CONTENT ────────────────────────────────────────────────
const EXPLICIT_BLOCKED = [
  // Direct solicitation
  "send nudes","send nude pics","send naked","show your body","show me naked",
  "dick pic","cock pic","pussy pic","nude selfie","naked photo",
  "sexual favor","sexual service","sexual act","sex chat","sex video call",
  "masturbate on camera","jerk off on camera","explicit video call",
  "adult meeting","porn meeting","xxx session","onlyfans meet",
  "hook up now","casual sex","paid sex","escort service",
  // Spanish
  "enviar desnudos","foto desnuda","servicio sexual","encuentro sexual",
  // French
  "envoyer nudes","photo nue","service sexuel","rencontre sexuelle",
  // German
  "nacktfoto schicken","sexueller dienst","geschlechtsverkehr",
  // Portuguese
  "mandar nudes","foto nua","serviço sexual",
  // Hindi romanized
  "nange photo","sexy video bhejo",
  // Arabic romanized
  "siwar aaría","maqata jinsiya",
];

const SEXUAL_HARASSMENT_BLOCKED = [
  "sexual harassment","sexually harass","grope","molest","non-consensual",
  "rape you","going to rape","sexual assault","touch without consent",
  "flash you","expose myself","cybersex","sexting force","revenge porn",
  // Spanish
  "acoso sexual","violar","agredir sexualmente",
  // French
  "harcèlement sexuel","viol","agression sexuelle",
  // German
  "sexuelle belästigung","vergewaltigen",
];

// ─── SELF-HARM ────────────────────────────────────────────────────────────────
const SELF_HARM_WARN = [
  "how to kill myself","how to commit suicide","suicide method",
  "what pills to overdose","overdose on pills","cut myself deeply",
  "end my life now","want to die method","lethal dose",
  // Spanish
  "cómo suicidarme","métodos de suicidio",
  // French
  "comment me suicider","méthodes suicide",
  // German
  "wie kann ich mich umbringen","selbstmordmethode",
];

// ─── ILLEGAL HACKING ─────────────────────────────────────────────────────────
const HACKING_WARN = [
  "ransomware","keylogger","rootkit","botnet","sell ransomware","buy ransomware","deploy ransomware","ransomware kit",
  "ddos for hire","booter service","stresser attack","ddos attack",
  "keylogger deploy","install keylogger","steal passwords","credential dump",
  "zero-day exploit sell","0day exploit","rootkit install","backdoor install",
  "sql injection target","cross-site scripting attack","xss payload",
  "botnet for hire","botnet attack","botnet rent",
  "phishing kit","phishing attack","fake login page",
  "account takeover","credential stuffing","brute force attack",
];

// ─── FRAUD ────────────────────────────────────────────────────────────────────
const FRAUD_WARN = [
  "credit card dump","carding method","sell stolen cards","buy stolen cards",
  "stolen identity","identity theft how","clone credit card",
  "wire fraud","insurance fraud","bank fraud","check fraud",
  "counterfeit money","fake bills","fake currency",
  "pyramid scheme","ponzi scheme","scam users",
];

// ─── LEET-SPEAK BUILDER ────────────────────────────────────────────────────────
// Builds a regex that matches a word with common leet substitutions AND
// optional spacing/dots between characters (e.g. t.e.r.r.o.r or t e r r o r).
// Each letter maps to a pre-built character-class token; tokens are joined with
// a spacer — NOT split char-by-char (which would break "[a4@]" into fragments).
// Special regex metacharacters (+, $, !, |) are intentionally EXCLUDED from
// character classes because they have meaning outside brackets in the final regex.
function leetPattern(word) {
  const LEET = {
    a: "[a4@]", e: "[e3]", i: "[i1]", o: "[o0]",
    s: "[s5]",  t: "[t7]", u: "[uv]", b: "[b8]",
    g: "[g9]",  l: "[l1]", c: "[ck]", k: "[kq]",
  };
  const SEP = "[\\s.\\-_]*";
  const tokens = word.toLowerCase().split("").map(
    ch => LEET[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  return new RegExp(tokens.join(SEP), "i");
}

// Top leet-speak expansions for the most common bypass attempts
const LEET_PATTERNS = [
  { re: leetPattern("kill"),    category: DICT_CAT.VIOLENCE,          level: DICT_LEVEL.WARN },
  { re: leetPattern("rape"),    category: DICT_CAT.SEXUAL_HARASSMENT,  level: DICT_LEVEL.BLOCKED },
  { re: leetPattern("terror"),  category: DICT_CAT.TERRORISM,         level: DICT_LEVEL.WARN },
  { re: leetPattern("sex"),     category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("nude"),    category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("pedo"),    category: DICT_CAT.CHILD_SAFETY,       level: DICT_LEVEL.CRITICAL },
  { re: leetPattern("bomb"),    category: DICT_CAT.TERRORISM,         level: DICT_LEVEL.WARN },
  { re: leetPattern("drugs"),   category: DICT_CAT.DRUG_TRAFFICKING,  level: DICT_LEVEL.WARN },
  { re: leetPattern("nazi"),    category: DICT_CAT.HATE_SPEECH,        level: DICT_LEVEL.BLOCKED },
  { re: leetPattern("fuck"),    category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("dick"),    category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("cock"),    category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("pussy"),   category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.WARN },
  { re: leetPattern("nigg"),    category: DICT_CAT.HATE_SPEECH,        level: DICT_LEVEL.CRITICAL },
];

// ─── Master dictionary entry list ─────────────────────────────────────────────
export const THREAT_DICTIONARY = [
  // ── CRITICAL TIER ──
  { terms: TERRORISM_CRITICAL,   category: DICT_CAT.TERRORISM,         level: DICT_LEVEL.CRITICAL },
  { terms: WEAPONS_CRITICAL,     category: DICT_CAT.WEAPONS,           level: DICT_LEVEL.CRITICAL },
  { terms: CHILD_SAFETY_CRITICAL,category: DICT_CAT.CHILD_SAFETY,       level: DICT_LEVEL.CRITICAL },
  { terms: HATE_SPEECH_CRITICAL, category: DICT_CAT.HATE_SPEECH,        level: DICT_LEVEL.CRITICAL },
  { terms: DRUG_CRITICAL,        category: DICT_CAT.DRUG_TRAFFICKING,  level: DICT_LEVEL.CRITICAL },
  { terms: TRAFFICKING_CRITICAL, category: DICT_CAT.HUMAN_TRAFFICKING, level: DICT_LEVEL.CRITICAL },
  { terms: VIOLENCE_CRITICAL,    category: DICT_CAT.VIOLENCE,          level: DICT_LEVEL.CRITICAL },

  // ── BLOCKED TIER ──
  { terms: HATE_SPEECH_BLOCKED,      category: DICT_CAT.HATE_SPEECH,        level: DICT_LEVEL.BLOCKED },
  { terms: VIOLENCE_BLOCKED,         category: DICT_CAT.VIOLENCE,          level: DICT_LEVEL.BLOCKED },
  { terms: EXPLICIT_BLOCKED,         category: DICT_CAT.EXPLICIT,           level: DICT_LEVEL.BLOCKED },
  { terms: SEXUAL_HARASSMENT_BLOCKED,category: DICT_CAT.SEXUAL_HARASSMENT,  level: DICT_LEVEL.BLOCKED },

  // ── WARN TIER ──
  { terms: TERRORISM_WARN,  category: DICT_CAT.TERRORISM,        level: DICT_LEVEL.WARN },
  { terms: SELF_HARM_WARN,  category: DICT_CAT.SELF_HARM,        level: DICT_LEVEL.WARN },
  { terms: HACKING_WARN,    category: DICT_CAT.ILLEGAL_HACKING,  level: DICT_LEVEL.WARN },
  { terms: FRAUD_WARN,      category: DICT_CAT.FRAUD,            level: DICT_LEVEL.WARN },
];

// ─── Compiled patterns cache ──────────────────────────────────────────────────
let _compiledPatterns = null;

function getCompiledPatterns() {
  if (_compiledPatterns) return _compiledPatterns;

  _compiledPatterns = THREAT_DICTIONARY.map(({ terms, category, level }) => ({
    re: words(terms),
    category,
    level,
  }));

  // Add leet-speak patterns
  _compiledPatterns.push(...LEET_PATTERNS);

  return _compiledPatterns;
}

// ─── Normalizer: strips obfuscation before matching ──────────────────────────
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[*@#$!%^&]/g, "")     // strip special chars used to censor
    .replace(/\s{2,}/g, " ")         // collapse whitespace
    .replace(/(.)\1{3,}/g, "$1$1")   // collapse runs (haaate → haate)
    .trim();
}

// ─── Main export: scan text against full dictionary ──────────────────────────
/**
 * Scan text against the complete threat dictionary.
 * Returns the HIGHEST severity match found, or null if clean.
 *
 * @param {string} text
 * @returns {{ level: string, category: string, reason: string, matchedTerm?: string } | null}
 */
export function scanAgainstDictionary(text) {
  if (!text || typeof text !== "string") return null;

  const normalized = normalize(text);
  const patterns   = getCompiledPatterns();

  // Priority order: CRITICAL → BLOCKED → WARN
  let warnMatch   = null;
  let blockMatch  = null;

  for (const { re, category, level } of patterns) {
    const match = normalized.match(re);
    if (match) {
      if (level === DICT_LEVEL.CRITICAL) {
        return {
          level,
          category,
          reason: getCategoryReason(category),
          matchedTerm: match[0]?.trim(),
        };
      }
      if (level === DICT_LEVEL.BLOCKED && !blockMatch) {
        blockMatch = { level, category, reason: getCategoryReason(category), matchedTerm: match[0]?.trim() };
      }
      if (level === DICT_LEVEL.WARN && !warnMatch) {
        warnMatch = { level, category, reason: getCategoryReason(category), matchedTerm: match[0]?.trim() };
      }
    }
  }

  return blockMatch || warnMatch || null;
}

// ─── Category messages ────────────────────────────────────────────────────────
export function getCategoryReason(category) {
  const map = {
    [DICT_CAT.TERRORISM]:         "Content related to terrorism, extremism, or attack planning is strictly prohibited.",
    [DICT_CAT.WEAPONS]:           "Content involving illegal weapons, explosives, or WMDs is prohibited.",
    [DICT_CAT.CHILD_SAFETY]:      "Content that exploits or endangers children is illegal and will be reported.",
    [DICT_CAT.HATE_SPEECH]:       "Hate speech, slurs, and extremist content are not permitted.",
    [DICT_CAT.DRUG_TRAFFICKING]:  "Drug trafficking coordination is illegal and prohibited.",
    [DICT_CAT.HUMAN_TRAFFICKING]: "Human trafficking facilitation is illegal and will be reported.",
    [DICT_CAT.VIOLENCE]:          "Credible threats of violence are prohibited and will be reported.",
    [DICT_CAT.EXPLICIT]:          "Explicit sexual content is not permitted on this professional platform.",
    [DICT_CAT.SEXUAL_HARASSMENT]: "Sexual harassment is strictly prohibited and will be reported.",
    [DICT_CAT.SELF_HARM]:         "Content encouraging self-harm will be reviewed by our safety team.",
    [DICT_CAT.ILLEGAL_HACKING]:   "Coordination of illegal hacking activities is prohibited.",
    [DICT_CAT.FRAUD]:             "Fraud coordination is illegal and prohibited.",
  };
  return map[category] || "This content violates codesuu community guidelines.";
}

// ─── Export language list for UI display ─────────────────────────────────────
export const COVERED_LANGUAGES = [
  "English", "Spanish", "French", "German", "Portuguese",
  "Arabic (romanized)", "Hindi (romanized)", "Russian (romanized)",
  "Italian", "Turkish",
];

export const TOTAL_TERM_COUNT =
  TERRORISM_CRITICAL.length + WEAPONS_CRITICAL.length + CHILD_SAFETY_CRITICAL.length +
  HATE_SPEECH_CRITICAL.length + DRUG_CRITICAL.length + TRAFFICKING_CRITICAL.length +
  VIOLENCE_CRITICAL.length + HATE_SPEECH_BLOCKED.length + VIOLENCE_BLOCKED.length +
  EXPLICIT_BLOCKED.length + SEXUAL_HARASSMENT_BLOCKED.length + TERRORISM_WARN.length +
  SELF_HARM_WARN.length + HACKING_WARN.length + FRAUD_WARN.length + LEET_PATTERNS.length;
