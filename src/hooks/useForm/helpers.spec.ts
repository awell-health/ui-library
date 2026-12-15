import { UseFormReturn } from 'react-hook-form'
import {
  AnswerInput,
  BooleanOperator,
  DataPointValueType,
  Question,
  QuestionType,
  UserQuestionType,
} from '../../types/generated/types-orchestration'
import { Option } from '../../types'
import {
  convertToAwellInput,
  evaluateQuestionVisibility,
  getDependentQuestionIds,
  updateVisibility,
} from './helpers'
import { AnswerValue } from './types'

const makeOption = (partial: Partial<Option>): Option =>
  ({
    __typename: 'Option',
    id: 'id-default',
    label: 'label-default',
    value: 0,
    value_string: '0',
    ...partial,
  } as Option)

const createQuestion = ({
  id,
  key = `${id}-key`,
  definition_id = `${id}-definition`,
  references = [],
}: {
  id: string
  key?: string
  definition_id?: string
  references?: Array<string>
}): Question => ({
  id,
  key,
  definition_id,
  title: id,
  dataPointValueType: DataPointValueType.String,
  options: [],
  questionConfig: {
    mandatory: false,
  },
  questionType: QuestionType.MultipleChoice,
  userQuestionType: UserQuestionType.MultipleChoice,
  rule:
    references.length > 0
      ? {
          id: `${id}-rule`,
          boolean_operator: BooleanOperator.And,
          conditions: references.map((reference) => ({
            id: `${id}-${reference}-condition`,
            reference,
          })),
        }
      : undefined,
})

const createFormMethods = (
  values: Record<string, AnswerValue>
): UseFormReturn => {
  const dirtyFields = new Set(Object.keys(values))

  return {
    getValues: jest.fn((field?: string) => {
      if (field) {
        return values[field]
      }

      return values
    }),
    getFieldState: jest.fn((field: string) => ({
      isDirty: dirtyFields.has(field),
      isTouched: dirtyFields.has(field),
      invalid: false,
      isValidating: false,
      error: undefined,
    })),
    resetField: jest.fn(
      (field: string, options?: { defaultValue?: AnswerValue }) => {
        values[field] = options?.defaultValue
        dirtyFields.delete(field)
      }
    ),
  } as unknown as UseFormReturn
}

