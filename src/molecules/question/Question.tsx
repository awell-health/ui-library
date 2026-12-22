/* eslint-disable no-case-declarations */
import { Controller } from 'react-hook-form'
import {
  FormError,
  Option,
  SliderQuestionConfig,
  UserQuestionType,
} from '../../types'
import { SingleChoiceQuestion } from '../singleChoiceQuestion'
import { MultipleChoiceQuestion } from '../multipleChoiceQuestion'
import {
  LongTextField,
  InputField,
  Text,
  RangeInput,
  Description,
  Select as UILibrarySelect,
} from '../../atoms'
import {
  Select as DesignSystemSelect,
  type SelectItem,
} from '@awell-health/design-system'
import {
  optionsToSelectItems,
  multiValueToSelectItems,
  singleValueToSelectItem,
  selectValueToOptions,
  selectValueToSingleValue,
} from './helpers/selectAdapters'
import classes from './question.module.scss'
import React, { useLayoutEffect, useRef, useState } from 'react'
import { Attachment, QuestionDataProps, QuestionProps } from './types'
import { PhoneInputField } from '../../atoms/phoneInputField'
import { CountryIso2 } from '../../hooks/useValidate'
import { isEmpty, isNil, noop } from 'lodash'
import { getMinValueForDateInput } from './helpers/getMinValueForDateInput'
import { getMaxValueForDateInput } from './helpers/getMaxValueForDateInput'
import { getMinValueForNumberInput } from './helpers/getMinValueForNumberInput'
import { getMaxValueForNumberInput } from './helpers/getMaxValueForNumberInput'
import { isValidEmail } from './helpers/isValidEmail'
import { useICDClassificationList } from '../../hooks/useIcdClassificationList'
import { custom_json_parser } from '../../utils/custom_json_parser'
import { areAttachmentsValid } from './helpers/areAttachmentsValid'
import { SingleFileInputField } from '../../atoms/fileInputField/SingleFileInputField'
import { isAttachmentValid } from './helpers/isAttachmentValid'
import { getDropdownMenuProps } from './helpers/getDropdownMenuProps'

const AUTO_PROGRESS_DELAY = 850 // in milliseconds

