// A tokenizer for the PB Ranked engine's minified JavaScript, made for align-names.js: it finds every identifier and tells a variable
// (a name the minifier renames) from a property or an object key (names it keeps), so two builds of the engine can be lined up
// token by token. Not a full JavaScript parser: it knows what esbuild's minified output uses (template literals with ${...}, regular
// expressions after an operator or a keyword, object literals versus blocks), which is enough for the engine bundle.

// reserved words only: the minifier may name a variable "of", "as" or "get", so those stay names here
const KEYWORDS = new Set(
  (
    'break case catch class const continue debugger default delete do else export extends finally for function if import in ' +
    'instanceof let new return super switch this throw try typeof var void while with yield await null true false'
  ).split(' '),
);
// after these keywords a "{" opens a block, not an object literal
const BLOCK_KEYWORDS = new Set('else do try finally'.split(' '));
const PUNCTUATORS = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>',
];
const IDENTIFIER = /[A-Za-z_$\u0080-\uffff][\w$\u0080-\uffff]*/y;
const NUMBER = /(?:0[xXbBoO][0-9a-fA-F_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?)/y;

/**
 * Splits minified JavaScript into tokens.
 * @param {string} code
 * @returns {{ start: number, end: number, kind: string, text: string }[]} kind: 'id' (a variable's name), 'prop' (a property after
 *   "." or an object key / method name), 'kw' (a keyword), 'punct', 'num', 'str', 'tmpl' (a template literal's text), 'regex'
 */
function tokenize(code) {
  const tokens = [];
  // the open brackets, innermost last: for a "{", what it is: 'object' (object literal or destructuring pattern), 'class' (a class
  // body), 'block', or 'template' (a ${); "(" and "[" as themselves, so a name inside f(a,b) in an object is not taken for a key
  const braces = [];
  let i = 0;
  let classPending = false; // a "class" keyword was seen and its body's "{" is still to come
  const last = () => tokens[tokens.length - 1];
  const push = (kind, start, end) => tokens.push({ start, end, kind, text: code.slice(start, end) });

  function regexAllowed() {
    const t = last();
    if (!t) return true;
    if (t.kind === 'kw') return !['this', 'super', 'null', 'true', 'false'].includes(t.text);
    if (t.kind === 'punct') return ![')', ']'].includes(t.text);
    return false;
  }

  function braceKind() {
    if (classPending) return 'class';
    const t = last();
    if (!t) return 'block';
    if (t.kind === 'kw') return BLOCK_KEYWORDS.has(t.text) ? 'block' : 'object';
    if (t.kind !== 'punct') return 'block'; // after a name: `function f(){`, `class{`
    if (t.text === ':') return colonOpensBlock() ? 'block' : 'object';
    return [')', ';', '{', '}', '=>'].includes(t.text) ? 'block' : 'object';
  }

  // "{" after ":" is a block after `case x:`, `default:` or a label, an object after a key or a ternary's "?"
  function colonOpensBlock() {
    let depth = 0;
    for (let k = tokens.length - 2; k >= 0; k--) {
      const t = tokens[k];
      if (t.kind === 'kw' && depth === 0 && (t.text === 'case' || t.text === 'default')) return true;
      if (t.kind !== 'punct') continue;
      if (t.text === ')' || t.text === ']' || t.text === '}') depth++;
      else if (t.text === '(' || t.text === '[' || t.text === '{') {
        if (depth-- === 0) return false; // the enclosing bracket: a key's ":" in an object
      } else if (depth === 0 && (t.text === '?' || t.text === ',')) return false;
      else if (depth === 0 && t.text === ';') return true; // a label
    }
    return true;
  }

  // the text of a template literal from start (its "`", or the "}" ending a ${...}), up to and with "`" or "${"
  function scanTemplate(start) {
    while (i < code.length) {
      const c = code[i];
      if (c === '\\') i += 2;
      else if (c === '`') {
        push('tmpl', start, ++i);
        return;
      } else if (c === '$' && code[i + 1] === '{') {
        i += 2;
        push('tmpl', start, i);
        braces.push('template');
        return;
      } else i++;
    }
    throw new Error(`unterminated template literal at ${start}`);
  }

  while (i < code.length) {
    const c = code[i];
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') {
      i++;
      continue;
    }
    const start = i;
    if (c === '/' && code[i + 1] === '/') {
      i = code.indexOf('\n', i);
      if (i < 0) i = code.length;
      continue;
    }
    if (c === '/' && code[i + 1] === '*') {
      i = code.indexOf('*/', i + 2) + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      for (i++; code[i] !== c; i++) {
        if (i >= code.length) throw new Error(`unterminated string at ${start}`);
        if (code[i] === '\\') i++;
      }
      push('str', start, ++i);
      continue;
    }
    if (c === '`') {
      i++;
      scanTemplate(start);
      continue;
    }
    if (c === '}' && braces[braces.length - 1] === 'template') {
      braces.pop();
      i++;
      scanTemplate(start);
      continue;
    }
    if (c === '/' && regexAllowed()) {
      let inClass = false;
      for (i++; inClass || code[i] !== '/'; i++) {
        if (i >= code.length) throw new Error(`unterminated regular expression at ${start}`);
        if (code[i] === '\\') i++;
        else if (code[i] === '[') inClass = true;
        else if (code[i] === ']') inClass = false;
      }
      for (i++; /[a-z]/.test(code[i]); i++);
      push('regex', start, i);
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(code[i + 1]))) {
      NUMBER.lastIndex = i;
      NUMBER.exec(code);
      i = NUMBER.lastIndex;
      push('num', start, i);
      continue;
    }
    if (c === '#') {
      IDENTIFIER.lastIndex = i + 1;
      IDENTIFIER.exec(code);
      i = IDENTIFIER.lastIndex;
      push('prop', start, i);
      continue;
    }
    IDENTIFIER.lastIndex = i;
    if (IDENTIFIER.exec(code)) {
      i = IDENTIFIER.lastIndex;
      const text = code.slice(start, i);
      const before = last();
      if (before && before.kind === 'punct' && (before.text === '.' || before.text === '?.')) push('prop', start, i);
      else if (KEYWORDS.has(text) && !(before && before.kind === 'punct' && before.text === '.')) {
        push('kw', start, i);
        if (text === 'class') classPending = true;
      } else push('id', start, i);
      continue;
    }
    const punct = PUNCTUATORS.find((p) => code.startsWith(p, i) && !(p === '?.' && /[0-9]/.test(code[i + 2]))) || c;
    i += punct.length;
    const inside = braces[braces.length - 1]; // the bracket the name before this punctuator stands in, before "}" closes it
    if (punct === '{') {
      braces.push(braceKind());
      classPending = false;
    } else if (punct === '(' || punct === '[') braces.push(punct);
    else if (punct === '}' || punct === ')' || punct === ']') braces.pop();
    push('punct', start, i);
    if (punct === ':' && tokens[tokens.length - 2].text === 'class') classPending = false; // `{class:...}`: a key
    markKey(tokens, inside);
  }
  return tokens;
}

