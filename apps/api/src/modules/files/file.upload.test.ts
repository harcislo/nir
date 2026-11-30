import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { AppError } from "../../errors.js";
import { MAX_FILE_SIZE, uploadFile, validateFile } from "./file.upload.js";

describe("file upload validation", () => {
  it("accepts any file type up to and including 10 MiB", () => {
    expect(() => validateFile({ size: MAX_FILE_SIZE })).not.toThrow();
  });

  it("rejects a file over 10 MiB", () => {
    expect(() => validateFile({ size: MAX_FILE_SIZE + 1 })).toThrowError(
      new AppError(400, "FILE_TOO_LARGE", "Файл превышает максимальный размер 10 МБ"),
    );
  });
});

describe("multipart file names", () => {
  it.each([
    ["дейлик.txt", "text/plain"],
    ["Отчёт №1 📎.pdf", "application/pdf"],
    ["results.csv", "text/csv"],
  ])("preserves the uploaded name %s", async (fileName, mimeType) => {
    const app = express();
    app.post("/", uploadFile.single("file"), (req, res) => {
      res.json({ name: req.file?.originalname });
    });

    const form = new FormData();
    form.append("file", new Blob(["test content"], { type: mimeType }), fileName);
    const multipart = new Response(form);
    const result = await request(app)
      .post("/")
      .set("Content-Type", multipart.headers.get("content-type")!)
      .send(Buffer.from(await multipart.arrayBuffer()));

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ name: fileName });
  });
});
