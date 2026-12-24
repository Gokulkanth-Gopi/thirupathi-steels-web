import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [
  ...nextVitals,
  // New in Next 16. The admin pages load their data in effects, which works; worth tidying, not an error.
  { rules: { 'react-hooks/set-state-in-effect': 'warn' } },
];

export default config;
