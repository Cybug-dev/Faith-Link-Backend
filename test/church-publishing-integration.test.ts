import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { and, eq } from "drizzle-orm";
import { verifyTestDatabase } from "../scripts/test-env.mjs";
import { db } from "../src/db/index.js";
import { lessonCompletions, lessonDocuments, lessonRevisions } from "../src/db/schema.js";
import { deleteOriginal } from "../src/services/lesson-documents.js";
import { churchFixtures } from "./helpers/church-fixtures.js";
import { startTestAuth } from "./helpers/test-auth.js";

function pdfFixture(text: string) {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(output.length);
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) output += `${String(offset).padStart(10, "0")} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(output);
}

async function docxFixture(text: string) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

test("church publishing imports documents and enforces member boundaries", async () => {
  if (process.env.FAITHLINK_TEST_ENV_LOADED !== "true") throw new Error("Use npm run test:publishing");
  await verifyTestDatabase();
  const auth = await startTestAuth();
  const app = (await import("../src/index.js")).default;
  const fixtures = churchFixtures();
  const stored: string[] = [];
  const request = async (method: string, path: string, userId: string, body?: unknown) => {
    const response = await app.request(path, { method, headers: { authorization: `Bearer ${await auth.token(userId)}`,
      ...(body === undefined || body instanceof FormData ? {} : { "content-type": "application/json" }) },
      ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  };
  const fileForm = (bytes: Buffer, name: string, type: string) => {
    const form = new FormData();
    form.set("file", new File([bytes], name, { type }));
    return form;
  };
  try {
    const admin = await fixtures.user("publish-admin");
    const pastor = await fixtures.user("publish-pastor");
    const member = await fixtures.user("publish-member");
    const outsider = await fixtures.user("publish-outsider");
    const church = await fixtures.church("Publish A", admin);
    const other = await fixtures.church("Publish B", outsider);
    await fixtures.member(church.id, pastor, "pastor");
    await fixtures.member(church.id, member);
    const path = `/api/churches/${church.id}/lessons`;
    const created = await request("POST", path, admin, { title: "Teaching on faith", slug: `test-${fixtures.runId}`, content: "" });
    assert.equal(created.status, 201);
    const id = created.body.lesson.id as string;
    assert.equal(created.body.lesson.status, "draft");
    assert.equal((await request("POST", path, member, { title: "Denied", slug: "denied", content: "" })).status, 403);
    assert.equal((await request("PUT", `${path}/${id}`, outsider, { status: "published" })).status, 403);
    assert.equal((await request("GET", `${path}/${id}`, member)).status, 404);
    assert.equal((await request("GET", `/api/lessons/${id}`, member)).status, 404);
    assert.equal((await request("GET", "/api/lessons", member)).body.lessons.some((item: any) => item.id === id), false);
    assert.equal((await request("PUT", `${path}/${id}`, pastor, { status: "published" })).status, 400);

    const pdf = pdfFixture("FaithLink PDF teaching");
    const uploaded = await request("POST", `${path}/${id}/documents`, pastor, fileForm(pdf, "teaching.pdf", "application/pdf"));
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
    assert.match(uploaded.body.sections[0].body, /FaithLink PDF teaching/);
    const docId = uploaded.body.document.id as string;
    const [row] = await db.select().from(lessonDocuments).where(eq(lessonDocuments.id, docId));
    stored.push(row.objectKey);
    assert.equal(row.churchId, church.id);
    assert.equal(row.lessonId, id);
    assert.equal((await request("GET", `${path}/${id}/documents/${docId}/download`, member)).status, 404);
    assert.equal((await request("GET", `${path}/${id}/documents/${docId}/download`, outsider)).status, 403);
    const download = await request("GET", `${path}/${id}/documents/${docId}/download`, pastor);
    assert.equal(download.status, 200);
    const downloaded = await fetch(download.body.url);
    assert.equal(downloaded.status, 200, `${new Date().toISOString()} signed=${new URL(download.body.url).searchParams.get("X-Amz-Date")} expires=${new URL(download.body.url).searchParams.get("X-Amz-Expires")} ${(await downloaded.text()).slice(0, 250)}`);
    assert.equal((await request("GET", `${path}/${id}`, admin)).body.draftRevision.sections[0].body.includes("FaithLink"), true);

    const sections = [{ ...uploaded.body.sections[0], title: "Introduction", scriptureReferences: ["Hebrews 11:1"], orderIndex: 1 },
      { id: crypto.randomUUID(), title: "Conclusion", body: "Keep trusting God.", scriptureReferences: [], orderIndex: 0 }];
    assert.equal((await request("PUT", `${path}/${id}`, admin, { sections })).status, 200);
    assert.equal((await request("PUT", `${path}/${id}`, pastor, { status: "published" })).status, 200);
    const read = await request("GET", `/api/lessons/${id}`, member);
    assert.equal(read.status, 200);
    assert.equal(read.body.lesson.churchName, church.name);
    assert.equal(read.body.lesson.publisherName, "publish-pastor");
    assert.equal(read.body.revision.sections[0].title, "Conclusion");
    assert.equal(read.body.revision.sections[1].title, "Introduction");
    const firstRevisionId = read.body.revision.id as string;
    assert.equal((await request("GET", `${path}/${id}/documents/${docId}/download`, member)).status, 200);
    assert.equal((await request("GET", `/api/churches/${other.id}/lessons`, member)).status, 403);
    assert.equal((await request("GET", "/api/lessons", member)).body.lessons.some((item: any) => item.id === id), false);
    assert.equal((await request("POST", `/api/lessons/${id}/complete`, member, { revisionId: firstRevisionId })).status, 200);

    const second = await request("POST", path, pastor, { title: "Word teaching", slug: `word-${fixtures.runId}`, content: "" });
    assert.equal(second.status, 201);
    const wordId = second.body.lesson.id as string;
    const docx = await docxFixture("FaithLink DOCX teaching");
    const wordUpload = await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(docx, "teaching.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
    assert.equal(wordUpload.status, 201, JSON.stringify(wordUpload.body));
    assert.match(wordUpload.body.sections[0].body, /FaithLink DOCX teaching/);
    const [wordRow] = await db.select().from(lessonDocuments).where(eq(lessonDocuments.id, wordUpload.body.document.id));
    stored.push(wordRow.objectKey);
    assert.equal((await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(Buffer.from("not a pdf"), "bad.pdf", "application/pdf"))).status, 400);
    assert.equal((await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(Buffer.alloc(10 * 1024 * 1024 + 1), "huge.pdf", "application/pdf"))).status, 400);
    assert.equal((await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(Buffer.from("old"), "old.doc", "application/msword"))).status, 400);
    const scanned = await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(pdfFixture(""), "scan.pdf", "application/pdf"));
    assert.equal(scanned.status, 400);
    assert.match(scanned.body.error, /scanned document/);
    const bomb = new JSZip();
    bomb.file("word/document.xml", "A".repeat(26_000_000));
    const bombBytes = await bomb.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    assert.equal((await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(bombBytes, "expanded.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))).status, 400);
    const dishonestZip = Buffer.from(bombBytes);
    const central = dishonestZip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    assert.ok(central > 0);
    dishonestZip.writeUInt32LE(1, central + 24);
    assert.equal((await request("POST", `${path}/${wordId}/documents`, pastor,
      fileForm(dishonestZip, "dishonest.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))).status, 400);

    assert.equal((await request("PUT", `${path}/${id}`, pastor, { title: "Revised faith teaching",
      sections: [{ id: crypto.randomUUID(), title: "New teaching", body: "Revised text", scriptureReferences: [], orderIndex: 0 }] })).status, 200);
    assert.equal((await request("GET", `/api/lessons/${id}`, member)).body.revision.id, firstRevisionId);
    assert.equal((await request("PUT", `${path}/${id}`, admin, { status: "published" })).status, 200);
    const revised = await request("GET", `/api/lessons/${id}`, member);
    assert.notEqual(revised.body.revision.id, firstRevisionId);
    assert.equal((await request("GET", `/api/lessons/${id}/history`, member)).body.history[0].revisionId, firstRevisionId);
    assert.equal((await db.select().from(lessonCompletions).where(and(eq(lessonCompletions.lessonId, id), eq(lessonCompletions.revisionId, firstRevisionId)))).length, 1);
    assert.equal((await db.select().from(lessonRevisions).where(eq(lessonRevisions.id, firstRevisionId)))[0].sections[0].title, "Conclusion");
  } finally {
    for (const key of stored) await deleteOriginal(key).catch(() => {});
    await fixtures.cleanup();
    await auth.close();
  }
});
