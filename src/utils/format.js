export const formatPersen = (v) =>
  v === null || v === undefined ? "-" : `${Number(v).toFixed(1)}%`;
export function ambilInisial(nama) {
  if (!nama || typeof nama !== "string") return "--";

  const kataBersih = nama
    .replace(/\b(dr|prof|ir|hj|h|ns|apt|s\.?\w+|m\.?\w+)\b\.?/gi, " ")
    .replace(/[^a-zA-Z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (kataBersih.length === 0) return "--";
  if (kataBersih.length === 1) {
    return kataBersih[0].slice(0, 2).toUpperCase();
  }

  return (
    kataBersih[0][0] + kataBersih[kataBersih.length - 1][0]
  ).toUpperCase();
}