// When a ":" "(" "," "}" or "=" follows a name in an object literal or a class body, that name was a key (or a method's name),
// which the minifier keeps: called after each punctuator, with the kind of the brace the tokens are in.
function markKey(tokens, brace) {
  const n = tokens.length;
  const punct = tokens[n - 1].text;
  const name = tokens[n - 2];
  const before = tokens[n - 3];
  if (!name || name.kind !== 'id' || !before) return;
  const opens = (t) => t && t.kind === 'punct' && ['{', ','].includes(t.text);
  const afterOpen = opens(before);
  // `{*name(`, `{get name(`, `{async name(`: a method, when that word itself follows "{" or ","
  const afterMethodWord = (before.text === '*' || ['get', 'set', 'async'].includes(before.text)) && opens(tokens[n - 4]);
  if (brace === 'object') {
    if (afterOpen && punct === ':') name.kind = 'prop';
    else if (afterOpen && ['}', ',', '='].includes(punct)) name.shorthand = true; // `{a}`: key and variable both
    else if ((afterOpen || afterMethodWord) && punct === '(') name.kind = 'prop';
  } else if (brace === 'class') {
    const memberStart = before.kind === 'punct' ? ['{', '}', ';', '*'].includes(before.text) : ['static', 'get', 'set', 'async'].includes(before.text);
    if (memberStart && ['(', '=', ';', '}'].includes(punct)) name.kind = 'prop';
  }
}

module.exports = { tokenize };
