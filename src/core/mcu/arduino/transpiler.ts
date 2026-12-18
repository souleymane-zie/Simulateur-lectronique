/**
 * Transpileur « Arduino C++ » → JavaScript asynchrone.
 *
 * Ce n'est PAS un compilateur C++ : c'est une suite de transformations
 * textuelles qui couvre le sous-ensemble utilisé par les sketchs débutants
 * (voir docs/SKETCH_LANGUAGE.md). Principes :
 *  - chaînes et commentaires sont masqués avant transformation puis restaurés ;
 *  - les types C deviennent `let`/`const` ;
 *  - chaque fonction utilisateur devient `async function` et chaque appel
 *    d'une fonction utilisateur ou bloquante (delay…) est préfixé par `await` ;
 *  - un `await __yield()` est inséré au début de chaque boucle pour que les
 *    boucles infinies ne bloquent pas la simulation.
 *
 * Le code produit est le corps d'une fonction dont les paramètres sont l'API
 * Arduino (voir runtime.ts) et qui retourne `{ setup, loop }`.
 */

export interface TranspileResult {
  code: string;
  functions: string[];
  includes: string[];
}

import { LIBRARY_CLASSES } from './libs';

export { LIBRARY_CLASSES };

/** Fonctions de l'API qui « bloquent » et doivent être attendues. */
const ASYNC_API = ['delay', 'delayMicroseconds', 'pulseIn', '__yield'];
/** Méthodes de bibliothèques bloquantes : `obj.step(…)` devient `await obj.step(…)`. */
const ASYNC_METHODS = ['requestTemperatures', 'step', 'runToPosition', 'runToNewPosition'];

const INT_TYPES = [
  'int',
  'long',
  'short',
  'byte',
  'word',
  'size_t',
  'uint8_t',
  'uint16_t',
  'uint32_t',
  'uint64_t',
  'int8_t',
  'int16_t',
  'int32_t',
  'int64_t',
];
const OTHER_TYPES = ['void', 'float', 'double', 'bool', 'boolean', 'char', 'String', 'auto'];
const TYPE_WORDS = [...INT_TYPES, ...OTHER_TYPES];

const QUALIFIERS = '(?:(?:const|static|volatile|unsigned|signed)\\s+)*';
const BASE = `(?:unsigned|signed|${TYPE_WORDS.join('|')})(?:\\s+(?:long|int))*\\b`;
/** Un type C complet, ex. `const unsigned long`, `char`, `uint8_t`. */
const TYPE = `${QUALIFIERS}${BASE}`;
/** Séparateur entre le type et l'identifiant (espaces, pointeurs, références). */
const SEP = `(?:\\s*[*&]+\\s*|\\s+)`;
const IDENT = '[A-Za-z_]\\w*';

const isConst = (type: string) => /\bconst\b/.test(type);
const isIntType = (type: string) =>
  new RegExp(`\\b(?:${INT_TYPES.join('|')}|unsigned|signed)\\b`).test(type) &&
  !/\b(?:float|double)\b/.test(type);

function defaultValue(type: string, pointer: boolean) {
  if (/\bString\b/.test(type) || (pointer && /\bchar\b/.test(type))) return '""';
  if (/\b(?:bool|boolean)\b/.test(type)) return 'false';
  return '0';
}

// ---------------------------------------------------------------- masquage

interface Masked {
  text: string;
  strings: string[];
  chars: string[];
}

/** Remplace chaînes et caractères par des marqueurs, supprime les commentaires (en gardant les retours ligne). */
function mask(src: string): Masked {
  const strings: string[] = [];
  const chars: string[] = [];
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      const lit = src.slice(i, j + 1);
      if (c === '"') out += `__STR${strings.push(lit) - 1}__`;
      else out += `__CHR${chars.push(lit) - 1}__`;
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return { text: out, strings, chars };
}

const ESCAPES: Record<string, number> = { n: 10, r: 13, t: 9, '0': 0, '\\': 92, "'": 39, '"': 34 };

function charCode(lit: string): number {
  const body = lit.slice(1, -1);
  if (body.startsWith('\\')) return ESCAPES[body[1]] ?? body.charCodeAt(1);
  return body.charCodeAt(0) || 0;
}

function unmask(text: string, m: Masked): string {
  return text
    .replace(/(\.(?:print|println|write)\s*\(\s*)__CHR(\d+)__(\s*\))/g, (_s, pre, i, post) => {
      // Serial.print('x') affiche le caractère : on garde une chaîne.
      return `${pre}String.fromCharCode(${charCode(m.chars[Number(i)])})${post}`;
    })
    .replace(/__CHR(\d+)__/g, (_s, i) => String(charCode(m.chars[Number(i)])))
    .replace(/__STR(\d+)__/g, (_s, i) => m.strings[Number(i)]);
}

// ---------------------------------------------------------------- helpers

