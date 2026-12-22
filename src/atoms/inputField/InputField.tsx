import React, {
  ChangeEventHandler,
  InputHTMLAttributes,
  MouseEventHandler,
} from 'react'
import clsx from 'clsx'
import classes from './inputField.module.scss'
import { QuestionLabel } from '../questionLabel'

export interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  /**
   * you can also set any attribute that is native to html button
   */
  type: 'number' | 'text' | 'date' | 'email'
  /**
   * sets label of the button
   */
  label?: string
  /**
   * sets id that is used to connect input with label
   */
  id: string
  /**
   * change event handler
   */
  onChange: ChangeEventHandler<HTMLInputElement>
  /**
   * click event handler
   */
  onClick?: MouseEventHandler<HTMLInputElement>
  /**
   * Is the question required?
   */
  mandatory?: boolean
  /**
   * When true the field is shown in an error state (red border + icon) and
   * marked `aria-invalid`. Used so a failing question is recognisable on the
   * field itself, not only as a line of text beneath it — which is easy to
   * scroll past on a long form, especially when embedded in an iframe where we
   * cannot guarantee the error text is in view.
   */
  hasError?: boolean
}

export const InputField = ({
  onChange,
  id,
  label,
  type,
  mandatory,
  hasError = false,
  ...props
}: InputFieldProps): JSX.Element => {
  return (
    <div className={classes.awell_input_field_wrapper}>
      {label && <QuestionLabel htmlFor={id} label={label} mandatory={mandatory} />}
      <div
        className={clsx(classes.input_wrapper_with_error, {
          [classes.has_error]: hasError,
        })}
      >
        <input
          {...props}
          type={type}
          id={id}
          data-1p-ignore
          className={classes.awell_input_field}
          onChange={onChange}
          data-testid={`input-${id}`}
          aria-invalid={hasError}
          dir="ltr"
        />
        {hasError && (
          <div className={classes.error_icon} aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM9 9a1 1 0 112 0v4a1 1 0 11-2 0V9zm1-4a1 1 0 100 2 1 1 0 000-2z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  )
}
