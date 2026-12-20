export type QuestionType =
  | "single_choice"
  | "multiple_choice"
  | "short_text"
  | "long_text"
  | "name"
  | "email"
  | "phone"
  | "number"
  | "date"
  | "rating"
  | "image_question"
  | "image_choice";

export type QuizStatus = "draft" | "published" | "archived";
export type SessionStatus = "started" | "in_progress" | "completed" | "abandoned";

export interface QuizThemeConfig {
  presetId: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedTextColor: string;
  autoTextContrast?: boolean;
  buttonColor: string;
  buttonTextColor: string;
  accentColor: string;
  borderColor: string;
  fontFamily:
    | "sans"
    | "serif"
    | "mono"
    | "display"
    | "rounded"
    | "humanist"
    | "slab"
    | "condensed"
    | "arial"
    | "verdana"
    | "tahoma"
    | "trebuchet"
    | "palatino"
    | "garamond"
    | "times"
    | "courier"
    | "impact"
    | "comic"
    | "luxury";
  textSize: "sm" | "md" | "lg";
  borderRadius: "none" | "sm" | "md" | "lg" | "full";
  borderWidth: "0" | "1" | "2";
  spacing: "compact" | "comfortable" | "spacious";
  optionStyle: "card" | "pill" | "minimal" | "bordered";
  questionLayout: "centered" | "left" | "split";
  logoUrl: string | null;
  coverImageUrl: string | null;
  progressStyle: "bar" | "steps" | "percentage" | "hidden";
  progressColor: string;
}

export interface WelcomeScreenConfig {
  enabled: boolean;
  title: string;
  titleHtml?: string;
  description: string;
  descriptionHtml?: string;
  buttonText: string;
  imageUrl: string | null;
  showQuestionCount: boolean;
  hideContentCard?: boolean;
  hidePrimaryMedia?: boolean;
  contentOrder?: string[];
  extraTexts?: { id: string; text: string; html?: string }[];
  extraImages?: { id: string; imageUrl: string | null }[];
  columnBlocks?: QuizColumnLayoutBlock[];
  canvasBlocks?: QuizCanvasBlock[];
  buttonPosition?: "before_content" | "after_content";
}

export interface QuizCanvasBlock {
  id: string;
  type: "title" | "text" | "image" | "video" | "audio" | "button" | "table" | "columns" | "divider" | "alert" | "arguments" | "benefits" | "testimonial" | "faq" | "loading" | "offer" | "contact" | "logo" | "guarantee" | "countdown";
  content: string;
  contentHtml?: string;
  imageUrl?: string;
  imageMinimized?: boolean;
  url?: string;
  tableHeaders?: string[];
  tableHeadersHtml?: string[];
  tableRows?: string[][];
  tableRowsHtml?: string[][];
  columnsLayout?: QuizColumnLayoutBlock;
  argumentColor?: string;
  argumentSymbol?: "check" | "star" | "arrow" | "plus";
  alertIcon?: "info" | "warning" | "danger" | "flag" | "success" | "tip";
  alertBackgroundColor?: string;
  alertIconColor?: string;
  loadingDurationSeconds?: number;
  loadingIndicatorStyle?: "linear" | "circular" | "segmented" | "dots";
  hideAfterLoading?: boolean;
  loadingWidth?: number;
  loadingBarHeight?: number;
  loadingColor?: string;
  loadingTrackColor?: string;
  loadingShowGraphic?: boolean;
  loadingPercentagePosition?: "above" | "below" | "inside" | "left" | "right" | "hidden";
  loadingShowLabel?: boolean;
  dividerSpacing?: number;
  offerPrice?: string;
  offerPreviousPrice?: string;
  offerMode?: "cash" | "installments" | "both";
  offerInstallmentCount?: number;
  offerInstallmentPrice?: string;
  benefitIcon?: "check" | "star" | "arrow" | "heart" | "shield";
  benefitColor?: string;
  contactChannel?: "whatsapp" | "phone" | "email" | "link";
  contactValue?: string;
  guaranteeDays?: number;
  countdownSeconds?: number;
  buttonAction?: "link" | "continue";
  buttonColor?: string;
  buttonTextColor?: string;
  buttonAlign?: "left" | "center" | "right";
  buttonSize?: "small" | "medium" | "large";
  buttonWidth?: "auto" | "wide" | "full";
  buttonEmoji?: string;
}

export interface EndingScreenConfig {
  title: string;
  description: string;
  imageUrl: string | null;
  buttonText: string;
  redirectUrl: string;
  autoRedirect: boolean;
  redirectDelaySeconds: number;
  showButton: boolean;
  hideContentCard?: boolean;
  hidePrimaryMedia?: boolean;
  contentOrder?: string[];
  extraTexts?: { id: string; text: string; html?: string }[];
  extraImages?: { id: string; imageUrl: string | null }[];
  columnBlocks?: QuizColumnLayoutBlock[];
}