/** Indice de la parenthèse/accolade fermante correspondant à `open` à la position `start`. */
function matching(text: string, start: number, open: string, close: string): number {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i;
  }
  return -1;
}

function hasTopLevelComma(expr: string) {
  let depth = 0;
  for (const c of expr) {
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) return true;
  }
  return false;
}

function convertParams(params: string): string {
  const p = params.trim();
  if (!p || p === 'void') return '';
  return p
    .split(',')
    .map((part) => {
      const [decl, def] = part.split('=');
      const name = decl.replace(/\[[^\]]*\]/g, '').match(new RegExp(`(${IDENT})\\s*$`));
      if (!name) throw new Error(`Paramètre non reconnu : « ${part.trim()} »`);
      return def !== undefined ? `${name[1]} = ${def.trim()}` : name[1];
    })
    .join(', ');
}

// ---------------------------------------------------------------- transformations

function preprocessor(text: string, includes: string[], strings: string[]): string {
  return text.replace(/^[ \t]*#[ \t]*(\w+)(.*)$/gm, (_line, directive: string, rest: string) => {
    if (directive === 'include') {
      const str = rest.match(/__STR(\d+)__/);
      const lib = str ? strings[Number(str[1])].slice(1, -1) : (rest.match(/<([^>]+)>/)?.[1] ?? rest.trim());
      includes.push(lib);
      return '';
    }
    if (directive === 'define') {
      const fn = rest.match(new RegExp(`^\\s+(${IDENT})\\(([^)]*)\\)\\s*(.*)$`));
      if (fn) return `const ${fn[1]} = (${fn[2]}) => (${fn[3].trim()});`;
      const val = rest.match(new RegExp(`^\\s+(${IDENT})\\s*(.*)$`));
      if (val && val[2].trim()) return `const ${val[1]} = ${val[2].trim()};`;
      return '';
    }
    return ''; // #ifdef, #pragma… ignorés
  });
}

function convertArrays(text: string): string {
  const re = new RegExp(`\\b(${TYPE})${SEP}(${IDENT})\\s*((?:\\[[^\\]]*\\]\\s*)+)(=\\s*)?`, 'g');
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const [whole, type, name, dims, eq] = m;
    const kw = isConst(type) ? 'const' : 'let';
    out += text.slice(last, m.index);
    last = m.index + whole.length;
    if (eq) {
      const rest = text.slice(last);
      const lead = rest.match(/^\s*/)![0].length;
      if (rest[lead] === '{') {
        const end = matching(rest, lead, '{', '}');
        const init = rest
          .slice(lead, end + 1)
          .replace(/\{/g, '[')
          .replace(/\}/g, ']');
        out += `${kw} ${name} = ${init}`;
        last += end + 1;
      } else {
        out += `${kw} ${name} = `; // ex. char msg[] = "texte";
      }
    } else {
      const sizes = [...dims.matchAll(/\[([^\]]*)\]/g)].map((d) => d[1].trim() || '0');
      out += `${kw} ${name} = __array(${sizes.join(', ')})`;
    }
  }
  return out + text.slice(last);
}

function insertLoopYields(text: string): string {
  let out = '';
  let i = 0;
  const re = /\b(while|for)\s*\(|\bdo\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0].startsWith('do')) {
      const brace = m.index + m[0].length;
      out += text.slice(i, brace) + ' await __yield();';
      i = brace;
      continue;
    }
    const open = m.index + m[0].length - 1;
    const close = matching(text, open, '(', ')');
    if (close < 0) continue;
    const after = text.slice(close + 1).match(/^\s*/)![0].length;
    const next = close + 1 + after;
    if (text[next] === '{') {
      out += text.slice(i, next + 1) + ' await __yield();';
      i = next + 1;
    } else if (text[next] === ';') {
      // while (cond); → boucle d'attente active
      out += text.slice(i, next) + '{ await __yield(); }';
      i = next + 1;
    }
    re.lastIndex = Math.max(re.lastIndex, i);
  }
  return out + text.slice(i);
}

