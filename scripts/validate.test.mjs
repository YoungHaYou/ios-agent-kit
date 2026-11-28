import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateRepo, validateSchema, parseFrontmatter } from "./validate.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const copy = () => {
  const dir = mkdtempSync(join(tmpdir(), "kit-"));
  cpSync(root, dir, { recursive: true, filter: (p) => !p.includes(".git") });
  return dir;
};

test("저장소 자체는 규칙을 모두 지킨다", () => {
  assert.deepEqual(validateRepo(root), []);
});

test("검수 담당에게 Write 권한을 주면 잡아낸다", () => {
  const dir = copy();
  const p = join(dir, "agents/spec-checker.md");
  writeFileSync(p, readFileSync(p, "utf8").replace("tools: Read, Grep, Glob", "tools: Read, Grep, Glob, Write"));
  assert.ok(validateRepo(dir).some((e) => e.includes("검수 담당이 Write 권한")));
});

test("커맨드가 없는 에이전트를 부르면 잡아낸다", () => {
  const dir = copy();
  const p = join(dir, "commands/screen-spec.md");
  writeFileSync(p, readFileSync(p, "utf8").replace("`spec-checker` 에이전트", "`spec-auditor` 에이전트"));
  assert.ok(validateRepo(dir).some((e) => e.includes("없는 에이전트 spec-auditor")));
});

test("출력 예시가 스키마와 어긋나면 잡아낸다", () => {
  const dir = copy();
  const p = join(dir, "agents/concurrency-reviewer.md");
  writeFileSync(p, readFileSync(p, "utf8").replace('"category": "reentrancy"', '"category": "race"'));
  assert.ok(validateRepo(dir).some((e) => e.includes("category")));
});

test("스키마 검사: 필수 필드·정의되지 않은 필드·패턴", () => {
  const schema = JSON.parse(readFileSync(join(root, "schemas/spec-check.schema.json"), "utf8"));
  assert.deepEqual(validateSchema(schema, { verdict: "pass", issues: [] }), []);
  const errors = validateSchema(schema, { verdict: "ok", issues: [{ section: "4", kind: "wording", evidence: "no-line", detail: "x", extra: 1 }] });
  assert.equal(errors.length, 3);
});

test("frontmatter 파싱", () => {
  const fm = parseFrontmatter("---\nname: a\ntools: Read, Grep\n---\n본문");
  assert.deepEqual(fm.data, { name: "a", tools: "Read, Grep" });
  assert.equal(fm.body, "본문");
});
