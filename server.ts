import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { DEFAULT_APP_STATE } from "./src/data";
import type { AdvRequest, AppState } from "./src/types";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "app-state.json");

app.use(express.json({ limit: "20mb" }));

let ai: GoogleGenAI | null = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_APP_STATE, null, 2), "utf8");
  }
}

function readState(): AppState {
  ensureDatabase();
  const raw = fs.readFileSync(DB_FILE, "utf8");
  return JSON.parse(raw) as AppState;
}

function writeState(nextState: AppState) {
  ensureDatabase();
  const safeState: AppState = {
    advRequests: nextState.advRequests || [],
    systemConfigs: nextState.systemConfigs || DEFAULT_APP_STATE.systemConfigs,
    activityLogs: (nextState.activityLogs || []).slice(0, 500)
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(safeState, null, 2), "utf8");
  return safeState;
}

function statusLabel(status: AdvRequest["status"]) {
  if (status === "approved") return "อนุมัติแล้ว";
  if (status === "rejected") return "ปฏิเสธ";
  if (status === "draft") return "ร่าง";
  return "รออนุมัติ";
}

function flattenRows(state: AppState) {
  return state.advRequests.flatMap((adv) => {
    const spent = (adv.receipts || []).reduce((sum, receipt) => sum + Number(receipt.amount || 0), 0);
    const difference = Number(adv.totalAmount || 0) - spent;
    const settlement =
      adv.accountStatus !== "closed"
        ? "รอปิดบัญชี"
        : difference > 0
          ? "คืนบริษัท"
          : difference < 0
            ? "คืนพนักงาน"
            : "ยอดพอดี";
    const base = {
      "เลขที่ใบเบิก": adv.id,
      "วันที่ขอเบิก": adv.requestDate,
      "รหัสพนักงาน": adv.employeeId,
      "ชื่อพนักงาน": adv.employeeName,
      "โครงการ": adv.project,
      "ยอดเบิก": adv.totalAmount,
      "สถานะใบเบิก": statusLabel(adv.status),
      "ผู้อนุมัติ": adv.approvedBy || "",
      "วันที่อนุมัติ": adv.approvedDate || "",
      "สถานะปิดบัญชี": adv.accountStatus === "closed" ? "ปิดบัญชีแล้ว" : "ยังเปิดอยู่",
      "ยอดใช้จริงรวม": spent,
      "ส่วนต่าง": difference,
      "สรุปส่วนต่าง": settlement,
      "วันที่ปิดบัญชี": adv.closedAt || ""
    };

    if (!adv.receipts?.length) {
      return [{
        ...base,
        "เลขที่ใบเสร็จ": "",
        "วันที่ใบเสร็จ": "",
        "ผู้ขาย": "",
        "เลขผู้เสียภาษี": "",
        "รายละเอียดบิล": "",
        "ยอดสุทธิใบเสร็จ": 0,
        "VAT": 0,
        "WHT %": 0,
        "สถานะบิล": ""
      }];
    }

    return adv.receipts.map((receipt) => ({
      ...base,
      "เลขที่ใบเสร็จ": receipt.receiptNumber || receipt.docId || "",
      "วันที่ใบเสร็จ": receipt.docDate || "",
      "ผู้ขาย": receipt.vendorName || "",
      "เลขผู้เสียภาษี": receipt.taxId || "",
      "รายละเอียดบิล": receipt.description || receipt.name || "",
      "ยอดสุทธิใบเสร็จ": receipt.amount || 0,
      "VAT": receipt.vat || 0,
      "WHT %": receipt.whtRate || 0,
      "สถานะบิล": receipt.status === "approved" ? "ตรวจผ่าน" : receipt.status === "rejected" ? "ปฏิเสธ" : "รอตรวจ"
    }));
  });
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function rowsToCsv(rows: Record<string, unknown>[]) {
  const headers = rows[0] ? Object.keys(rows[0]) : ["ไม่มีข้อมูล"];
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))
  ];
  return "\uFEFF" + lines.join("\n");
}

