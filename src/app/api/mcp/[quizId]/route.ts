import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyQuizDesign, applyQuizDesignSchema, breakdownSchema, createBreakdownScreen, getOwnedDraftQuiz, getQuizDesignOptions } from "@/lib/mcp/design";
import { getMcpIssuer, getMcpResource, verifyMcpAccessToken } from "@/lib/mcp/oauth";

const imageUploadSchema = z.object({
  filename: z.string().trim().min(1).max(180),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  dataBase64: z.string().min(1),
}).strict();

const IMAGE_LIMIT = 8 * 1024 * 1024;

const tools = [
  {
    name: "get_quiz_design_options",
    description: "Use this first to learn the themes, layouts, and question types supported by the Quiz Construtor before designing the current quiz.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_quiz_draft",
    description: "Read the current draft and its existing design before changing it. This MCP connection is scoped to the one draft in the server URL.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "upload_quiz_image",
    description: "Upload an image supplied by the user to this quiz and get a URL to place in the quiz design. Use only images the user provided or explicitly selected. Supports JPEG, PNG, WebP, and GIF up to 8 MB.",
    inputSchema: {
      type: "object",
      properties: {
        filename: { type: "string", description: "Original image filename." },
        contentType: { type: "string", enum: ["image/jpeg", "image/png", "image/webp", "image/gif"] },
        dataBase64: { type: "string", description: "Base64-encoded image bytes, without a data URL prefix." },
      },
      required: ["filename", "contentType", "dataBase64"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "create_breakdown",
    description: "Create one Breaking Down screen in the current draft without replacing questions or other screens. Supports rich text HTML using only safe inline formatting (strong, em, underline, color spans), separate title and description colors, an uploaded image URL, placement after a zero-based question index, and a Continue button label.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Plain-text title for editor lists and fallback display." },
        titleHtml: { type: "string", description: "Optional rich HTML title, for example <span style=\"color:#2563eb\"><strong>Breaking text</strong></span>. Only safe rich-text formatting is rendered." },
        titleColor: { type: "string", description: "Optional title color in #RRGGBB format." },
        description: { type: "string", description: "Plain-text fallback for the screen body." },
        descriptionHtml: { type: "string", description: "Optional rich HTML body supporting bold, italics, underline, lists, alignment, and inline text colors." },
        descriptionColor: { type: "string", description: "Optional body text color in #RRGGBB format." },
        imageUrl: { type: ["string", "null"], description: "Image URL, preferably returned by upload_quiz_image." },
        buttonText: { type: "string", description: "Label for the continue button." },
        afterQuestionIndex: { type: ["integer", "null"], minimum: 0, description: "Zero-based question index. Omit to place after the last question; null places at the beginning." },
        showLoadingIndicator: { type: "boolean" },
        showProgressBar: { type: "boolean" },
        loadingDurationSeconds: { type: "number", minimum: 0, maximum: 120 },
        imagePosition: { type: "string", enum: ["above", "below"] },
        hidePrimaryMedia: { type: "boolean" },
        contentOrder: { type: "array", items: { type: "string", enum: ["image", "title", "description"] } },
      },
      required: ["title"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "apply_quiz_design_v2",
    description: "Save a complete visual design to the current quiz draft. This version explicitly accepts a top-level breakdowns array for Breaking Down screens, including rich text, colors, images, and position after a question. Use the user's supplied questions and images, and leave the quiz unpublished for review. This replaces the draft's question list and replaces existing breakdown screens only when breakdowns is provided.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Quiz title." },
        description: { type: ["string", "null"], description: "Short description of the quiz." },
        themePresetId: { type: "string", description: "One theme id returned by get_quiz_design_options." },
        themeOverrides: { type: "object", description: "Optional supported color, font, spacing, layout, or image overrides." },
        welcome: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            buttonText: { type: "string" },
            imageUrl: { type: ["string", "null"] },
          },
          additionalProperties: false,
        },
        breakdowns: {
          type: "array",
          description: "Intermediate Breaking Down screens. If this property is provided, it replaces existing breakdown screens. afterQuestionIndex is zero-based; omit it to place the screen after the last question, or use null to place it at the beginning.",
          maxItems: 50,
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              titleHtml: { type: "string" },
              titleColor: { type: "string", description: "Hex color in #RRGGBB format." },
              description: { type: "string" },
              descriptionHtml: { type: "string" },
              descriptionColor: { type: "string", description: "Hex color in #RRGGBB format." },
              imageUrl: { type: ["string", "null"] },
              buttonText: { type: "string" },
              afterQuestionIndex: { type: ["integer", "null"], minimum: 0 },
              showLoadingIndicator: { type: "boolean" },
              showProgressBar: { type: "boolean" },
              loadingDurationSeconds: { type: "number", minimum: 0, maximum: 120 },
              imagePosition: { type: "string", enum: ["above", "below"] },
              hidePrimaryMedia: { type: "boolean" },
              contentOrder: { type: "array", items: { type: "string", enum: ["image", "title", "description"] } },
            },
            required: ["title"],
            additionalProperties: false,
          },
        },
        questions: {
          type: "array",
          minItems: 1,
          maxItems: 100,
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["single_choice", "multiple_choice", "short_text", "long_text", "name", "email", "phone", "number", "date", "rating", "image_question", "image_choice"] },
              title: { type: "string" },
              description: { type: ["string", "null"] },
              required: { type: "boolean" },
              mediaUrl: { type: ["string", "null"] },
              mediaPosition: { type: "string", enum: ["above", "between", "below"] },
              contentOrder: { type: "array", items: { type: "string", enum: ["image", "title", "description", "answers"] } },
              options: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" }, imageUrl: { type: ["string", "null"] }, score: { type: "integer" } }, required: ["label"], additionalProperties: false } },
            },
            required: ["type", "title"],
            additionalProperties: false,
          },
        },
      },
      required: ["questions"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
];

