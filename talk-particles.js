/**
 * Talk section — Particle Field (tsParticles).
 * Loads CDN once when #talk enters view.
 */

const CDN = 'https://cdn.jsdelivr.net/npm/tsparticles-slim@2.12.0/tsparticles.slim.bundle.min.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.tsParticles) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', reject);
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function mountTalkParticles() {
  const host = document.getElementById('talk-particles');
  const shell = document.getElementById('talk');
  if (!host || !shell || host.dataset.ready === '1') return;

  try {
    await loadScript(CDN);
  } catch {
    return;
  }
  if (!window.tsParticles) return;

  host.dataset.ready = '1';
  await window.tsParticles.load('talk-particles', {
    fullScreen: false,
    background: { color: { value: 'transparent' } },
    fpsLimit: 60,
    particles: {
      number: { value: 70, density: { enable: true, area: 900 } },
      color: { value: ['#ffffff', '#a3a3a3', '#3847ff'] },
      opacity: { value: { min: 0.15, max: 0.55 } },
      size: { value: { min: 1, max: 2.6 } },
      links: {
        enable: true,
        distance: 130,
        color: '#ffffff',
        opacity: 0.12,
        width: 1
      },
      move: {
        enable: true,
        speed: 0.55,
        direction: 'none',
        outModes: { default: 'out' }
      }
    },
    interactivity: {
      events: {
        onHover: { enable: true, mode: 'grab' },
        resize: true
      },
      modes: {
        grab: { distance: 150, links: { opacity: 0.35 } }
      }
    },
    detectRetina: true
  });

  // Hover only works if canvas can receive events when over empty space;
  // keep pointer-events none on host so CTAs stay clickable — grab via
  // shell mouse move is optional; leave host non-interactive for UX.
}

export function initTalkParticles() {
  const shell = document.getElementById('talk');
  if (!shell) return;

  const start = () => {
    mountTalkParticles();
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.05 }
    );
    io.observe(shell);
  } else {
    start();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTalkParticles);
} else {
  initTalkParticles();
}