export const QuestionData = ({
  question,
  control,
  getValues,
  labels,
  hasError = false,
  inputAutoFocus = false,
  submitAndMoveToNextQuestion = noop,
  onAnswerChange = noop,
  shouldAutoProgress = () => false,
  onFileUpload,
  maxFileSizeMb,
}: QuestionDataProps): JSX.Element => {
  const config = question?.questionConfig
  const notifyAnswerChange = (value: unknown) => {
    onAnswerChange({ questionId: question.id, value })
  }
  /**
   * Remember the exact option chosen in a single-select dropdown. The stored answer only holds
   * the option `value_string`, so on the rare occasion several options share the same
   * `value_string` (but differ in `label`) we cannot tell them apart by that alone on re-render.
   * Keeping the last-selected item lets us display the label that was actually clicked instead of
   * the first option with a matching value_string.
   */
  const lastSingleSelectRef = useRef<SelectItem<Option> | undefined>(undefined)
  const dropdownMenuProps = getDropdownMenuProps()
  const {
    options: icdClassificationOptions,
    loading: optionsLoading,
    onIcdClassificationSearchChange,
  } = useICDClassificationList(question.id)

  // 'document/*' is non-standard and it causes issues with different fie types especially on
  // traditional form types so I'm bypassing this for now.
  const getAcceptedFileTypes = () => {
    if (config?.file_storage?.accepted_file_types?.includes('document/*')) {
      return ['*/*']
    }
    return config?.file_storage?.accepted_file_types ?? ['*/*']
  }

  switch (question.userQuestionType) {
    case UserQuestionType.YesNo:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{ required: config?.mandatory }}
          render={({ field: { onChange, value } }) => {
            return (
              <SingleChoiceQuestion
                label={question.title}
                options={[
                  {
                    id: `${question.id}-yes`,
                    value: '1',
                    label: labels.yes_label,
                  },
                  {
                    id: `${question.id}-no`,
                    value: '0',
                    label: labels.no_label,
                  },
                ]}
                onChange={(data) => {
                  onChange(data)
                  if (value !== data) {
                    notifyAnswerChange(data)
                    if (shouldAutoProgress(question)) {
                      setTimeout(
                        () => submitAndMoveToNextQuestion(),
                        AUTO_PROGRESS_DELAY
                      )
                    }
                  }
                }}
                questionId={question.id}
                value={value}
                mandatory={config?.mandatory}
                showFlickerOnSelected={shouldAutoProgress(question)}
              />
            )
          }}
        />
      )
    case UserQuestionType.MultipleSelect:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue={[]}
          rules={{
            validate: () =>
              config?.mandatory ? getValues(question.id).length > 0 : true,
          }}
          render={({ field: { onChange, value } }) => {
            if (config?.use_select === true) {
              return (
                <DesignSystemSelect
                  label={question.title}
                  value={multiValueToSelectItems(value)}
                  placeholder={labels.select?.search_placeholder}
                  onChange={(selected) => {
                    const mapped = selectValueToOptions(selected)
                    onChange(mapped)
                    if (value !== mapped) {
                      notifyAnswerChange(mapped)
                    }
                  }}
                  isMulti
                  options={optionsToSelectItems(question.options ?? [])}
                  required={config?.mandatory}
                  isSearchable
                  {...dropdownMenuProps}
                />
              )
            }

            return (
              <MultipleChoiceQuestion
                label={question.title}
                options={question.options ?? []}
                onChange={(data) => {
                  onChange(data)
                  if (value !== data) {
                    notifyAnswerChange(data)
                  }
                }}
                questionId={question.id}
                values={value}
                mandatory={config?.mandatory}
              />
            )
          }}
        />
      )
    case UserQuestionType.MultipleChoice:
      return (
        <Controller
          name={question.id}
          control={control}
          rules={{ required: config?.mandatory }}
          render={({ field: { onChange, value } }) => {
            if (config?.use_select === true) {
              // Prefer the option the user actually clicked so that duplicate-value options keep
              // the label that was selected. Fall back to a value lookup when the answer changed
              // from outside this control (rehydrated storage, reset, or cleared).
              const lastSelected = lastSingleSelectRef.current
              const displayValue =
                !isNil(value) &&
                value !== '' &&
                lastSelected?.metadata?.value_string === value
                  ? lastSelected
                  : singleValueToSelectItem(value, question.options ?? [])
              return (
                <DesignSystemSelect
                  label={question.title}
                  value={displayValue}
                  placeholder={labels.select?.search_placeholder}
                  onChange={(selected) => {
                    lastSingleSelectRef.current = Array.isArray(selected)
                      ? undefined
                      : (selected as SelectItem<Option> | null) ?? undefined
                    const mapped = selectValueToSingleValue(selected)
                    onChange(mapped)
                    notifyAnswerChange(mapped)
                  }}
                  options={optionsToSelectItems(question.options ?? [])}
                  required={config?.mandatory}
                  isSearchable
                  {...dropdownMenuProps}
                />
              )
            }

            return (
              <SingleChoiceQuestion
                label={question.title}
                options={question.options || []}
                onChange={(data) => {
                  onChange(data)

                  if (value !== data) {
                    notifyAnswerChange(data)
                    if (shouldAutoProgress(question)) {
                      setTimeout(
                        () => submitAndMoveToNextQuestion(),
                        AUTO_PROGRESS_DELAY
                      )
                    }
                  }
                }}
                showFlickerOnSelected={shouldAutoProgress(question)}
                questionId={question.id}
                value={value}
                mandatory={config?.mandatory}
              />
            )
          }}
        />
      )
    case UserQuestionType.LongText:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{ required: config?.mandatory }}
          render={({ field: { onChange, value } }) => (
            <LongTextField
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus={inputAutoFocus}
              onChange={(e) => {
                onChange(e.target.value)
                notifyAnswerChange(e.target.value)
              }}
              label={question.title}
              id={question.id}
              value={value}
              mandatory={config?.mandatory}
            />
          )}
        />
      )
    case UserQuestionType.Number:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{ required: config?.mandatory }}
          render={({ field: { onChange, value } }) => (
            <InputField
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus={inputAutoFocus}
              type="number"
              onChange={(e) => {
                onChange(e.target.value)
                notifyAnswerChange(e.target.value)
              }}
              label={question.title}
              id={question.id}
              value={value}
              mandatory={config?.mandatory}
              hasError={hasError}
              min={getMinValueForNumberInput(config?.number)}
              max={getMaxValueForNumberInput(config?.number)}
            />
          )}
        />
      )
    case UserQuestionType.ShortText: {
      const hasValidInputValidation =
        !!config?.input_validation &&
        typeof config?.input_validation?.pattern === 'string' &&
        config?.input_validation?.pattern.length > 0
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{
            required: config?.mandatory,
            ...(hasValidInputValidation && {
              pattern: {
                value: new RegExp(config?.input_validation?.pattern ?? ''),
                message:
                  config?.input_validation?.helper_text ||
                  'The input value is invalid.',
              },
            }),
          }}
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <>
              <InputField
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={inputAutoFocus}
                type="text"
                onChange={(e) => {
                  onChange(e.target.value)
                  notifyAnswerChange(e.target.value)
                }}
                label={question.title}
                id={question.id}
                value={value}
                mandatory={config?.mandatory}
                hasError={hasError || !!error}
              />
              {error && (
                <Text variant="textSmall" color="var(--awell-signalError100)">
                  {error.message}
                </Text>
              )}
            </>
          )}
        />
      )
    }
    case UserQuestionType.Telephone:
      const availableCountries = (config?.phone?.available_countries ?? [])
        .map((c) => c?.toLocaleLowerCase())
        .filter((x) => !isNil(x)) as Array<CountryIso2>

      const initialCountry: CountryIso2 =
        (config?.phone?.default_country?.toLocaleLowerCase() as CountryIso2) ??
        'us'

      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          render={({ field: { onChange, value } }) => (
            <PhoneInputField
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus={inputAutoFocus}
              onChange={(e) => {
                onChange(e.target.value)
                notifyAnswerChange(e.target.value)
              }}
              label={question.title}
              id={question.id}
              value={value ?? ''}
              mandatory={question.questionConfig?.mandatory}
              hasError={hasError}
              availableCountries={availableCountries}
              initialCountry={initialCountry}
              forceDialCode={true}
            />
          )}
        />
      )
    case UserQuestionType.Slider:
      return (
        <Controller
          name={question.id}
          control={control}
          rules={{
            required: config?.mandatory,
            validate: (value) => {
              if (config?.mandatory && (value === '' || value === undefined)) {
                return false
              }
              return true
            },
          }}
          render={({ field: { onChange, value } }) => {
            return (
              <RangeInput
                label={question.title}
                onChange={(e) => {
                  onChange(e.target.value)
                  notifyAnswerChange(e.target.value)
                }}
                touchTooltipLabel={labels.slider?.tooltip_guide}
                id={question.id}
                sliderConfig={(config as SliderQuestionConfig)?.slider}
                value={value === '' ? undefined : value}
                mandatory={config?.mandatory}
              />
            )
          }}
        />
      )

    case UserQuestionType.Email:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{
            required: config?.mandatory,
            validate: (value: string): string | boolean => {
              if (!isEmpty(value)) {
                return isValidEmail(value)
              }
              return true
            },
          }}
          render={({ field: { onChange, value } }) => (
            <InputField
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus={inputAutoFocus}
              type="email"
              onChange={(e) => {
                onChange(e.target.value)
                notifyAnswerChange(e.target.value)
              }}
              label={question.title}
              id={question.id}
              value={value}
              mandatory={config?.mandatory ?? false}
              hasError={hasError}
              placeholder="name@example.com"
            />
          )}
        />
      )
    case UserQuestionType.Date:
      return (
        <Controller
          name={question.id}
          control={control}
          rules={{
            required: config?.mandatory,
          }}
          render={({ field: { onChange, value } }) => {
            return (
              <InputField
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={inputAutoFocus}
                type="date"
                label={question.title}
                onChange={(e) => {
                  onChange(e.target.value)
                  notifyAnswerChange(e.target.value)
                }}
                id={question.id}
                value={value}
                mandatory={config?.mandatory}
                hasError={hasError}
                min={getMinValueForDateInput(config?.date)}
                max={getMaxValueForDateInput(config?.date)}
              />
            )
          }}
        />
      )

    case UserQuestionType.Icd10Classification:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue=""
          rules={{ required: config?.mandatory }}
          render={({ field: { onChange, value } }) => (
            <>
              <UILibrarySelect
                id={question.id}
                value={value}
                labels={{
                  questionLabel: question.title,
                  placeholder: labels.select?.search_icd_placeholder,
                  noOptions: labels.select?.no_options,
                }}
                onChange={(data) => {
                  onChange(data)
                  notifyAnswerChange(data)
                }}
                type="single"
                options={icdClassificationOptions ?? []}
                mandatory={config?.mandatory}
                showCount
                filtering
                onSearch={onIcdClassificationSearchChange}
                loading={optionsLoading}
                allowSearchAfterSelect={true}
                allowEmptyOptionsList={true}
              />
              <span className={classes.awell_question_description}>
                {labels.select?.icd_10_catalogue_description}{' '}
                <a
                  href="https://icd.who.int/browse10/2019/en#/J00"
                  target="blank"
                >
                  {labels.select?.icd_10_catalogue_link}
                </a>
                {'.'}
              </span>
            </>
          )}
        />
      )

    case UserQuestionType.File:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue={[]}
          rules={{
            required: config?.mandatory,
            validate: (value: string) =>
              isAttachmentValid({
                attachmentsValue: value,
                acceptedFileTypes: getAcceptedFileTypes(),
                required: config?.mandatory ?? false,
              }),
          }}
          render={({
            field: { onChange: onControllerChange, onBlur, value },
            fieldState: { error: fieldError },
          }) => {
            return (
              <SingleFileInputField
                id={question.id}
                value={custom_json_parser(value as string, '')}
                onChange={(attachment: Attachment | undefined) => {
                  console.log('attachment', attachment?.contentType)
                  const attachmentValue = attachment
                    ? JSON.stringify(attachment)
                    : ''
                  onControllerChange(attachmentValue)
                  notifyAnswerChange(attachmentValue)
                }}
                onBlur={onBlur}
                accept={config?.file_storage?.accepted_file_types ?? undefined}
                configSlug={
                  config?.file_storage?.file_storage_config_slug as string
                }
                onFileUpload={onFileUpload}
                maxFileSizeMb={maxFileSizeMb}
                label={question.title}
                mandatory={config?.mandatory}
                error={fieldError?.message}
              />
            )
          }}
        />
      )

    case UserQuestionType.Image:
      return (
        <Controller
          name={question.id}
          control={control}
          defaultValue={[]}
          rules={{
            required: config?.mandatory,
            validate: (value: string) =>
              areAttachmentsValid({
                attachmentsValue: value,
                acceptedFileTypes: ['image/*'],
                required: config?.mandatory ?? false,
              }),
          }}
          render={({
            field: { onChange: onControllerChange, onBlur, value },
            fieldState: { error: fieldError },
          }) => {
            return (
              <SingleFileInputField
                id={question.id}
                value={custom_json_parser(value as string, '')}
                onChange={(attachment: Attachment | undefined) => {
                  const attachmentValue = attachment
                    ? JSON.stringify(attachment)
                    : ''
                  onControllerChange(attachmentValue)
                  notifyAnswerChange(attachmentValue)
                }}
                onBlur={onBlur}
                // `android/allowCamera` is a bogus (non-real) MIME type appended to the input's
                // `accept`. On Android 14/15 the file input's camera option disappears unless
                // `accept` contains a type the OS doesn't recognise as image/video/audio; adding
                // this dummy type restores the "Camera" + file-picker options. It isn't a real
                // file type, so it's kept out of the user-facing `displayAccept` list. See:
                // https://blog.addpipe.com/html-file-input-accept-video-camera-option-is-missing-android-14-15/
                accept={[
                  ...(config?.file_storage?.accepted_file_types ?? ['image/*']),
                  'android/allowCamera',
                ]}
                displayAccept={
                  config?.file_storage?.accepted_file_types ?? ['image/*']
                }
                configSlug={
                  config?.file_storage?.file_storage_config_slug as string
                }
                onFileUpload={onFileUpload}
                maxFileSizeMb={maxFileSizeMb}
                label={question.title}
                mandatory={config?.mandatory}
                error={fieldError?.message}
              />
            )
          }}
        />
      )

    case UserQuestionType.Description:
      return <Description content={question.title} />
    default:
      return <div>Question Type Not Implemented</div>
  }
}

