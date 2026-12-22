/* eslint-disable @typescript-eslint/ban-ts-comment */
import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useValidate } from '../useValidate'
import {
  convertToFormFormat,
  convertToAwellInput,
  evaluateQuestionVisibility,
  getErrorsForQuestion,
  getInitialValues,
  isEmpty,
  markInitialValuesAsDirty,
  updateVisibilityForTraditionalForm,
} from './helpers'
import {
  AnswerValue,
  AnswerChange,
  FormError,
  FormSettingsContextProps,
  QuestionWithVisibility,
  TraditionalFormContext,
} from './types'

const useTraditionalForm = ({
  questions,
  evaluateDisplayConditions,
  onSubmit,
  errorLabels,
  storedAnswers,
  autosaveAnswers = true,
  onAnswersChange,
  onValidationError,
}: FormSettingsContextProps): TraditionalFormContext => {
  const initialValues = convertToFormFormat(storedAnswers, questions)

  const formMethods = useForm({
    defaultValues: getInitialValues(questions),
    shouldUnregister: false,
    shouldFocusError: true,
    mode: 'all',
  })

  const [visibleQuestions, setVisibleQuestions] = useState<
    Array<QuestionWithVisibility>
  >([])
  const [errors, setErrors] = useState<Array<FormError>>([])
  const [formHasErrors, setFormHasErrors] = useState<boolean>(false)
  const [isSubmittingForm, setIsSubmittingForm] = useState<boolean>(false)

  const {
    isValidE164Number,
    validateDateResponse,
    validateNumberResponse,
    validateEmailResponse,
    validateAttachmentsResponse,
    validateInputValidationResponse,
  } = useValidate()

  // Clear a question's validation error as soon as the patient edits it, rather
  // than leaving the field red until the next submit attempt. Uses a functional
  // update because this is called from `updateQuestionVisibility`, whose
  // useCallback closes over a stale `errors`; `prev` is always the latest.
  const clearErrorForEditedQuestion = (questionId: string) => {
    setErrors((prev) => {
      if (!prev.some((e) => e.id === questionId)) return prev
      const next = prev.filter((e) => e.id !== questionId)
      if (next.length === 0) setFormHasErrors(false)
      return next
    })
  }

  const updateQuestionVisibility = useCallback(
    async (change?: AnswerChange) => {
      if (change?.questionId) clearErrorForEditedQuestion(change.questionId)

      const updatedQuestions = await evaluateQuestionVisibility({
        questions,
        formMethods,
        evaluateDisplayConditions,
        updateVisibilityForQuestions: updateVisibilityForTraditionalForm,
        change,
      })
      setVisibleQuestions(updatedQuestions)

      return updatedQuestions
    },
    [JSON.stringify(questions)]
  )

  useEffect(() => {
    // If the form is not dirty or we don't autosave, we don't need to update the stored answers
    if (
      !formMethods.formState.isDirty ||
      !onAnswersChange ||
      !autosaveAnswers
    ) {
      return
    }
    onAnswersChange(JSON.stringify(formMethods.getValues()) ?? '{}')
  }, [formMethods.watch()])

  useEffect(() => {
    updateQuestionVisibility()
  }, [updateQuestionVisibility])

  // Mark all initial values as dirty
  useEffect(() => {
    if (autosaveAnswers && !isEmpty(initialValues)) {
      markInitialValuesAsDirty({
        formMethods,
        initialValues,
        defaultValues: getInitialValues(questions),
      })
      formMethods.trigger().then(() => {
        // Ensure validation is completed before updating visibility
        const allValues = formMethods.getValues()
        if (onAnswersChange) {
          onAnswersChange(JSON.stringify(allValues) ?? '{}')
        }
        updateQuestionVisibility()
      })
    }
  }, [])

  const handleConvertAndSubmitForm = async (
    formResponse: Record<string, AnswerValue>
  ) => {
    if (isSubmittingForm) {
      return
    }
    setIsSubmittingForm(true)
    try {
      await onSubmit(convertToAwellInput(formResponse))
    } catch (error) {
      console.error('Form submission failed:', error)
      setFormHasErrors(true)
    } finally {
      setIsSubmittingForm(false)
    }
  }

  const submitForm = async () => {
    let currentVisibleQuestions = visibleQuestions
    try {
      currentVisibleQuestions = await updateQuestionVisibility()
    } catch (error) {
      console.error('Failed to evaluate display conditions:', error)
      setFormHasErrors(true)
      return
    }

    const formErrors = currentVisibleQuestions.flatMap((vq) =>
      getErrorsForQuestion(
        vq,
        formMethods,
        errorLabels,
        isValidE164Number,
        validateDateResponse,
        validateNumberResponse,
        validateEmailResponse,
        validateAttachmentsResponse,
        validateInputValidationResponse
      )
    )
    setErrors(formErrors)
    if (formErrors.length > 0) {
      onValidationError?.(formErrors)
    }
    if (formErrors.length === 0) {
      setFormHasErrors(false)
      formMethods.handleSubmit(handleConvertAndSubmitForm, (rhfErrors) => {
        console.error('Form validation errors:', rhfErrors)
        setFormHasErrors(true)
      })()
    } else {
      setFormHasErrors(true)
    }
  }

  return {
    updateQuestionVisibility,
    submitForm,
    isSubmittingForm,
    formMethods,
    errors,
    questionWithVisiblity: visibleQuestions,
    formHasErrors,
  }
}

export { useTraditionalForm }
