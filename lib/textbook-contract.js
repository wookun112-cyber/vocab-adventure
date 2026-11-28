import {isEditoriallyRetired} from './learning-model.js';

export const TEXTBOOK_TABLE = 'textbook_bank_20261125';
export const TEXTBOOK_COUNT = 882;
export const TEXTBOOK_FIELDS = 'id,word,definition,level,questions';
export const TEXTBOOK_ASSIGNMENT_PREFIX = 'textbook:20261125:';
export const TEXTBOOK_WORD_ID = /^(?:SSAC-[1-6]-[0-9]{3}|EBS-MID-EXPL-(?:ADD-)?[0-9]{4})$/;

export function textbookWritingTask(row) {
  const question = row?.questions?.[5];
  if (isEditoriallyRetired(row?.word) || !TEXTBOOK_WORD_ID.test(row?.id || '') || question?.slot !== 6 ||
      question?.type !== 'subjective_use' || question.studentAnswerGrading !== 'app_ai_only') return null;
  return {
    assignmentId: TEXTBOOK_ASSIGNMENT_PREFIX + row.id,
    taskType: 'sentence_use',
    gradingPolicy: 'meaning-first-20261018',
    question: question.prompt,
    targetWord: row.word,
    definition: row.definition,
    band: row.level,
    readerLevel: row.level,
    source: 'typed',
    acceptedAnswers: [],
    allowNaturalDerivations: [],
    previousExamples: []
  };
}
