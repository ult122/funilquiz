import type { QuestionType, QuizSettingsConfig, QuizThemeConfig } from "./types";
import { DEFAULT_SETTINGS_CONFIG, DEFAULT_THEME_CONFIG, THEME_PRESETS } from "./themes";

export interface QuizTemplateQuestion {
  type: QuestionType;
  title: string;
  description?: string;
  required: boolean;
  options?: { label: string; value: string; score?: number }[];
}

export interface QuizTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  estimatedMinutes: number;
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  questions: QuizTemplateQuestion[];
}

export const QUIZ_TEMPLATES: QuizTemplate[] = [
  {
    id: "blank",
    name: "Começar do zero",
    category: "Personalizado",
    description: "Um quiz limpo com uma pergunta inicial para você moldar do seu jeito.",
    estimatedMinutes: 2,
    theme: DEFAULT_THEME_CONFIG,
    settings: DEFAULT_SETTINGS_CONFIG,
    questions: [
      {
        type: "single_choice",
        title: "Qual é o seu principal objetivo hoje?",
        description: "Escolha a opção que melhor representa seu momento atual.",
        required: true,
        options: [
          { label: "Aumentar minhas vendas", value: "aumentar_vendas" },
          { label: "Captar mais leads qualificados", value: "captar_leads" },
          { label: "Automatizar meu atendimento", value: "automatizar" },
        ],
      },
    ],
  },
  {
    id: "lead-qualification",
    name: "Captação e Qualificação de Leads",
    category: "Funil & Vendas",
    description: "Qualifique potenciais clientes e capture nome, e-mail e WhatsApp antes do checkout.",
    estimatedMinutes: 3,
    theme: THEME_PRESETS[1].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      autoAdvance: true,
      welcome: {
        ...DEFAULT_SETTINGS_CONFIG.welcome,
        title: "Diagnóstico Gratuito: Descubra o plano ideal para o seu negócio",
        description: "Leva apenas 45 segundos e você recebe um plano personalizado ao final.",
        buttonText: "Iniciar diagnóstico",
      },
      ending: {
        ...DEFAULT_SETTINGS_CONFIG.ending,
        title: "Seu diagnóstico está pronto!",
        description: "Clique abaixo para acessar a oferta recomendada para o seu perfil.",
        buttonText: "Ver minha recomendação",
        showButton: true,
      },
    },
    questions: [
      {
        type: "single_choice",
        title: "Em qual estágio está o seu projeto hoje?",
        required: true,
        options: [
          { label: "Estou começando do zero", value: "iniciante", score: 1 },
          { label: "Já tenho clientes, mas quero escalar", value: "crescimento", score: 2 },
          { label: "Operação consolidada buscando otimização", value: "escala", score: 3 },
        ],
      },
      {
        type: "multiple_choice",
        title: "Quais são os maiores gargalos atualmente?",
        description: "Você pode marcar mais de uma opção.",
        required: true,
        options: [
          { label: "Poucos leads entrando todos os dias", value: "poucos_leads" },
          { label: "Baixa conversão na página de vendas", value: "baixa_conversao" },
          { label: "Falta de acompanhamento de leads parciais", value: "leads_parciais" },
        ],
      },
      {
        type: "name",
        title: "Como podemos chamar você?",
        required: true,
      },
      {
        type: "email",
        title: "Qual o seu melhor e-mail?",
        description: "Enviaremos o resumo do seu diagnóstico por lá.",
        required: true,
      },
      {
        type: "phone",
        title: "Qual o seu WhatsApp com DDD?",
        required: false,
      },
    ],
  },
  {
    id: "nps-feedback",
    name: "Pesquisa de Satisfação (NPS)",
    category: "Feedback",
    description: "Avalie a experiência dos seus clientes com escala e pergunta aberta.",
    estimatedMinutes: 2,
    theme: THEME_PRESETS[2].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      autoAdvance: true,
      welcome: {
        ...DEFAULT_SETTINGS_CONFIG.welcome,
        title: "Sua opinião nos ajuda a melhorar",
        description: "Responda 3 perguntas rápidas sobre sua experiência.",
        buttonText: "Avaliar agora",
      },
    },
    questions: [
      {
        type: "rating",
        title: "De 1 a 5, qual é o seu nível de satisfação geral?",
        required: true,
      },
      {
        type: "long_text",
        title: "O que poderíamos fazer para tornar sua experiência ainda melhor?",
        required: false,
      },
      {
        type: "email",
        title: "Se quiser retorno da nossa equipe, deixe seu e-mail:",
        required: false,
      },
    ],
  },
];