export function transpile(source: string): TranspileResult {
  const masked = mask(source);
  const includes: string[] = [];
  const functions: string[] = [];
  let t = preprocessor(masked.text, includes, masked.strings);

  // Littéraux numériques : 1000UL, 1.5f…
  t = t.replace(/(?<![\w.])(\d+(?:\.\d*)?)(?:UL|ul|LL|ll|L|l|U|u|f|F)\b/g, '$1');
  t = t.replace(/->/g, '.');
  t = t.replace(/::/g, '.'); // Adafruit_NeoPixel::Color(...)
  t = t.replace(/([(,]\s*)&(?=[A-Za-z_])/g, '$1'); // adresse passée en argument : &Wire
  t = t.replace(/\bF\s*\(\s*(__STR\d+__)\s*\)/g, '$1');
  t = t.replace(/\bsizeof\s*\(\s*(\w+)\s*\)\s*\/\s*sizeof\s*\(\s*\1\s*\[\s*0\s*\]\s*\)/g, '$1.length');
  t = t.replace(/\bstatic_cast<[^>]+>/g, '');

  // Casts C : (int)x → __trunc(x) ; (float)x → x
  t = t.replace(
    new RegExp(`\\((${TYPE})\\s*\\*?\\)\\s*(\\([^()]*\\)|[\\w.]+(?:\\([^()]*\\))?)`, 'g'),
    (_s, type: string, operand: string) => (isIntType(type) ? `__trunc(${operand})` : operand),
  );
  // Casts restants (opérande complexe) : on les retire.
  t = t.replace(new RegExp(`\\((${TYPE})\\s*\\*?\\)`, 'g'), '');

  // Objets de bibliothèques : Servo s;  DHT dht(4, DHT22);  sensors_event_t a, g;
  t = t.replace(
    new RegExp(`\\b(${LIBRARY_CLASSES.join('|')})\\s+(${IDENT})\\s*(?:\\(([^)]*)\\))?\\s*;`, 'g'),
    (_s, cls, name, args) => `let ${name} = new ${cls}(${args ?? ''});`,
  );
  t = t.replace(
    new RegExp(`\\b(${LIBRARY_CLASSES.join('|')})\\s+(${IDENT}(?:\\s*,\\s*${IDENT})+)\\s*;`, 'g'),
    (_s, cls, names: string) =>
      `let ${names
        .split(',')
        .map((n) => `${n.trim()} = new ${cls}()`)
        .join(', ')};`,
  );

  // Définitions de fonctions.
  t = t.replace(
    new RegExp(`(^|[;}\\s])(${TYPE})${SEP}(${IDENT})\\s*\\(([^()]*)\\)\\s*\\{`, 'g'),
    (_s, pre, _type, name: string, params: string) => {
      functions.push(name);
      return `${pre}async function ${name}(${convertParams(params)}) {`;
    },
  );
  // Prototypes : void foo(int a);
  t = t.replace(new RegExp(`(^|[;}\\s])(${TYPE})${SEP}(${IDENT})\\s*\\([^()]*\\)\\s*;`, 'g'), '$1');

  t = convertArrays(t);

  // Déclarations sans initialisation : int a, b;  → let a = 0, b = 0;
  t = t.replace(
    new RegExp(`\\b(${TYPE})(${SEP})(${IDENT}(?:\\s*,\\s*${IDENT})*)\\s*;`, 'g'),
    (_s, type: string, sep: string, names: string) => {
      const def = defaultValue(type, sep.includes('*'));
      const list = names.split(',').map((n) => `${n.trim()} = ${def}`);
      return `${isConst(type) ? 'const' : 'let'} ${list.join(', ')};`;
    },
  );

  // Déclaration entière simple : int x = a / b;  → let x = __trunc(a / b);
  t = t.replace(
    new RegExp(`\\b(${TYPE})${SEP}(${IDENT})\\s*=\\s*([^;{}]+);`, 'g'),
    (s, type: string, name: string, expr: string) => {
      if (!isIntType(type) || hasTopLevelComma(expr) || !/[/*]/.test(expr)) return s;
      return `${isConst(type) ? 'const' : 'let'} ${name} = __trunc(${expr.trim()});`;
    },
  );

  // Toutes les autres déclarations.
  t = t.replace(new RegExp(`\\b(${TYPE})${SEP}(?=${IDENT})`, 'g'), (_s, type: string) =>
    isConst(type) ? 'const ' : 'let ',
  );

  // Conversions fonctionnelles : int(x), float(x)
  t = t.replace(new RegExp(`\\b(?:${INT_TYPES.join('|')})\\s*\\(`, 'g'), '__trunc(');
  t = t.replace(/\b(?:float|double)\s*\(/g, 'Number(');
  t = t.replace(/\byield\s*\(\s*\)/g, '__yield()');

  // await devant les appels de fonctions utilisateur et bloquantes.
  const awaited = [...new Set([...functions, ...ASYNC_API])];
  if (awaited.length) {
    t = t.replace(
      new RegExp(`(?<!function\\s+)(?<![.\\w])\\b(${awaited.join('|')})\\s*\\(`, 'g'),
      'await $1(',
    );
  }

  t = t.replace(
    new RegExp(`(?<![.\\w])((?:${IDENT}\\s*\\.\\s*)+)(${ASYNC_METHODS.join('|')})\\s*\\(`, 'g'),
    'await $1$2(',
  );

  t = insertLoopYields(t);

  const body =
    `${unmask(t, masked)}\n` +
    `return { setup: typeof setup === 'function' ? setup : undefined, loop: typeof loop === 'function' ? loop : undefined };`;
  return { code: body, functions, includes };
}