describe('useForm helpers', () => {
  describe('getDependentQuestionIds', () => {
    it('returns direct and transitive dependents for id references', () => {
      const questions = [
        createQuestion({ id: 'q1' }),
        createQuestion({ id: 'q2', references: ['q1'] }),
        createQuestion({ id: 'q3', references: ['q2'] }),
      ]

      expect(getDependentQuestionIds(questions, 'q1')).toEqual(['q2', 'q3'])
    })

    it('matches condition references against question key and definition id', () => {
      const questions = [
        createQuestion({
          id: 'q1',
          key: 'question-key',
          definition_id: 'question-definition',
        }),
        createQuestion({ id: 'q2', references: ['question-key'] }),
        createQuestion({ id: 'q3', references: ['question-definition'] }),
      ]

      expect(getDependentQuestionIds(questions, 'q1')).toEqual(['q2', 'q3'])
    })

    it('returns an empty list when no questions depend on the changed question', () => {
      const questions = [
        createQuestion({ id: 'q1' }),
        createQuestion({ id: 'q2' }),
      ]

      expect(getDependentQuestionIds(questions, 'q1')).toEqual([])
    })

    it('does not include the changed question when display logic has a cycle', () => {
      const questions = [
        createQuestion({ id: 'q1', references: ['q2'] }),
        createQuestion({ id: 'q2', references: ['q1'] }),
      ]

      expect(getDependentQuestionIds(questions, 'q1')).toEqual(['q2'])
    })
  })

  describe('evaluateQuestionVisibility', () => {
    it('uses the changed answer value when evaluating before form state updates', async () => {
      const questions = [
        createQuestion({ id: 'q1' }),
        createQuestion({ id: 'q2', references: ['q1'] }),
      ]
      const values = {
        q1: '1',
        q2: '',
      }
      const formMethods = createFormMethods(values)
      const evaluateDisplayConditions = jest.fn(
        async (answers: Array<AnswerInput>) => {
          const q1Answer = answers.find(
            ({ question_id }) => question_id === 'q1'
          )

          return [
            {
              question_id: 'q2',
              rule_id: 'q2-rule',
              satisfied: q1Answer?.value === '2',
            },
          ]
        }
      )

      const visibleQuestions = await evaluateQuestionVisibility({
        questions,
        formMethods,
        evaluateDisplayConditions,
        updateVisibilityForQuestions: updateVisibility,
        change: {
          questionId: 'q1',
          value: '2',
        },
      })

      expect(evaluateDisplayConditions).toHaveBeenLastCalledWith([
        {
          question_id: 'q1',
          value: '2',
        },
      ])
      expect(visibleQuestions.map(({ id }) => id)).toEqual(['q1', 'q2'])
      expect(values.q1).toBe('1')
    })

    it('resets dependent and hidden answers before returning visible questions', async () => {
      const questions = [
        createQuestion({ id: 'q1' }),
        createQuestion({ id: 'q2', references: ['q1'] }),
        createQuestion({ id: 'q3', references: ['q2'] }),
      ]
      const values = {
        q1: '2',
        q2: '1',
        q3: '1',
      }
      const formMethods = createFormMethods(values)
      const evaluateDisplayConditions = jest.fn(
        async (answers: Array<AnswerInput>) => {
          const q2Answer = answers.find(
            ({ question_id }) => question_id === 'q2'
          )

          return [
            {
              question_id: 'q2',
              rule_id: 'q2-rule',
              satisfied: true,
            },
            {
              question_id: 'q3',
              rule_id: 'q3-rule',
              satisfied: q2Answer?.value === '1',
            },
          ]
        }
      )

      const visibleQuestions = await evaluateQuestionVisibility({
        questions,
        formMethods,
        evaluateDisplayConditions,
        updateVisibilityForQuestions: updateVisibility,
        change: {
          questionId: 'q1',
          value: '2',
        },
      })

      expect(formMethods.resetField).toHaveBeenCalledWith('q2', {
        defaultValue: '',
      })
      expect(formMethods.resetField).toHaveBeenCalledWith('q3', {
        defaultValue: '',
      })
      expect(visibleQuestions.map(({ id }) => id)).toEqual(['q1', 'q2'])
      expect(values).toEqual({
        q1: '2',
        q2: '',
        q3: '',
      })
    })
  })

  describe('convertToAwellInput', () => {
    it('submits a value that distinguishes two options sharing the deprecated numeric value, via a single choice question', () => {
      // Both options default to value: -1 (no real numeric code); only
      // value_string tells them apart -- see AWL-6843.
      const optionA = makeOption({
        id: 'opt-a',
        label: 'Option A',
        value: -1,
        value_string: 'OPTION_A',
      })
      const optionB = makeOption({
        id: 'opt-b',
        label: 'Option B',
        value: -1,
        value_string: 'OPTION_B',
      })

      const answersForA = convertToAwellInput({ q1: optionA })
      const answersForB = convertToAwellInput({ q1: optionB })

      expect(answersForA).toEqual([{ question_id: 'q1', value: 'OPTION_A' }])
      expect(answersForB).toEqual([{ question_id: 'q1', value: 'OPTION_B' }])
    })

    it('submits values that distinguish two options sharing the deprecated numeric value, via a multiple select question', () => {
      const optionA = makeOption({
        id: 'opt-a',
        label: 'Option A',
        value: -1,
        value_string: 'OPTION_A',
      })
      const optionB = makeOption({
        id: 'opt-b',
        label: 'Option B',
        value: -1,
        value_string: 'OPTION_B',
      })

      const answers = convertToAwellInput({ q1: [optionA, optionB] })

      expect(answers).toEqual([
        { question_id: 'q1', value: JSON.stringify(['OPTION_A', 'OPTION_B']) },
      ])
    })

    it('falls back to value for a multi-select option with no value_string at all', () => {
      const optionMissingValueString = {
        ...makeOption({ id: 'opt-x', label: 'Option X', value: 42 }),
        value_string: undefined as unknown as string,
      }

      const answers = convertToAwellInput({ q1: [optionMissingValueString] })

      expect(answers).toEqual([
        { question_id: 'q1', value: JSON.stringify([42]) },
      ])
    })

    it('still submits a plain string/number/boolean answer unchanged', () => {
      expect(convertToAwellInput({ q1: 'free text' })).toEqual([
        { question_id: 'q1', value: 'free text' },
      ])
      expect(convertToAwellInput({ q1: 42 })).toEqual([
        { question_id: 'q1', value: '42' },
      ])
      expect(
        convertToAwellInput({
          q1: makeOption({ value: true as unknown as number }),
        })
      ).toEqual([{ question_id: 'q1', value: '1' }])
    })

    it('still submits a YesNo-style option (string value, no value_string at all) unchanged', () => {
      // Question.tsx manufactures YesNo options as plain {id, value, label}
      // -- value_string is absent, not just undefined -- so this must keep
      // resolving via the `typeof answer.value === 'string'` branch before
      // ever reaching the value_string fallback.
      const yesOption = {
        id: 'q1-yes',
        value: '1',
        label: 'Yes',
      } as unknown as Option

      expect(convertToAwellInput({ q1: yesOption })).toEqual([
        { question_id: 'q1', value: '1' },
      ])
    })
  })
})
