import { policies } from "./data.js";

const tokens = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) || []).map((w) => w.replace(/s$/, ""));
const docs = policies.map((p) => tokens(`${p.title} ${p.text}`));

// TF-IDF keyword retrieval over the policy documents.
export function searchPolicies(query, k = 2) {
  const q = new Set(tokens(query));
  return policies
    .map((p, i) => {
      let score = 0;
      for (const t of q) {
        const tf = docs[i].filter((w) => w === t).length;
        if (tf) score += tf * Math.log(1 + docs.length / docs.filter((d) => d.includes(t)).length);
      }
      return { ...p, score };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ score, ...p }) => p);
}
