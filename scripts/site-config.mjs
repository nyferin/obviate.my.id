export const SITE = 'https://obviate.my.id';
export const SITE_NAME = 'OBVIATE';
export const SITE_DESCRIPTION = 'Writing from OBVIATE.';
export const DEFAULT_IMAGE = `${SITE}/Obviate.png`;

export const DEFAULT_AUTHOR = {
  name: 'Anthony Febrian Aria Sena',
  handle: '@nyferin',
  url: '/about/',
  avatar: '/favicon.svg',
  bio: 'Security analyst, engineer, and friendly neighborhood IT guy based in Jakarta.',
};

// Populate repo, repoId, category, and categoryId to activate live Giscus comments & reactions.
export const GISCUS = {
  repo: '',
  repoId: '',
  category: '',
  categoryId: '',
  mapping: 'pathname',
  reactionsEnabled: '1',
};

export const DISCUSS_LINKS = [
  { label: 'Mastodon', href: 'https://social.gnuweeb.org/@nyferin' },
  { label: 'Email', href: 'mailto:nyferin@proton.me' },
];