export interface QuizColumnLayoutBlock {
  id: string;
  columns: 2 | 3;
  items: { id: string; type: "text" | "image" | "video"; text: string; html?: string; imageUrl: string | null }[];
}

export interface QuizReportCategory {
  id: string;
  name: string;
  minScore: number;
  maxScore: number;
  title: string;
  summary: string;
  recommendations: string;
}

export interface QuizReportConfig {
  enabled: boolean;
  hideContentCard?: boolean;
  categories: QuizReportCategory[];
}

export interface QuizBreakdownScreen {
  id: string;
  title: string;
  titleColor?: string;
  description: string;
  descriptionColor?: string;
  titleHtml?: string;
  descriptionHtml?: string;
  imageUrl: string | null;
  buttonText: string;
  buttonPosition?: "before_content" | "after_content";
  showLoadingIndicator?: boolean;
  showProgressBar?: boolean;
  loadingDurationSeconds?: number;
  loadingIndicatorStyle?: "linear" | "circular";
  imagePosition?: "above" | "below";
  hidePrimaryMedia?: boolean;
  contentOrder?: string[];
  extraTexts?: { id: string; text: string; html?: string }[];
  extraImages?: { id: string; imageUrl: string | null }[];
  columnBlocks?: QuizColumnLayoutBlock[];
  canvasBlocks?: QuizCanvasBlock[];
  canvasBottomBlocks?: QuizCanvasBlock[];
  hideContentCard?: boolean;
  afterQuestionId: string | null;
  triggerOptionId?: string | null;
  flowPosition?: { x: number; y: number };
}

export interface QuizReportResult {
  score: number;
  categoryId: string;
  categoryName: string;
  title: string;
  summary: string;
  recommendations: string;
}

export interface PrivacyConfig {
  enabled: boolean;
  consentText: string;
  privacyPolicyUrl: string;
  requireConsent: boolean;
  retentionDays: number;
}

export interface QuizTrackingConfig {
  metaPixelId: string;
  googleAdsConversionId: string;
  googleAdsConversionLabel: string;
}

export interface QuizDomainConfig {
  hostname: string;
}

export interface QuizSettingsConfig {
  autoAdvance: boolean;
  allowBackNavigation: boolean;
  welcome: WelcomeScreenConfig;
  ending: EndingScreenConfig;
  report: QuizReportConfig;
  breakdowns: QuizBreakdownScreen[];
  privacy: PrivacyConfig;
  tracking: QuizTrackingConfig;
  domain: QuizDomainConfig;
  inactivityTimeoutMinutes: number;
}

export interface QuestionValidationConfig {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  minSelections?: number;
  maxSelections?: number;
  ratingMax?: number;
  ratingLabelLow?: string;
  ratingLabelHigh?: string;
  placeholder?: string;
}

export interface QuestionAppearanceConfig {
  imagePosition?: "top" | "left" | "right";
  mediaPosition?: "above" | "between" | "below";
  contentOrder?: string[];
  hidePrimaryMedia?: boolean;
  extraTexts?: { id: string; text: string; html?: string }[];
  extraImages?: { id: string; imageUrl: string | null }[];
  hideContentCard?: boolean;
  titleHtml?: string;
  descriptionHtml?: string;
  columns?: 1 | 2 | 3;
  buttonText?: string;
  buttonPosition?: "before_question" | "after_question";
  buttonSize?: "small" | "medium" | "large";
  buttonWidth?: "auto" | "wide" | "full";
  buttonColor?: string;
  buttonTextColor?: string;
  flowPosition?: { x: number; y: number };
  flowDetached?: boolean;
  /** Chave usada para referenciar a resposta em textos com {{variavel}}. */
  answerVariable?: string;
  /** Ativa textos de saída personalizados por alternativa ao chamar {{variavel}}. */
  answerVariableCustomOutputsEnabled?: boolean;
  /** Mapa option.id -> texto exibido apenas quando {{variavel}} for chamada. */
  answerVariableOutputs?: Record<string, string>;
  canvasBlocks?: QuizCanvasBlock[];
  questionBottomBlocks?: QuizCanvasBlock[];
}

export interface QuestionBehaviorConfig {
  autoAdvanceOverride?: "inherit" | "always" | "never";
}

export interface QuizOption {
  id: string;
  question_id: string;
  position: number;
  label: string;
  labelHtml?: string;
  value: string;
  image_url: string | null;
  score: number;
  next_question_id: string | null;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  position: number;
  type: QuestionType;
  title: string;
  description: string | null;
  required: boolean;
  media_url: string | null;
  validation_config: QuestionValidationConfig;
  appearance_config: QuestionAppearanceConfig;
  behavior_config: QuestionBehaviorConfig;
  options: QuizOption[];
}

