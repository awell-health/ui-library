import React, { useEffect } from 'react'
import { Button, Text } from '../../../atoms'
import classes from './form.module.scss'
import { Question } from '../../../molecules'
import { useTraditionalForm } from '../../../hooks/useForm'
import layoutClasses from '../../layouts/HostedPageLayout/hostedPageLayout.module.scss'
import { FormProps } from '../../../types/form'
import {
  LoadActivityPlaceholder,
  HostedPageFooter,
} from '../../layouts/HostedPageLayout'
import clsx from 'clsx'

export const TraditionalForm = ({
  form,
  onSubmit,
  buttonLabels,
  evaluateDisplayConditions,
  errorLabels,
  storedAnswers,
  onAnswersChange,
  onValidationError,
  autosaveAnswers = true,
  questionLabels,
  onFileUpload,
  maxFileSizeMb,
}: FormProps) => {
  const {
    updateQuestionVisibility,
    submitForm,
    isSubmittingForm,
    formMethods: { control, getValues },
    errors,
    questionWithVisiblity,
    formHasErrors,
  } = useTraditionalForm({
    questions: form.questions,
    onSubmit,
    evaluateDisplayConditions,
    errorLabels,
    storedAnswers,
    autosaveAnswers,
    onAnswersChange,
    onValidationError,
  })

  // After a blocked submit, move the patient to the first question that failed.
  // When the form owns an internal scroll container (fixed-height embed, or
  // standalone) this brings the error into view; it is a safe no-op when the
  // parent page is the scroller and we cannot reach it.
  useEffect(() => {
    const firstError = errors[0]
    if (!firstError) return
    const target = document.getElementById(`ahp_question_${firstError.id}`)
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [errors])

  return (
    <>
      <main
        id="ahp_main_content_with_scroll_hint"
        className={clsx(layoutClasses.main_content, classes.traditional_form)}
      >
        <div className={clsx(classes.container, classes.traditional_container)}>
          {!questionWithVisiblity ? (
            <div className={classes.loadingContainer}>
              <LoadActivityPlaceholder />
            </div>
          ) : (
            <div>
              <div>
                {questionWithVisiblity
                  .filter((vb) => vb.visible)
                  .map((visibleQuestion) => (
                    <div
                      key={visibleQuestion.id}
                      id={`ahp_question_${visibleQuestion.id}`}
                      className={classes.traditional_form_question}
                    >
                      <Question
                        question={visibleQuestion}
                        control={control}
                        getValues={getValues}
                        key={visibleQuestion.id}
                        errors={errors}
                        inputAutoFocus={false}
                        onAnswerChange={updateQuestionVisibility}
                        labels={questionLabels}
                        onFileUpload={onFileUpload}
                        maxFileSizeMb={maxFileSizeMb}
                      />
                    </div>
                  ))}
              </div>
            </div>
          )}
          {form?.trademark && (
            <div className={classes.trademark}>{form.trademark}</div>
          )}
          {/*
            The form-level error lives in normal document flow at the end of the
            content, not only in the fixed footer. When hosted-pages is embedded
            in an iframe we do not control, `position: fixed` detaches from the
            patient's viewport (it anchors to the iframe's box, and mobile
            webviews mis-handle it), so an error shown only in the footer can be
            off-screen. Rendered here it sits where the patient scrolls to reach
            the submit button, full-width and un-truncated.
          */}
          {formHasErrors && (
            <div className={classes.form_error_summary} role="alert">
              <Text variant="textSmall" color="var(--awell-signalError100)">
                {errorLabels.formHasErrors}
              </Text>
            </div>
          )}
        </div>
      </main>
      <HostedPageFooter fixPosition={true}>
        <div className={classes.traditional_button_wrapper}>
          <div></div>
          <Button
            onClick={submitForm}
            type="submit"
            data-cy="submitFormButton"
            disabled={isSubmittingForm}
          >
            {buttonLabels.submit}
          </Button>
        </div>
      </HostedPageFooter>
    </>
  )
}
