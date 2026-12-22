import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import '@testing-library/jest-dom'

import { TraditionalForm } from './TraditionalForm'
import { ConversationalForm } from './ConversationalForm'
import { Form } from '../../../types'
import {
  DataPointValueType,
  QuestionType,
  UserQuestionType,
} from '../../../types/generated/types-orchestration'

/**
 * When hosted-pages is embedded in a customer iframe we do not control,
 * validation feedback must stay visible and attached to where the patient acts.
 * These tests pin:
 *   1. the form-level error renders directly alongside the submit button, so it
 *      travels with the control the patient taps and is seen on submit;
 *   2. every input question type marks its failing field invalid on the field
 *      itself, not only as a line of text beneath it;
 *   3. a blocked submit scrolls the first failing question into view;
 *   4. editing a field clears its error immediately, without resubmitting.
 */

const buttonLabels = { prev: 'Prev', next: 'Next', submit: 'Submit' }

const errorLabels = {
  required: 'Answer for this question is required',
  sliderNotTouched: 'You did not move the slider',
  invalidPhoneNumber: 'Please enter a valid phone number',
  formHasErrors: 'Please fix the errors in the form',
}

const inputQuestion = (
  id: string,
  userQuestionType: UserQuestionType,
  mandatory: boolean,
  configExtra: Record<string, unknown> = {}
) => ({
  id,
  title: id.toUpperCase(),
  definition_id: '',
  key: `${id}_key`,
  dataPointValueType: DataPointValueType.String,
  options: [],
  questionType: QuestionType.Input,
  userQuestionType,
  questionConfig: {
    recode_enabled: false,
    mandatory,
    slider: null,
    ...configExtra,
  },
})

const makeForm = (questions: ReturnType<typeof inputQuestion>[]): Form => ({
  id: 'embed-form',
  title: 'Embed form',
  key: 'embedForm',
  definition_id: '',
  release_id: '',
  questions,
})

const noRules = async () => []

const renderTraditional = (questions: ReturnType<typeof inputQuestion>[]) => {
  act(() => {
    render(
      <TraditionalForm
        form={makeForm(questions)}
        buttonLabels={buttonLabels}
        errorLabels={errorLabels}
        onSubmit={jest.fn()}
        evaluateDisplayConditions={noRules}
      />
    )
  })
}

const clickSubmit = async () => {
  const button = await screen.findByText(buttonLabels.submit)
  await act(async () => {
    fireEvent.click(button)
  })
}

describe('Embedded error visibility', () => {
  describe('form-level error placement', () => {
    it('renders directly alongside the submit button, so it is seen on submit', async () => {
      renderTraditional([inputQuestion('dob', UserQuestionType.Date, true)])
      await clickSubmit()

      const errorEl = await screen.findByText(errorLabels.formHasErrors)
      const submitBtn = screen.getByText(buttonLabels.submit)
      // The error must travel with the submit control the patient just tapped,
      // not sit elsewhere in the page where a click shows no feedback.
      const footer = errorEl.closest('footer')
      expect(footer).not.toBeNull()
      expect(footer).toContainElement(submitBtn)
    })
  })

  describe('field-level invalid state per input type', () => {
    // Every input-backed question type must reflect a validation error on the
    // field itself (red border + aria-invalid), not only as text beneath it —
    // Email and Telephone were the types originally missed.
    const types: Array<[string, UserQuestionType]> = [
      ['Date', UserQuestionType.Date],
      ['Number', UserQuestionType.Number],
      ['ShortText', UserQuestionType.ShortText],
      ['Email', UserQuestionType.Email],
      ['Telephone', UserQuestionType.Telephone],
    ]

    it.each(types)(
      'marks a failing %s field as aria-invalid',
      async (_name, userQuestionType) => {
        renderTraditional([inputQuestion('q', userQuestionType, true)])
        await clickSubmit()

        await waitFor(() =>
          expect(screen.getByTestId('input-q')).toHaveAttribute(
            'aria-invalid',
            'true'
          )
        )
      }
    )

    it('marks a ShortText field invalid on a format (pattern) error, not only when required', async () => {
      renderTraditional([
        inputQuestion('code', UserQuestionType.ShortText, false, {
          input_validation: { pattern: '^\\d+$', helper_text: 'Numbers only' },
        }),
      ])

      const input = await screen.findByTestId('input-code')
      await act(async () => {
        fireEvent.change(input, { target: { value: 'abc' } })
      })
      await clickSubmit()

      await waitFor(() =>
        expect(screen.getByTestId('input-code')).toHaveAttribute(
          'aria-invalid',
          'true'
        )
      )
    })

    it('clears the field error as soon as it is edited, without resubmitting', async () => {
      renderTraditional([inputQuestion('dob', UserQuestionType.Date, true)])
      await clickSubmit()

      await waitFor(() =>
        expect(screen.getByTestId('input-dob')).toHaveAttribute(
          'aria-invalid',
          'true'
        )
      )

      // Editing the field clears its error immediately — no second submit.
      await act(async () => {
        fireEvent.change(screen.getByTestId('input-dob'), {
          target: { value: '1990-01-01' },
        })
      })

      await waitFor(() =>
        expect(screen.getByTestId('input-dob')).toHaveAttribute(
          'aria-invalid',
          'false'
        )
      )
      // ...and the last outstanding error gone also clears the form-level banner.
      expect(screen.queryByText(errorLabels.formHasErrors)).toBeNull()
    })
  })

  describe('scroll to first error', () => {
    it('scrolls the single failing question into view on a blocked submit', async () => {
      const scrollIntoView = jest.fn()
      ;(Element.prototype as any).scrollIntoView = scrollIntoView

      renderTraditional([inputQuestion('dob', UserQuestionType.Date, true)])
      await clickSubmit()

      await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
      expect((scrollIntoView.mock.instances[0] as HTMLElement).id).toBe(
        'ahp_question_dob'
      )
    })

    it('scrolls to the first FAILING question, not the first question', async () => {
      const scrollIntoView = jest.fn()
      ;(Element.prototype as any).scrollIntoView = scrollIntoView

      // q1 is optional (passes); q2 and q3 are mandatory (fail). The target
      // must be q2 — the first failing one — not q1 and not the last.
      renderTraditional([
        inputQuestion('q1', UserQuestionType.ShortText, false),
        inputQuestion('q2', UserQuestionType.Date, true),
        inputQuestion('q3', UserQuestionType.Number, true),
      ])
      await clickSubmit()

      await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
      expect((scrollIntoView.mock.instances[0] as HTMLElement).id).toBe(
        'ahp_question_q2'
      )
    })
  })

  describe('conversational form shares the field-level state', () => {
    it('marks the current failing field invalid when moving on is blocked', async () => {
      act(() => {
        render(
          <ConversationalForm
            form={makeForm([inputQuestion('dob', UserQuestionType.Date, true)])}
            buttonLabels={buttonLabels}
            errorLabels={errorLabels}
            onSubmit={jest.fn()}
            evaluateDisplayConditions={noRules}
          />
        )
      })

      // A single-question conversational form shows the submit CTA, not Next.
      const submit = await screen.findByText(buttonLabels.submit)
      await act(async () => {
        fireEvent.click(submit)
      })

      await waitFor(() =>
        expect(screen.getByTestId('input-dob')).toHaveAttribute(
          'aria-invalid',
          'true'
        )
      )
    })
  })
})
