import type { QuestionType } from "./types";
import {
  buildParticipantTimeline,
  type QuizAnalyticsTimelinePoint,
} from "./analyticsTimeline";
import type { AnalyticsPeriod } from "./analyticsPeriod";

export interface QuizAnalyticsOption {
  id: string;
  label: string;
}

export interface QuizAnalyticsQuestion {
  id: string;
  title: string;
  type: QuestionType;
  position: number;
  options: QuizAnalyticsOption[];
}

export interface QuizAnalyticsVersion {
  id: string;
  versionNumber: number;
  questions: QuizAnalyticsQuestion[];
}

export interface QuizAnalyticsAnswer {
  question_id: string;
  answer_value: unknown;
  answer_text?: string | null;
}

export interface QuizAnalyticsSession {
  version_id: string | null;
  status: string;
  current_question_id: string | null;
  answers: QuizAnalyticsAnswer[];
  started_at?: string;
}

export interface QuizAnalyticsFilter {
  questionId?: string;
  answer?: string;
}

export interface QuizAnalyticsResult {
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  activeSessions: number;
  completionRate: number;
  abandonmentRate: number;
  abandonedBeforeFirstQuestion: number;
  unattributedAbandonments: number;
  abandonmentsByQuestion: {
    questionId: string;
    title: string;
    position: number;
    count: number;
  }[];
  timeline: QuizAnalyticsTimelinePoint[];
  filterQuestions: {
    questionId: string;
    title: string;
    respondentCount: number;
    answers: { value: string; count: number }[];
  }[];
}

export interface QuizAnalyticsComparison {
  quizId: string;
  title: string;
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  activeSessions: number;
  completionRate: number;
  abandonmentRate: number;
}

export interface QuizAnalyticsOverview {
  analytics: Pick<
    QuizAnalyticsResult,
    | "totalSessions"
    | "completedSessions"
    | "abandonedSessions"
    | "activeSessions"
    | "completionRate"
    | "abandonmentRate"
  >;
  quizzes: QuizAnalyticsComparison[];
  timeline: QuizAnalyticsTimelinePoint[];
}

