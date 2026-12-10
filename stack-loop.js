/**
 * Stack loop — monochrome tech marquee between Selected Works and Startups.
 * Black strip + local Simple Icons SVGs; pause on hover; reduced motion safe.
 */

export const STACK_ITEMS = [
  { name: 'Figma', icon: 'assets/icons/stack/figma.svg' },
  { name: 'React', icon: 'assets/icons/stack/react.svg' },
  { name: 'Next.js', icon: 'assets/icons/stack/nextdotjs.svg' },
  { name: 'TypeScript', icon: 'assets/icons/stack/typescript.svg' },
  { name: 'Tailwind', icon: 'assets/icons/stack/tailwindcss.svg' },
  { name: 'Node.js', icon: 'assets/icons/stack/nodedotjs.svg' },
  { name: 'PostgreSQL', icon: 'assets/icons/stack/postgresql.svg' },
  { name: 'Docker', icon: 'assets/icons/stack/docker.svg' },
  { name: 'GSAP', icon: 'assets/icons/stack/gsap.svg' },
  { name: 'Webflow', icon: 'assets/icons/stack/webflow.svg' },
  { name: 'Three.js', icon: 'assets/icons/stack/threedotjs.svg' },
  { name: 'React Native', icon: 'assets/icons/stack/react.svg' }
];

function normalizeItems(items) {
  return items.map((item) =>
    typeof item === 'string' ? { name: item, icon: null } : item
  );
}

function trackHtml(items) {
  return items
    .map(
      ({ name, icon }) => `
      <li class="stack-loop__item">
        <span class="stack-loop__brand">
          ${
            icon
              ? `<img class="stack-loop__icon" src="${icon}" alt="" width="44" height="44" loading="lazy" decoding="async" />`
              : ''
          }
          <span class="stack-loop__name">${name}</span>
        </span>
        <span class="stack-loop__dot" aria-hidden="true"></span>
      </li>`
    )
    .join('');
}

/**
 * @param {HTMLElement} root
 * @param {{ items?: Array<string|{name:string,icon?:string}> }} [opts]
 */
export function initStackLoop(root, opts = {}) {
  if (!root) return null;

  const items = normalizeItems(opts.items?.length ? opts.items : STACK_ITEMS);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.innerHTML = `
    <div class="stack-loop__band">
      <div class="stack-loop__viewport" data-stack-viewport>
        <ul class="stack-loop__track${reduce ? ' is-static' : ''}" data-stack-track aria-hidden="true">
          ${trackHtml(items)}
          ${reduce ? '' : trackHtml(items)}
        </ul>
      </div>
    </div>
  `;

  const viewport = root.querySelector('[data-stack-viewport]');
  const track = root.querySelector('[data-stack-track]');
  if (!viewport || !track || reduce) return { destroy() {} };

  const onEnter = () => track.classList.add('is-paused');
  const onLeave = () => track.classList.remove('is-paused');

  viewport.addEventListener('pointerenter', onEnter);
  viewport.addEventListener('pointerleave', onLeave);
  viewport.addEventListener('focusin', onEnter);
  viewport.addEventListener('focusout', (e) => {
    if (!viewport.contains(e.relatedTarget)) onLeave();
  });

  return {
    destroy() {
      viewport.removeEventListener('pointerenter', onEnter);
      viewport.removeEventListener('pointerleave', onLeave);
      viewport.removeEventListener('focusin', onEnter);
    }
  };
}
