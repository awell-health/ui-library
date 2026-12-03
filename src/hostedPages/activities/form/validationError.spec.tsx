import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import '@testing-library/jest-dom'

import { TraditionalForm } from './TraditionalForm'
import { ConversationalForm } from './ConversationalForm'
import { Form, FormError } from '../../../types'
import {
  DataPointValueType,
  QuestionType,
  UserQuestionType,
} from '../../../types/generated/types-orchestration'

const buttonLabels = { prev: 'Prev', next: 'Next', submit: 'Submit' }

const errorLabels = {
  required: 'Answer for this question is required',
  sliderNotTouched: 'You did not move the slider',
  invalidPhoneNumber: 'Please enter a valid phone number',
  formHasErrors: 'Please fix the errors in the form',
}

const choiceQuestion = (id: string, mandatory: boolean) => ({
  id,
  title: id.toUpperCase(),
  definition_id: '',
  key: `${id}_key`,
  dataPointValueType: DataPointValueType.String,
  options: [{ id: `${id}-a`, label: `${id} A`, value: 1, value_string: '1' }],
  questionType: QuestionType.MultipleChoice,
  userQuestionType: UserQuestionType.MultipleChoice,
  questionConfig: { recode_enabled: false, mandatory, slider: null },
})

const form: Form = {
  id: 'validation-form',
  title: 'Validation form',
  key: 'validationForm',
  definition_id: '',
  release_id: '',
  questions: [choiceQuestion('q1', true), choiceQuestion('q2', false)],
}

const noRules = async () => []

describe('onValidationError', () => {
  describe('Traditional form', () => {
    const renderForm = (onSubmit: jest.Mock, onValidationError?: jest.Mock) => {
      act(() => {
        render(
          <TraditionalForm
            form={form}
            buttonLabels={buttonLabels}
            errorLabels={errorLabels}
            onSubmit={onSubmit}
            onValidationError={onValidationError}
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

    it('reports the blocking questions with a stable type when submit is blocked', async () => {
      const onSubmit = jest.fn()
      const onValidationError = jest.fn()
      renderForm(onSubmit, onValidationError)

      await clickSubmit()

      await waitFor(() => expect(onValidationError).toHaveBeenCalledTimes(1))
      const [errors] = onValidationError.mock.calls[0] as [FormError[]]
      expect(errors).toEqual([
        { id: 'q1', type: 'REQUIRED', error: errorLabels.required },
      ])
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('does not report anything when the form is valid', async () => {
      const onSubmit = jest.fn()
      const onValidationError = jest.fn()
      renderForm(onSubmit, onValidationError)

      const option = await screen.findByLabelText('q1 A')
      await act(async () => {
        fireEvent.click(option)
      })
      await clickSubmit()

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      expect(onValidationError).not.toHaveBeenCalled()
    })

    it('still blocks the submit when no callback is given', async () => {
      const onSubmit = jest.fn()
      renderForm(onSubmit)

      await clickSubmit()

      expect(await screen.findByText(errorLabels.required)).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  describe('Conversational form', () => {
    it('reports the current question when moving on is blocked', async () => {
      const onSubmit = jest.fn()
      const onValidationError = jest.fn()
      act(() => {
        render(
          <ConversationalForm
            form={form}
            buttonLabels={buttonLabels}
            errorLabels={errorLabels}
            onSubmit={onSubmit}
            onValidationError={onValidationError}
            evaluateDisplayConditions={noRules}
          />
        )
      })

      const next = await screen.findByText(buttonLabels.next)
      await act(async () => {
        fireEvent.click(next)
      })

      await waitFor(() => expect(onValidationError).toHaveBeenCalledTimes(1))
      expect(onValidationError.mock.calls[0][0]).toEqual([
        { id: 'q1', type: 'REQUIRED', error: errorLabels.required },
      ])
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })
})
