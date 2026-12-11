import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const IMAGE_FORMATS = {
  "image/jpeg": { extension: "jpg", signature: (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: "png", signature: (bytes: Uint8Array) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte) },
  "image/webp": { extension: "webp", signature: (bytes: Uint8Array) => String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" },
  "image/gif": { extension: "gif", signature: (bytes: Uint8Array) => ["GIF87a", "GIF89a"].includes(String.fromCharCode(...bytes.slice(0, 6))) },
} as const;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_FILE_SIZE + 64 * 1024) {
    return NextResponse.json({ error: "Imagem excede o limite de 5 MB." }, { status: 413 });
  }

  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  // Garante que o quiz pertence ao usuário
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo não enviado" }, { status: 400 });
  }

  if (!(file.type in IMAGE_FORMATS)) {
    return NextResponse.json(
      { error: "Formato inválido. Use PNG, JPG, WEBP ou GIF." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "A imagem deve ter no máximo 5 MB." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const format = IMAGE_FORMATS[file.type as keyof typeof IMAGE_FORMATS];
  if (!format.signature(buffer)) {
    return NextResponse.json(
      { error: "O conteúdo do arquivo não corresponde ao formato informado." },
      { status: 400 }
    );
  }

  const filePath = `${user.id}/${id}/${crypto.randomUUID()}.${format.extension}`;
  const { error: uploadError } = await supabase.storage
    .from("quiz-assets")
    .upload(filePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("quiz-assets").getPublicUrl(filePath);

  return NextResponse.json({ url: publicUrl });
}