export const Question = ({
  question,
  control,
  getValues,
  errors,
  labels = {
    yes_label: 'Yes',
    no_label: 'No',
    slider: {
      tooltip_guide: 'Touch to select a value',
    },
  },
  inputAutoFocus = false,
  submitAndMoveToNextQuestion,
  onAnswerChange,
  shouldAutoProgress,
  onFileUpload,
  maxFileSizeMb,
}: QuestionProps): JSX.Element => {
  const [isVisible, setVisible] = useState(0)
  const style = { '--awell-question-opacity': isVisible } as React.CSSProperties

  useLayoutEffect(() => {
    setTimeout(() => {
      setVisible(1)
    }, 0)
  }, [])

  const currentError = errors.find(({ id }: FormError) => id === question.id)

  return (
    <div style={style} className={classes.awell_question}>
      <QuestionData
        question={question}
        control={control}
        getValues={getValues}
        labels={labels}
        hasError={!!currentError}
        inputAutoFocus={inputAutoFocus}
        submitAndMoveToNextQuestion={submitAndMoveToNextQuestion}
        onAnswerChange={onAnswerChange}
        shouldAutoProgress={shouldAutoProgress}
        onFileUpload={onFileUpload}
        maxFileSizeMb={maxFileSizeMb}
      />

      {currentError && (
        <div className={classes.error}>
          <Text variant="textSmall" color="var(--awell-signalError100)">
            {currentError.error}
          </Text>
        </div>
      )}
    </div>
  )
}
