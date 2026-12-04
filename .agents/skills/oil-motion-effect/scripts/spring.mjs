#!/usr/bin/env node
import { pathToFileURL } from 'node:url';

export const PRESETS = {
  snap: { response: 0.28, bounce: 0.12, use: 'Toggles, active tab indicators, checkboxes, small controls' },
  glide: { response: 0.42, bounce: 0, use: 'Panels, drawers, dialogs, expand/collapse containers' },
  flow: { response: 0.5, bounce: 0, use: 'View transitions, large spatial shifts, hero focal motion' },
  pop: { response: 0.32, bounce: 0.32, use: 'Small items only: badges, likes, success checkmarks' },
};

export const EASINGS = {
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  'in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
  exit: 'cubic-bezier(0.55, 0, 1, 0.45)',
};

export const FORMATS = [
  'css', 'tailwind', 'motion', 'react-spring', 'reanimated',
  'gsap', 'swiftui', 'uikit', 'compose', 'flutter',
];

const SETTLE = 0.005;

export function fromPhysics({ stiffness, damping, mass = 1 }) {
  if (!Number.isFinite(stiffness) || stiffness <= 0) throw new Error('stiffness must be > 0');
  if (!Number.isFinite(mass) || mass <= 0) throw new Error('mass must be > 0');
  if (!Number.isFinite(damping) || damping < 0) throw new Error('damping must be >= 0');
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  return { response: (2 * Math.PI) / omega, bounce: Math.max(0, 1 - zeta) };
}

export function spring({ response, bounce = 0 }) {
  if (!(response > 0)) throw new Error('response must be > 0 (seconds)');
  if (!(bounce >= 0 && bounce < 1)) throw new Error('bounce must be in [0, 1)');
  const omega = (2 * Math.PI) / response;
  const dampingRatio = 1 - bounce;
  const position = (t) => {
    if (dampingRatio >= 1) return 1 - Math.exp(-omega * t) * (1 + omega * t);
    const wd = omega * Math.sqrt(1 - dampingRatio * dampingRatio);
    return 1 - Math.exp(-dampingRatio * omega * t) * (Math.cos(wd * t) + ((dampingRatio * omega) / wd) * Math.sin(wd * t));
  };
  let duration = 0;
  for (let t = 4; t >= 0; t -= 0.001) {
    if (Math.abs(1 - position(t)) > SETTLE) { duration = t + 0.001; break; }
  }
  const samples = Math.min(40, Math.max(12, Math.round((duration * 1000) / 16)));
  const points = [];
  let overshoot = 0;
  for (let i = 0; i <= samples; i++) {
    const val = i === samples ? 1 : position((duration * i) / samples);
    overshoot = Math.max(overshoot, val - 1);
    points.push(Number(val.toFixed(4)));
  }
  const stiffness = (2 * Math.PI / response) ** 2;
  const damping = 2 * dampingRatio * Math.sqrt(stiffness);
  return {
    response: Number(response.toFixed(4)),
    bounce: Number(bounce.toFixed(4)),
    dampingRatio: Number(dampingRatio.toFixed(4)),
    stiffness: Number(stiffness.toFixed(1)),
    damping: Number(damping.toFixed(2)),
    mass: 1,
    durationMs: Math.round(duration * 1000),
    overshootPct: Number((overshoot * 100).toFixed(1)),
    points,
    linear: `linear(${points.join(', ')})`,
  };
}

const gsapPath = (pts) => pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${Number((i / (pts.length - 1)).toFixed(4))},${y}`).join(' ');

export function formatSpring(s, format = 'css', name = 'custom') {
  if (!FORMATS.includes(format)) throw new Error(`Unknown format "${format}". Choose: ${FORMATS.join(', ')}`);
  const safeName = String(name || '').trim() || 'custom';
  const durSec = Number((s.durationMs / 1000).toFixed(3));
  const cap = safeName[0].toUpperCase() + safeName.slice(1);
  const path = gsapPath(s.points);
  const map = {
    css: {
      code: `/* Duration ${s.durationMs}ms | Overshoot ${s.overshootPct}% | Stiffness ${s.stiffness} / Damping ${s.damping} */\ntransition-timing-function: ${s.linear};\ntransition-duration: ${s.durationMs}ms;`,
      timingFunction: s.linear,
      duration: `${s.durationMs}ms`,
    },
    tailwind: {
      code: `/* Tailwind v4 */\n@theme {\n  --ease-spring-${safeName}: ${s.linear};\n}\n/* Usage: class="transition-[transform,opacity] ease-spring-${safeName} duration-[${s.durationMs}ms]" */\n\n// Tailwind v3\ntransitionTimingFunction: { "spring-${safeName}": "${s.linear}" }`,
      themeVar: `--ease-spring-${safeName}`,
      utility: `ease-spring-${safeName} duration-[${s.durationMs}ms]`,
    },
    motion: { code: `{ type: "spring", stiffness: ${s.stiffness}, damping: ${s.damping}, mass: 1 }`, type: 'spring', stiffness: s.stiffness, damping: s.damping, mass: 1 },
    'react-spring': { code: `{ tension: ${s.stiffness}, friction: ${s.damping}, mass: 1 }`, tension: s.stiffness, friction: s.damping, mass: 1 },
    reanimated: { code: `withSpring(v, { stiffness: ${s.stiffness}, damping: ${s.damping}, mass: 1 })`, fn: 'withSpring' },
    gsap: { code: `const spring${cap}Points = [${s.points.join(', ')}];\nCustomEase.create("spring-${safeName}", "${path}");\ngsap.to(target, { x: 100, duration: ${durSec}, ease: "spring-${safeName}" });`, svgPath: path, duration: durSec },
    swiftui: { code: `.spring(duration: ${s.response}, bounce: ${s.bounce})`, duration: s.response, bounce: s.bounce },
    uikit: { code: `let timing = UISpringTimingParameters(dampingRatio: ${s.dampingRatio}, initialVelocity: .zero)\nlet animator = UIViewPropertyAnimator(duration: ${s.response}, timingParameters: timing)` },
    compose: { code: `spring(dampingRatio = ${s.dampingRatio}f, stiffness = ${s.stiffness}f)` },
    flutter: { code: `const spring = SpringDescription(mass: 1, stiffness: ${s.stiffness}, damping: ${s.damping});\nfinal simulation = SpringSimulation(spring, 0.0, 1.0, 0.0);` },
  };
  return { ...s, ...map[format], format };
}