const FILTERABLE_TYPES = new Set<QuestionType>([
  "single_choice",
  "multiple_choice",
  "image_question",
  "image_choice",
  "rating",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getAnswerLabels(
  answerValue: unknown,
  question: QuizAnalyticsQuestion,
  answerText?: string | null
): string[] {
  const value = isRecord(answerValue) ? answerValue : {};

  if (question.type === "rating" && typeof value.rating === "number") {
    return [String(value.rating)];
  }

  const selectedLabels = Array.isArray(value.selectedLabels)
    ? value.selectedLabels.filter(
        (label): label is string =>
          typeof label === "string" && label.trim().length > 0
      )
    : [];
  if (selectedLabels.length > 0) return [...new Set(selectedLabels)];

  const selectedIds = Array.isArray(value.selectedOptionIds)
    ? value.selectedOptionIds.filter(
        (id): id is string => typeof id === "string"
      )
    : [];
  const labelsFromIds = [
    ...new Set(
      selectedIds
        .map((id) => question.options.find((option) => option.id === id)?.label)
        .filter((label): label is string => Boolean(label))
    ),
  ];
  if (labelsFromIds.length > 0) return labelsFromIds;

  const answerParts = (answerText ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return [
    ...new Set(
      question.options
        .map((option) => option.label)
        .filter((label) => answerParts.includes(label))
    ),
  ];
}

export function buildQuizAnalytics(
  sessions: QuizAnalyticsSession[],
  versions: QuizAnalyticsVersion[],
  filter: QuizAnalyticsFilter = {},
  period: AnalyticsPeriod = "all",
  now: Date = new Date()
): QuizAnalyticsResult {
  const sortedVersions = [...versions].sort(
    (a, b) => a.versionNumber - b.versionNumber
  );
  const versionsById = new Map(sortedVersions.map((version) => [version.id, version]));
  const latestVersion = sortedVersions[sortedVersions.length - 1];
  const questionsById = new Map<string, QuizAnalyticsQuestion>();

  for (const version of sortedVersions) {
    for (const question of version.questions) {
      questionsById.set(question.id, question);
    }
  }

  const resolveQuestion = (versionId: string | null, questionId: string) =>
    versionsById
      .get(versionId ?? "")
      ?.questions.find((question) => question.id === questionId) ??
    latestVersion?.questions.find((question) => question.id === questionId) ??
    questionsById.get(questionId);

  const filterQuestionMap = new Map<
    string,
    {
      title: string;
      position: number;
      respondentIds: Set<number>;
      answerCounts: Map<string, number>;
    }
  >();

  for (const version of sortedVersions) {
    for (const question of version.questions) {
      if (!FILTERABLE_TYPES.has(question.type)) continue;
      let entry = filterQuestionMap.get(question.id);
      if (!entry) {
        entry = {
          title: question.title,
          position: question.position,
          respondentIds: new Set<number>(),
          answerCounts: new Map<string, number>(),
        };
        filterQuestionMap.set(question.id, entry);
      } else if (version.versionNumber === latestVersion?.versionNumber) {
        entry.title = question.title;
        entry.position = question.position;
      }

      for (const option of question.options) {
        if (!entry.answerCounts.has(option.label)) {
          entry.answerCounts.set(option.label, 0);
        }
      }
    }
  }

  const labelsBySession = sessions.map((session, sessionIndex) => {
    const labelsByQuestion = new Map<string, string[]>();
    for (const answer of session.answers) {
      const question = resolveQuestion(session.version_id, answer.question_id);
      if (!question || !FILTERABLE_TYPES.has(question.type)) continue;
      const labels = getAnswerLabels(
        answer.answer_value,
        question,
        answer.answer_text
      );
      if (labels.length === 0) continue;

      labelsByQuestion.set(question.id, labels);
      const entry = filterQuestionMap.get(question.id);
      if (!entry) continue;
      entry.respondentIds.add(sessionIndex);
      for (const label of labels) {
        entry.answerCounts.set(label, (entry.answerCounts.get(label) ?? 0) + 1);
      }
    }
    return labelsByQuestion;
  });

  const selectedSessions = sessions.filter((_, sessionIndex) => {
    if (!filter.questionId || !filter.answer) return true;
    return labelsBySession[sessionIndex]
      ?.get(filter.questionId)
      ?.includes(filter.answer);
  });

  const completedSessions = selectedSessions.filter(
    (session) => session.status === "completed"
  ).length;
  const abandoned = selectedSessions.filter(
    (session) => session.status === "abandoned"
  );
  const activeSessions = selectedSessions.filter(
    (session) => session.status === "started" || session.status === "in_progress"
  ).length;
  const dropoffCounts = new Map<string, number>();
  let abandonedBeforeFirstQuestion = 0;
  let unattributedAbandonments = 0;

  for (const session of abandoned) {
    if (!session.current_question_id) {
      abandonedBeforeFirstQuestion += 1;
      continue;
    }

    const question = resolveQuestion(
      session.version_id,
      session.current_question_id
    );
    if (!question) {
      unattributedAbandonments += 1;
      continue;
    }
    dropoffCounts.set(
      question.id,
      (dropoffCounts.get(question.id) ?? 0) + 1
    );
  }

  const totalSessions = selectedSessions.length;
  const abandonedSessions = abandoned.length;
  const percent = (count: number, total: number) =>
    total > 0 ? Math.round((count / total) * 1000) / 10 : 0;

  return {
    totalSessions,
    completedSessions,
    abandonedSessions,
    activeSessions,
    completionRate: percent(completedSessions, totalSessions),
    abandonmentRate: percent(abandonedSessions, totalSessions),
    abandonedBeforeFirstQuestion,
    unattributedAbandonments,
    abandonmentsByQuestion: [...questionsById.values()]
      .map((question) => ({
        questionId: question.id,
        title: question.title,
        position: question.position,
        count: dropoffCounts.get(question.id) ?? 0,
      }))
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title)),
    timeline: buildParticipantTimeline(
      selectedSessions.flatMap((session) =>
        session.started_at ? [session.started_at] : []
      ),
      period,
      now
    ),
    filterQuestions: [...filterQuestionMap.entries()]
      .map(([questionId, entry]) => ({
        questionId,
        title: entry.title,
        respondentCount: entry.respondentIds.size,
        answers: [...entry.answerCounts.entries()]
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
      }))
      .sort((a, b) => a.title.localeCompare(b.title)),
  };
}

export function buildQuizAnalyticsOverview(
  quizzes: { quizId: string; title: string }[],
  sessions: { quiz_id: string; status: string; started_at?: string }[],
  period: AnalyticsPeriod = "all",
  now: Date = new Date()
): QuizAnalyticsOverview {
  const countsByQuiz = new Map<string, QuizAnalyticsComparison>(
    quizzes.map((quiz) => [
      quiz.quizId,
      {
        ...quiz,
        totalSessions: 0,
        completedSessions: 0,
        abandonedSessions: 0,
        activeSessions: 0,
        completionRate: 0,
        abandonmentRate: 0,
      },
    ])
  );

  for (const session of sessions) {
    const counts = countsByQuiz.get(session.quiz_id);
    if (!counts) continue;

    counts.totalSessions += 1;
    if (session.status === "completed") {
      counts.completedSessions += 1;
    } else if (session.status === "abandoned") {
      counts.abandonedSessions += 1;
    } else if (
      session.status === "started" ||
      session.status === "in_progress"
    ) {
      counts.activeSessions += 1;
    }
  }

  const rate = (count: number, total: number) =>
    total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
  const perQuiz = [...countsByQuiz.values()]
    .map((counts) => ({
      ...counts,
      completionRate: rate(counts.completedSessions, counts.totalSessions),
      abandonmentRate: rate(counts.abandonedSessions, counts.totalSessions),
    }))
    .sort(
      (a, b) =>
        b.totalSessions - a.totalSessions || a.title.localeCompare(b.title)
    );
  const totals = perQuiz.reduce(
    (aggregate, quiz) => ({
      totalSessions: aggregate.totalSessions + quiz.totalSessions,
      completedSessions: aggregate.completedSessions + quiz.completedSessions,
      abandonedSessions: aggregate.abandonedSessions + quiz.abandonedSessions,
      activeSessions: aggregate.activeSessions + quiz.activeSessions,
    }),
    {
      totalSessions: 0,
      completedSessions: 0,
      abandonedSessions: 0,
      activeSessions: 0,
    }
  );

  return {
    analytics: {
      ...totals,
      completionRate: rate(totals.completedSessions, totals.totalSessions),
      abandonmentRate: rate(totals.abandonedSessions, totals.totalSessions),
    },
    quizzes: perQuiz,
    timeline: buildParticipantTimeline(
      sessions.flatMap((session) =>
        session.started_at ? [session.started_at] : []
      ),
      period,
      now
    ),
  };
}
