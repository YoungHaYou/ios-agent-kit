#!/usr/bin/env node
// 플러그인 구조와 설계 규칙을 검사한다. 외부 의존성 없음.
//   node scripts/validate.mjs        → 문제가 있으면 목록을 찍고 exit 1
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";

const KNOWN_TOOLS = new Set(["Read", "Write", "Edit", "Grep", "Glob", "Bash", "WebFetch", "WebSearch"]);
/** 검수 담당은 고칠 수 없어야 한다: 작성자와 검수자를 나눈 의미가 사라진다. */
const REVIEWERS = new Set(["spec-checker", "platform-diff", "concurrency-reviewer"]);
const WRITE_TOOLS = new Set(["Write", "Edit"]);

export function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) data[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { data, body: text.slice(m[0].length) };
}

/** JSON Schema 의 일부(type, required, additionalProperties:false, enum, pattern, minLength, minimum, items)만 지원. */
export function validateSchema(schema, value, path = "$") {
  const errors = [];
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: ${JSON.stringify(value)} 는 ${schema.enum.join("|")} 중 하나여야 한다`);
  const type = schema.type;
  if (type === "object") {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return [`${path}: object 가 아니다`];
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${path}.${key}: 없다`);
    for (const [key, v] of Object.entries(value)) {
      const sub = schema.properties?.[key];
      if (!sub) { if (schema.additionalProperties === false) errors.push(`${path}.${key}: 정의되지 않은 필드`); continue; }
      errors.push(...validateSchema(sub, v, `${path}.${key}`));
    }
  } else if (type === "array") {
    if (!Array.isArray(value)) return [`${path}: array 가 아니다`];
    value.forEach((v, i) => errors.push(...validateSchema(schema.items, v, `${path}[${i}]`)));
  } else if (type === "string") {
    if (typeof value !== "string") return [`${path}: string 이 아니다`];
    if (schema.minLength && value.length < schema.minLength) errors.push(`${path}: 비어 있다`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: ${schema.pattern} 형식이 아니다`);
  } else if (type === "integer") {
    if (!Number.isInteger(value)) return [`${path}: integer 가 아니다`];
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: ${schema.minimum} 이상이어야 한다`);
  }
  return errors;
}

/** 본문 "## 출력" 아래 첫 ```json 블록. 에이전트 문서의 예시가 스키마와 어긋나지 않게 한다. */
export function outputExample(body) {
  const section = body.split(/^## 출력/m)[1];
  const m = section?.match(/```json\n([\s\S]*?)\n```/);
  return m ? JSON.parse(m[1]) : null;
}

export function validateRepo(root) {
  const problems = [];
  const plugin = JSON.parse(readFileSync(join(root, ".claude-plugin/plugin.json"), "utf8"));
  const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
  for (const k of ["name", "description", "version"]) if (!plugin[k]) problems.push(`plugin.json: ${k} 없음`);
  if (!market.plugins?.some((p) => p.name === plugin.name)) problems.push(`marketplace.json: ${plugin.name} 항목 없음`);

  const agents = new Map();
  for (const file of readdirSync(join(root, "agents")).filter((f) => f.endsWith(".md"))) {
    const where = `agents/${file}`;
    const fm = parseFrontmatter(readFileSync(join(root, "agents", file), "utf8"));
    if (!fm) { problems.push(`${where}: frontmatter 없음`); continue; }
    const { name, description, tools } = fm.data;
    if (name !== basename(file, ".md")) problems.push(`${where}: name(${name}) 이 파일 이름과 다르다`);
    if (!description || description.length < 40) problems.push(`${where}: description 이 너무 짧다 (언제 부르는지 적는다)`);
    const toolList = (tools ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    if (toolList.length === 0) problems.push(`${where}: tools 를 명시하지 않았다 (전부 허용되는 것을 막는다)`);
    for (const t of toolList) if (!KNOWN_TOOLS.has(t)) problems.push(`${where}: 알 수 없는 도구 ${t}`);
    if (REVIEWERS.has(name)) for (const t of toolList) if (WRITE_TOOLS.has(t)) problems.push(`${where}: 검수 담당이 ${t} 권한을 가졌다`);
    agents.set(name, fm);
  }

  const schemaFor = { "spec-checker": "spec-check", "concurrency-reviewer": "review-findings" };
  for (const [agent, schemaName] of Object.entries(schemaFor)) {
    const fm = agents.get(agent);
    if (!fm) { problems.push(`agents/${agent}.md 없음`); continue; }
    const schemaPath = join(root, "schemas", `${schemaName}.schema.json`);
    if (!existsSync(schemaPath)) { problems.push(`schemas/${schemaName}.schema.json 없음`); continue; }
    const example = outputExample(fm.body);
    if (!example) { problems.push(`agents/${agent}.md: ## 출력 아래 json 예시 없음`); continue; }
    for (const e of validateSchema(JSON.parse(readFileSync(schemaPath, "utf8")), example)) problems.push(`agents/${agent}.md 출력 예시 ${e}`);
  }

  for (const file of readdirSync(join(root, "commands")).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(join(root, "commands", file), "utf8");
    const fm = parseFrontmatter(text);
    if (!fm?.data.description) problems.push(`commands/${file}: description 없음`);
    for (const [, ref] of text.matchAll(/`([a-z]+(?:-[a-z]+)+)` 에이전트/g)) {
      if (!agents.has(ref)) problems.push(`commands/${file}: 없는 에이전트 ${ref} 를 부른다`);
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = validateRepo(process.cwd());
  if (problems.length) {
    console.error(problems.map((p) => `✗ ${p}`).join("\n"));
    process.exit(1);
  }
  console.log("✔ 플러그인 구조·설계 규칙 통과");
}