function formatTokens(format = 'css') {
  const entries = Object.entries(PRESETS).map(([n, p]) => [n, { ...formatSpring(spring(p), format, n), use: p.use }]);
  if (format === 'css') {
    return [':root {', ...entries.flatMap(([n, s]) => [`  /* ${n}: ${s.use} (overshoot ${s.overshootPct}%) */`, `  --spring-${n}: ${s.linear};`, `  --spring-${n}-duration: ${s.durationMs}ms;`]), ...Object.entries(EASINGS).map(([n, v]) => `  --ease-${n}: ${v};`), '}'].join('\n');
  }
  if (format === 'tailwind') {
    return ['@theme {', ...entries.flatMap(([n, s]) => [`  /* ${n}: ${s.use} (${s.durationMs}ms) */`, `  --ease-spring-${n}: ${s.linear};`]), ...Object.entries(EASINGS).map(([n, v]) => `  --ease-${n}: ${v};`), '}'].join('\n');
  }
  if (format === 'motion') {
    return ['export const springs = {', ...entries.map(([n, s]) => `  ${n}: { type: "spring", stiffness: ${s.stiffness}, damping: ${s.damping}, mass: 1 }, // ${s.use}`), '};', '', 'export const easings = { out: [0.23, 1, 0.32, 1], inOut: [0.77, 0, 0.175, 1], exit: [0.55, 0, 1, 0.45] };'].join('\n');
  }
  return entries.map(([n, s]) => `// ${n}: ${s.use}\n${s.code}`).join('\n\n');
}

function parseArgs(argv) {
  const args = { json: argv.includes('--json'), format: 'css', tokens: argv.includes('--tokens') };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (['--response', '--bounce', '--stiffness', '--damping', '--mass'].includes(k)) {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val)) throw new Error(`${k} requires a numeric value`);
      args[k.slice(2)] = val;
    } else if (k === '--format') {
      args.format = argv[++i];
      if (!args.format || args.format.startsWith('--')) throw new Error(`--format requires one of: ${FORMATS.join(', ')}`);
    } else if (k === '--tokens' || k === '--json') continue;
    else if (!k.startsWith('--')) args.preset = k;
    else throw new Error(`Unknown option: ${k}`);
  }
  return args;
}

function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('-h') || argv.includes('--help')) {
    console.log(`Usage: node spring.mjs <${Object.keys(PRESETS).join('|')}> | --response sec [--bounce 0-0.9] | --stiffness N --damping N [--mass N] | --tokens [--format ${FORMATS.join('|')}] [--json]`);
    process.exit(argv.length ? 0 : 2);
  }
  const args = parseArgs(argv);
  if (!FORMATS.includes(args.format)) throw new Error(`Unknown format "${args.format}". Choose: ${FORMATS.join(', ')}`);
  if (args.tokens) {
    if (args.json) {
      console.log(JSON.stringify(Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, { ...formatSpring(spring(p), args.format, k), use: p.use }])), null, 2));
    } else console.log(formatTokens(args.format));
    return;
  }
  let input, name = 'custom';
  if (args.preset) {
    input = PRESETS[args.preset];
    if (!input) throw new Error(`Unknown preset "${args.preset}". Choose: ${Object.keys(PRESETS).join(', ')}`);
    name = args.preset;
  } else if (args.stiffness !== undefined && args.damping !== undefined) input = fromPhysics(args);
  else if (args.response !== undefined) input = { response: args.response, bounce: args.bounce ?? 0 };
  else throw new Error('Provide a preset name, --response, or both --stiffness and --damping');
  const out = formatSpring(spring(input), args.format, name);
  console.log(args.json ? JSON.stringify(out, null, 2) : out.code);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (err) { console.error(err.message); process.exit(1); }
}