function jsonRpc(id: unknown, result: unknown, status = 200) {
  return Response.json({ jsonrpc: "2.0", id, result }, { status, headers: { "Mcp-Protocol-Version": "2025-03-26" } });
}

function jsonRpcError(id: unknown, code: number, message: string) {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status: 200, headers: { "Mcp-Protocol-Version": "2025-03-26" } });
}

function contentResult(value: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value };
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Protocol-Version",
  };
}

function unauthorized(request: Request, quizId: string) {
  const issuer = getMcpIssuer(request);
  const metadata = `${issuer}/.well-known/oauth-protected-resource/api/mcp/${quizId}`;
  return Response.json({ error: "Unauthorized" }, {
    status: 401,
    headers: {
      ...corsHeaders(),
      "WWW-Authenticate": `Bearer resource_metadata="${metadata}", scope="quiz:read quiz:write"`,
    },
  });
}

function isValidImage(bytes: Buffer, contentType: string) {
  if (contentType === "image/png") return bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/gif") return bytes.subarray(0, 3).toString("ascii") === "GIF";
  if (contentType === "image/webp") return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

async function runTool(name: string, args: unknown, userId: string, quizId: string) {
  if (name === "get_quiz_design_options") return getQuizDesignOptions();
  if (name === "get_quiz_draft") {
    const quiz = await getOwnedDraftQuiz(quizId, userId);
    const supabase = createAdminClient();
    const { data: questions, error } = await supabase.from("quiz_questions").select("id, position, type, title, description, required, media_url, appearance_config")
      .eq("quiz_id", quizId).order("position", { ascending: true });
    if (error) throw new Error(`Não foi possível ler as perguntas do rascunho: ${error.message}`);
    const questionIds = (questions ?? []).map((question) => question.id);
    const { data: options, error: optionsError } = questionIds.length
      ? await supabase.from("quiz_options").select("id, question_id, position, label, value, image_url, score")
        .in("question_id", questionIds).order("position", { ascending: true })
      : { data: [], error: null };
    if (optionsError) throw new Error(`Could not read draft answer options: ${optionsError.message}`);

    const optionsByQuestion = new Map<string, Array<{
      id: string;
      question_id: string;
      position: number;
      label: string;
      value: string;
      image_url: string | null;
      score: number;
    }>>();
    for (const option of options ?? []) {
      const group = optionsByQuestion.get(option.question_id) ?? [];
      group.push(option);
      optionsByQuestion.set(option.question_id, group);
    }

    return {
      ...quiz,
      questions: (questions ?? []).map((question) => ({
        ...question,
        quiz_options: optionsByQuestion.get(question.id) ?? [],
      })),
    };
  }
  if (name === "upload_quiz_image") {
    const parsed = imageUploadSchema.safeParse(args);
    if (!parsed.success || !/^[A-Za-z0-9+/]+={0,2}$/.test(parsed.data?.dataBase64 ?? "")) throw new Error("Envie filename, contentType e dataBase64 válidos para a imagem.");
    if (parsed.data.dataBase64.length > Math.ceil(IMAGE_LIMIT / 3) * 4) throw new Error("Image exceeds 8 MB.");
    const bytes = Buffer.from(parsed.data.dataBase64, "base64");
    if (bytes.length === 0 || bytes.length > IMAGE_LIMIT || !isValidImage(bytes, parsed.data.contentType)) throw new Error("A imagem não é válida ou excede o limite de 8 MB.");
    const extensionByType = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" } as const;
    const path = `${userId}/ai/${quizId}/${crypto.randomUUID()}.${extensionByType[parsed.data.contentType]}`;
    const supabase = createAdminClient();
    const { error } = await supabase.storage.from("quiz-assets").upload(path, bytes, { contentType: parsed.data.contentType, cacheControl: "3600", upsert: false });
    if (error) throw new Error("Não foi possível salvar a imagem no quiz.");
    const { data } = supabase.storage.from("quiz-assets").getPublicUrl(path);
    return { imageUrl: data.publicUrl, filename: parsed.data.filename, contentType: parsed.data.contentType };
  }
  if (name === "apply_quiz_design_v2" || name === "apply_quiz_design") {
    const parsed = applyQuizDesignSchema.safeParse(args);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "O design enviado não corresponde às opções do construtor.");
    return applyQuizDesign(quizId, userId, parsed.data);
  }
  if (name === "create_breakdown") {
    const parsed = breakdownSchema.safeParse(args);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid Breaking Down screen.");
    return createBreakdownScreen(quizId, userId, parsed.data);
  }
  throw new Error(`Ferramenta MCP não encontrada: ${name}`);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(request: Request, context: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await context.params;
  if (!z.string().uuid().safeParse(quizId).success) return Response.json({ error: "Invalid quiz resource." }, { status: 404, headers: corsHeaders() });
  const resource = getMcpResource(request, quizId);
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const claims = token ? verifyMcpAccessToken(token, resource) : null;
  if (!claims) return unauthorized(request, quizId);

  const body = await request.json().catch(() => null) as { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> } | null;
  if (!body || body.jsonrpc !== "2.0" || typeof body.method !== "string") return jsonRpcError(body?.id ?? null, -32600, "Invalid JSON-RPC request.");
  if (body.method.startsWith("notifications/")) return new Response(null, { status: 202, headers: { ...corsHeaders(), "Mcp-Protocol-Version": "2025-03-26" } });
  if (body.method === "initialize") {
    return jsonRpc(body.id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "quiz-construtor", title: "Quiz Construtor", version: "1.0.0" },
      instructions: "Use get_quiz_design_options e get_quiz_draft antes de aplicar um design. Use apply_quiz_design_v2 para salvar perguntas, design e a lista opcional breakdowns na mesma operação. Alternativamente, use create_breakdown para acrescentar uma tela sem substituir perguntas; ela aceita texto rico, cores, imagem, posição depois de uma pergunta e botão Continuar. Nunca publique o quiz.",
    });
  }
  if (body.method === "ping") return jsonRpc(body.id, {});
  if (body.method === "tools/list") {
    return jsonRpc(body.id, { tools });
  }
  if (body.method === "tools/call") {
    const toolName = body.params?.name;
    const args = body.params?.arguments ?? {};
    const writeTools = ["upload_quiz_image", "apply_quiz_design_v2", "create_breakdown"];
    if (typeof toolName !== "string" || !tools.some((tool) => tool.name === toolName)) return jsonRpcError(body.id, -32602, "Unknown tool.");
    const requiredScope = writeTools.includes(toolName) ? "quiz:write" : "quiz:read";
    if (!claims.scope.split(/\s+/).includes(requiredScope)) return jsonRpcError(body.id, -32001, "The authorization does not include the required scope.");
    try {
      await getOwnedDraftQuiz(quizId, claims.sub);
      const result = await runTool(toolName, args, claims.sub, quizId);
      return jsonRpc(body.id, contentResult(result));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível executar a ação.";
      return jsonRpc(body.id, { content: [{ type: "text", text: message }], isError: true });
    }
  }
  return jsonRpcError(body.id, -32601, "Method not found.");
}