export interface QuizRecord {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  subdomain: string;
  description: string | null;
  status: QuizStatus;
  published_version_id: string | null;
  theme_config: QuizThemeConfig;
  settings_config: QuizSettingsConfig;
  views_count: number;
  inactivity_timeout_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface PublishedQuizSnapshot {
  quizId: string;
  versionId: string;
  versionNumber: number;
  title: string;
  slug: string;
  description: string | null;
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  questions: QuizQuestion[];
  publishedAt: string;
}

export interface QuizAnswerValue {
  selectedOptionIds?: string[];
  selectedLabels?: string[];
  text?: string;
  number?: number;
  date?: string;
  rating?: number;
}

export interface QuizAnswerRecord {
  id: string;
  session_id: string;
  question_id: string;
  question_title_snapshot: string;
  question_type: QuestionType;
  answer_value: QuizAnswerValue;
  answer_text: string | null;
  answered_at: string;
  updated_at: string;
}

export interface QuizSessionRecord {
  id: string;
  quiz_id: string;
  version_id: string | null;
  resume_token: string;
  status: SessionStatus;
  current_question_id: string | null;
  respondent_name: string | null;
  respondent_email: string | null;
  respondent_phone: string | null;
  consent_given: boolean;
  consent_at: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  referrer: string | null;
  answered_count: number;
  total_questions: number;
  started_at: string;
  last_activity_at: string;
  completed_at: string | null;
  abandoned_at: string | null;
  report_snapshot: QuizReportResult | null;
  answers?: QuizAnswerRecord[];
}

export interface DashboardKPIs {
  quizzesCreated: number;
  quizzesPublished: number;
  totalViews: number;
  totalParticipants: number;
  completedResponses: number;
  partialResponses: number;
  completionRate: number;
  abandonmentRate: number;
}

export interface QuizListItem extends QuizRecord {
  participantsCount: number;
  completedCount: number;
  partialCount: number;
}

export const QUESTION_TYPE_META: Record<
  QuestionType,
  {
    label: string;
    shortLabel: string;
    description: string;
    hasOptions: boolean;
    supportsAutoAdvance: boolean;
    category: "choice" | "text" | "contact" | "scale" | "media";
  }
> = {
  single_choice: {
    label: "Múltipla escolha (única)",
    shortLabel: "Escolha única",
    description: "Participante escolhe 1 alternativa",
    hasOptions: true,
    supportsAutoAdvance: true,
    category: "choice",
  },
  multiple_choice: {
    label: "Múltipla escolha (várias)",
    shortLabel: "Várias escolhas",
    description: "Participante pode marcar várias opções",
    hasOptions: true,
    supportsAutoAdvance: false,
    category: "choice",
  },
  short_text: {
    label: "Texto curto",
    shortLabel: "Texto curto",
    description: "Resposta aberta de uma linha",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "text",
  },
  long_text: {
    label: "Texto longo",
    shortLabel: "Texto longo",
    description: "Resposta detalhada em parágrafo",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "text",
  },
  name: {
    label: "Nome",
    shortLabel: "Nome",
    description: "Captura imediata de nome do lead",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "contact",
  },
  email: {
    label: "E-mail",
    shortLabel: "E-mail",
    description: "Captura e validação imediata de e-mail",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "contact",
  },
  phone: {
    label: "Telefone / WhatsApp",
    shortLabel: "Telefone",
    description: "Captura imediata de telefone",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "contact",
  },
  number: {
    label: "Número",
    shortLabel: "Número",
    description: "Entrada numérica com faixa opcional",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "text",
  },
  date: {
    label: "Data",
    shortLabel: "Data",
    description: "Seletor de data",
    hasOptions: false,
    supportsAutoAdvance: false,
    category: "text",
  },
  rating: {
    label: "Escala de avaliação",
    shortLabel: "Avaliação",
    description: "Notas de 1 a 5 ou 1 a 10",
    hasOptions: false,
    supportsAutoAdvance: true,
    category: "scale",
  },
  image_question: {
    label: "Pergunta com imagem",
    shortLabel: "Com imagem",
    description: "Imagem em destaque + alternativas",
    hasOptions: true,
    supportsAutoAdvance: true,
    category: "media",
  },
  image_choice: {
    label: "Alternativas ilustradas",
    shortLabel: "Cards visuais",
    description: "Alternativas com imagem e legenda",
    hasOptions: true,
    supportsAutoAdvance: true,
    category: "media",
  },
};
