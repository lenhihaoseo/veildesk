import { describe, expect, it } from "vitest";
import { parseModelJson } from "./jsonParser";
import { parseFirebaseConfigSnippet } from "./firebaseConfig";

describe("JSON & Firebase Config Parsers", () => {
  it("parses JSON wrapped in markdown code fences", () => {
    const raw = 'Here is the JSON:\n```json\n{"riskLevel":"CRITICAL","riskScore":92}\n```';
    const parsed = parseModelJson<{ riskLevel: string; riskScore: number }>(raw);
    expect(parsed).toEqual({ riskLevel: "CRITICAL", riskScore: 92 });
  });

  it("parses Firebase Console JS object literal snippet cleanly", () => {
    const snippet = `
      const firebaseConfig = {
        apiKey: "AIzaSyTestExampleKey123",
        authDomain: "veildesk-demo.firebaseapp.com",
        projectId: "veildesk-demo",
        storageBucket: "veildesk-demo.firebasestorage.app",
        messagingSenderId: "1234567890",
        appId: "1:1234567890:web:abcdef123456"
      };
    `;
    const cfg = parseFirebaseConfigSnippet(snippet);
    expect(cfg?.projectId).toBe("veildesk-demo");
    expect(cfg?.apiKey).toBe("AIzaSyTestExampleKey123");
    expect(cfg?.appId).toBe("1:1234567890:web:abcdef123456");
  });
});