function rowsToExcelHtml(rows: Record<string, unknown>[]) {
  const headers = rows[0] ? Object.keys(rows[0]) : ["ไม่มีข้อมูล"];
  const th = headers.map((header) => `<th>${csvEscape(header).slice(1, -1)}</th>`).join("");
  const trs = rows.map((row) => (
    `<tr>${headers.map((header) => `<td>${csvEscape(row[header]).slice(1, -1)}</td>`).join("")}</tr>`
  )).join("");
  return `<!doctype html><html><head><meta charset="utf-8" />
    <style>table{border-collapse:collapse;font-family:Sarabun,Arial,sans-serif}th{background:#0f172a;color:#fff}td,th{border:1px solid #cbd5e1;padding:6px;white-space:nowrap}</style>
    </head><body><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
}

app.get("/api/state", (_req, res) => {
  res.json(readState());
});

app.put("/api/state", (req, res) => {
  res.json(writeState(req.body as AppState));
});

app.post("/api/auth/login", (req, res) => {
  const { userId, password } = req.body || {};
  const state = readState();
  const employee = state.systemConfigs.employees.find((user) => user.id === userId);
  const approver = state.systemConfigs.approvers.find((user) => user.id === userId);
  const user = employee || (approver ? { id: approver.id, name: approver.name, department: approver.role, role: "approver", password: approver.password } : null);

  if (!user || (user.password || "") !== String(password || "")) {
    return res.status(401).json({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
  }

  res.json({
    id: user.id,
    name: user.name,
    department: user.department,
    role: user.role || (user.id === "EMP04" ? "accountant" : "employee")
  });
});

app.get("/api/reports/rows", (_req, res) => {
  res.json(flattenRows(readState()));
});

app.get("/api/reports/csv", (_req, res) => {
  const csv = rowsToCsv(flattenRows(readState()));
  res.header("Content-Type", "text/csv; charset=utf-8");
  res.attachment(`adv-clearance-report-${new Date().toISOString().slice(0, 10)}.csv`);
  res.send(csv);
});

app.get("/api/reports/excel", (_req, res) => {
  const html = rowsToExcelHtml(flattenRows(readState()));
  res.header("Content-Type", "application/vnd.ms-excel; charset=utf-8");
  res.attachment(`adv-clearance-report-${new Date().toISOString().slice(0, 10)}.xls`);
  res.send(html);
});

app.post("/api/reports/google-sheet", async (_req, res) => {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(501).json({
      error: "ยังไม่ได้ตั้งค่า GOOGLE_SHEETS_WEBHOOK_URL สำหรับสร้าง Google Sheet จริง"
    });
  }

  const rows = flattenRows(readState());
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows, title: `ADV Clearance ${new Date().toISOString().slice(0, 10)}` })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(502).json({ error: "Google Sheets webhook ส่งข้อมูลไม่สำเร็จ", details: result });
  res.json(result);
});

async function queryGeminiWithRetry(aiClient: GoogleGenAI, models: string[], contents: any, config: any) {
  let lastError: unknown = null;
  for (const model of models) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await aiClient.models.generateContent({ model, contents, config });
      } catch (error: any) {
        lastError = error;
        const message = String(error?.message || error);
        const transient = /503|429|UNAVAILABLE|rate|overloaded|exhausted/i.test(message);
        if (!transient) break;
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

app.post("/api/ocr", async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) return res.status(400).json({ error: "กรุณาส่งรูปภาพ Base64" });
    if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY" });
    if (!ai) ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const cleanBase64 = String(imageBase64).replace(/^data:image\/\w+;base64,/, "");
    const promptText = `อ่านใบเสร็จหรือใบกำกับภาษีภาษาไทยจากภาพนี้ แล้วคืน JSON เท่านั้น:
vendorName, taxId, branch, vendorPhone, vendorBankAccount, docId, docDate ในรูปแบบ YYYY-MM-DD, docType,
items เป็น array ของ { name, quantity, unitPrice }. ถ้าไม่พบให้ใส่ค่าว่างหรือ 0.`;

    const response = await queryGeminiWithRetry(
      ai,
      ["gemini-3.5-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"],
      [{ inlineData: { mimeType: mimeType || "image/jpeg", data: cleanBase64 } }, { text: promptText }],
      {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vendorName: { type: Type.STRING },
            taxId: { type: Type.STRING },
            branch: { type: Type.STRING },
            vendorPhone: { type: Type.STRING },
            vendorBankAccount: { type: Type.STRING },
            docId: { type: Type.STRING },
            docDate: { type: Type.STRING },
            docType: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unitPrice: { type: Type.NUMBER }
                }
              }
            }
          }
        }
      }
    );

    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    res.status(500).json({ error: error.message || "OCR ไม่สำเร็จ" });
  }
});

async function startAppServer() {
  ensureDatabase();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[ADV Finance Suite running on http://0.0.0.0:${PORT}]`);
  });
}

startAppServer();
