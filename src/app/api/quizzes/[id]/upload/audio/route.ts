import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const MAX_AUDIO_SIZE = 20 * 1024 * 1024;
const AUDIO_CONTENT_TYPES = ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/webm", "audio/aac", "audio/flac", "audio/x-flac"] as const;
const AUDIO_TYPES = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/aac": "aac",
  "audio/flac": "flac",
  "audio/x-flac": "flac",
} as const;

const requestSchema = z.object({
  contentType: z.enum(AUDIO_CONTENT_TYPES),
  size: z.number().int().positive().max(MAX_AUDIO_SIZE),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: quizId } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Entre na sua conta para enviar um áudio." }, { status: 401 });
  }

  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id, user_id")
    .eq("id", quizId)
    .maybeSingle();

  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado ou sem permissão para editar." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Envie um áudio compatível de até 20 MB." }, { status: 400 });
  }

  const contentType = parsed.data.contentType;
  const extension = AUDIO_TYPES[contentType];
  const path = `${quiz.user_id}/${quizId}/${crypto.randomUUID()}.${extension}`;
  const admin = createAdminClient();
  const { data: signedUpload, error } = await admin.storage
    .from("quiz-assets")
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !signedUpload) {
    console.error("Could not create signed quiz audio upload URL", error);
    return NextResponse.json({ error: "Não foi possível preparar o envio do áudio." }, { status: 502 });
  }

  const { data: { publicUrl } } = admin.storage.from("quiz-assets").getPublicUrl(path);

  return NextResponse.json({
    path: signedUpload.path,
    token: signedUpload.token,
    url: publicUrl,
    contentType,
    maxSize: MAX_AUDIO_SIZE,
  });
}
