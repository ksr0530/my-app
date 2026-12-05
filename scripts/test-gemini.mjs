// 사용법: node --env-file=.env.local scripts/test-gemini.mjs [모델명 ...]
// 예) node --env-file=.env.local scripts/test-gemini.mjs gemini-3.8-flash gemini-3.6-flash gemini-3.5-flash-lite
// 모델명을 안 주면 GEMINI_MODEL(없으면 gemini-3.8-flash) 하나만 테스트합니다.
// API 키는 출력하지 않습니다. DB·데이터는 건드리지 않습니다.
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.error("GEMINI_API_KEY가 없습니다. .env.local을 확인하세요."); process.exit(1); }
const models = process.argv.slice(2).length ? process.argv.slice(2) : [process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash"];

const schema = { type: "ARRAY", maxItems: 2, items: { type: "OBJECT", properties: { restaurantId: { type: "STRING" }, reason: { type: "STRING" } }, required: ["restaurantId", "reason"] } };
const prompt = '식당 A(id:a), B(id:b) 중 김치찌개를 좋아하는 사람에게 맞는 걸 골라 [{"restaurantId","reason"}] 배열로 답해줘.';

async function run(model, label, generationConfig) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }), signal: controller.signal });
    const text = await res.text();
    const sec = ((Date.now() - started) / 1000).toFixed(1);
    const brief = res.ok ? "OK" : text.slice(0, 160).replace(/\s+/g, " ");
    console.log(`  ${label.padEnd(26)} status=${res.status} ${sec}초  ${brief}`);
  } catch (error) {
    console.log(`  ${label.padEnd(26)} 실패(${error?.name}: ${error?.cause?.code ?? error?.message}) ${((Date.now() - started) / 1000).toFixed(1)}초`);
  } finally { clearTimeout(timer); }
}

for (const model of models) {
  console.log(`\n[${model}]`);
  await run(model, "A) 앱과 같은 옵션", { responseMimeType: "application/json", responseSchema: schema, thinkingConfig: { thinkingLevel: "low" }, maxOutputTokens: 4096 });
  await run(model, "B) 옵션 최소(JSON만)", { responseMimeType: "application/json", maxOutputTokens: 4096 });
}
console.log("\nstatus=200/OK 인 모델이 지금 쓸 수 있는 모델입니다.");