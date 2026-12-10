export const formatPersen = (v) =>
  v === null || v === undefined ? "-" : `${Number(v).toFixed(1)}%`;
