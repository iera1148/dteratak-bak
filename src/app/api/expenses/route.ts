import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, deleteFile } from "@/lib/storage";

// Expenses: owner CRUD
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body) return jsonError("MISSING_FIELDS");

  if (body.action === "DELETE") {
    const expense = await prisma.expense.findFirst({ where: { id: String(body.id), ownerId: user.id } });
    if (!expense) return jsonError("NOT_FOUND", 404);
    if (expense.attachmentStoragePath) await deleteFile("expenses", expense.attachmentStoragePath);
    await prisma.expense.delete({ where: { id: expense.id } });
    return NextResponse.json({ ok: true });
  }

  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);

  const validCategories = ["MAINTENANCE", "REPAIRS", "UTILITIES", "CLEANING", "FURNITURE", "SUPPLIES", "INTERNET", "INSURANCE", "OTHER"];
  const category = String(body.category || "OTHER");
  const amount = Number(body.amount);
  const expenseDate = new Date(String(body.expenseDate || ""));
  if (!validCategories.includes(category) || !amount || amount <= 0 || isNaN(expenseDate.getTime()) || !body.description) {
    return jsonError("MISSING_FIELDS");
  }

  if (body.id) {
    const expense = await prisma.expense.findFirst({ where: { id: String(body.id), ownerId: user.id } });
    if (!expense) return jsonError("NOT_FOUND", 404);
    await prisma.expense.update({
      where: { id: expense.id },
      data: { propertyId: property.id, category, description: String(body.description), amount, expenseDate },
    });
    return NextResponse.json({ ok: true });
  }

  await prisma.expense.create({
    data: {
      ownerId: user.id,
      propertyId: property.id,
      category,
      description: String(body.description),
      amount,
      expenseDate,
      attachmentStoragePath: body.attachmentStoragePath || null,
    },
  });
  return NextResponse.json({ ok: true });
}

// Expense receipt upload
export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  if (!["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"].includes(file.type)) return jsonError("INVALID_FILE_TYPE");
  if (file.size > 5 * 1024 * 1024) return jsonError("FILE_TOO_LARGE");
  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("expenses", file.name, buf);
  return NextResponse.json({ ok: true, storagePath: rel });
}
