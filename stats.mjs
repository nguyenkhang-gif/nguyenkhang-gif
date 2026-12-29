// Draws the stats card for the README, light and dark. Run by .github/workflows/snake.yml
import { mkdirSync, writeFileSync } from "node:fs";

const login = process.env.GITHUB_REPOSITORY_OWNER;
const query = `query($login: String!) { user(login: $login) {
  contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount } } } }
  pullRequests { totalCount }
  repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { totalCount nodes { languages(first: 10) { edges { size node { name color } } } } }
} }`;
const res = await fetch("https://api.github.com/graphql", { method: "POST", headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` }, body: JSON.stringify({ query, variables: { login } }) });
const { data, errors } = await res.json();
if (!data?.user) throw new Error(`GitHub answered ${res.status}: ${JSON.stringify(errors)}`); // fails the run, so the last good card stays

const { contributionsCollection: { contributionCalendar: year }, pullRequests, repositories } = data.user;
const days = year.weeks.flatMap((w) => w.contributionDays).filter((d) => d.contributionCount).length;
const facts = [["Contributions, last year", year.totalContributions], ["Active days", days], ["Pull requests", pullRequests.totalCount], ["Public projects", repositories.totalCount]];

const size = new Map(), color = {};
for (const { size: n, node } of repositories.nodes.flatMap((r) => r.languages.edges)) { size.set(node.name, (size.get(node.name) ?? 0) + n); color[node.name] = node.color ?? "#8b949e"; }
const top = [...size].sort((a, b) => b[1] - a[1]).slice(0, 6), sum = top.reduce((s, [, n]) => s + n, 0) || 1;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

let x = 24;
const bar = top.map(([name, n]) => { const w = (n / sum) * 752, r = `<rect x="${x.toFixed(1)}" y="112" width="${w.toFixed(1)}" height="10" fill="${color[name]}"/>`; x += w; return r; }).join("");
const card = (ink, soft, line) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 190" width="800" height="190" role="img" aria-label="${facts.map(([k, v]) => `${k}: ${v}`).join(". ")}" font-family="-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<rect x="0.5" y="0.5" width="799" height="189" rx="8" fill="none" stroke="${line}"/>
${facts.map(([k, v], i) => `<text x="${24 + i * 194}" y="54" font-size="30" font-weight="600" fill="${ink}">${v.toLocaleString("en")}</text><text x="${24 + i * 194}" y="78" font-size="14" fill="${soft}">${k}</text>`).join("\n")}
<clipPath id="r"><rect x="24" y="112" width="752" height="10" rx="5"/></clipPath><g clip-path="url(#r)">${bar}</g>
${top.map(([name, n], i) => `<circle cx="${29 + i * 126}" cy="151" r="5" fill="${color[name]}"/><text x="${40 + i * 126}" y="156" font-size="13" fill="${soft}">${esc(name)} ${Math.round((n / sum) * 100)}%</text>`).join("\n")}
</svg>`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/stats.svg", card("#1f2328", "#59636e", "#d1d9e0"));
writeFileSync("dist/stats-dark.svg", card("#f0f6fc", "#9198a1", "#3d444d"));
