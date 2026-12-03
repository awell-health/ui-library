import { ErrorLabels, QuestionRuleResult } from '../hooks/useForm/types'
import { AnswerInput, Form } from '.'
import { QuestionLabels } from '../molecules/question/types'

export type { Form } from '../types/generated/types-orchestration'

/**
 * Why a question failed validation. Stable across locales, unlike `error`,
 * which is the translated message shown to the user.
 */
export type FormErrorType =
  | 'REQUIRED'
  | 'INVALID_PHONE_NUMBER'
  | 'DATE_CANNOT_BE_IN_THE_FUTURE'
  | 'DATE_CANNOT_BE_IN_THE_PAST'
  | 'DATE_CANNOT_BE_TODAY'
  | 'NOT_A_NUMBER'
  | 'OUT_OF_RANGE'
  | 'INVALID_EMAIL'
  | 'INVALID_FORMAT'

export type FormError = { id: string; error: string; type?: FormErrorType }

type ButtonLabels = {
  prev: string
  next: string
  submit: string
  start_form?: string
}

export interface FormProps {
  form: Form
  questionLabels?: QuestionLabels
  buttonLabels: ButtonLabels
  errorLabels: ErrorLabels
  onSubmit: (response: Array<AnswerInput>) => void
  /**
   * Called when validation stops the user from moving on: submitting a
   * traditional form, or going to the next question (or submitting) in a
   * conversational form. Receives the questions that failed and why.
   */
  onValidationError?: (errors: Array<FormError>) => void
  storedAnswers?: string
  onAnswersChange?: (answers: string) => void
  evaluateDisplayConditions: (
    response: Array<AnswerInput>
  ) => Promise<Array<QuestionRuleResult>>
  autoProgress?: boolean
  autosaveAnswers?: boolean
  showProgressBar?: boolean
  onFileUpload?: (file: File, configSlug?: string) => Promise<string>
  maxFileSizeMb?: number
}
