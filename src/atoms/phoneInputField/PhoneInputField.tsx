import React, { InputHTMLAttributes, MouseEventHandler, useState } from 'react'
import clsx from 'clsx'
import classes from './phoneInputField.module.scss'
import { QuestionLabel } from '../questionLabel'
import 'react-international-phone/style.css'
import {
  CountrySelector,
  usePhoneInput,
  CountryIso2,
} from 'react-international-phone'
import { getDefaultCountries } from './helpers'
import { ParsedCountry } from '../../hooks/useValidate'

export interface PhoneInputFieldProps
  extends InputHTMLAttributes<HTMLInputElement> {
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
  onChange: ({ target: { value } }: { target: { value: string } }) => void
  /**
   * click event handler
   */
  onClick?: MouseEventHandler<HTMLInputElement>
  /**
   * Is the question required?
   */
  mandatory?: boolean

  /**
   * The value of the input
   */
  value: string

  /**
   * The initial country shown on input load
   */
  initialCountry?: CountryIso2

  /**
   * The list of available countries to choose from
   */
  availableCountries?: Array<CountryIso2>

  /**
   * Placeholder phone number
   */
  placeholder?: string

  /**
   * Does not allow for the country code to be deleted
   */
  forceDialCode?: boolean

  /**
   * When true the field is shown in an error state (red border) and marked
   * `aria-invalid`, matching the other input types.
   */
  hasError?: boolean
}

export const PhoneInputField = ({
  onChange,
  id,
  label,
  mandatory,
  value,
  placeholder,
  initialCountry = 'us',
  availableCountries,
  forceDialCode = false,
  hasError = false,
  ...props
}: PhoneInputFieldProps): JSX.Element => {
  const [touched, setTouched] = useState(false)
  const countries = getDefaultCountries(availableCountries, initialCountry)
  const { phone, handlePhoneValueChange, inputRef, country, setCountry } =
    usePhoneInput({
      initialCountry,
      value: value ?? '',
      hideSpaceAfterDialCode: true,
      countries,
      forceDialCode,
      onPhoneUpdate: (phone) => {
        // Send value if user has touched field OR if phone has meaningful content
        const hasSignificantValue = phone.length > 4 // Country code + at least 2 digits

        if (touched || hasSignificantValue) {
          onChange({ target: { value: phone } })
          // Set touched for paste scenarios
          if (!touched) {
            setTouched(true)
          }
        } else {
          onChange({ target: { value: '' } })
        }
      },
    })

  const handleInputChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    if (!touched) {
      setTouched(true)
    }
    handlePhoneValueChange(e)
  }

  const handleCountrySelect: (country: ParsedCountry) => void = ({ iso2 }) => {
    setCountry(iso2)
  }

  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const phoneNumber = e.clipboardData.getData('text') ?? ''

    // if number contains + (country code), remove it from input, before pasting new value
    if (phoneNumber.includes('+')) {
      if (inputRef.current) {
        inputRef.current.value = ''
        inputRef.current.dispatchEvent(new Event('change'))
      }
    }
  }

  return (
    <div className={classes.awell_input_field_wrapper}>
      {label && <QuestionLabel htmlFor={id} label={label} mandatory={mandatory} />}
      <div
        className={clsx(classes.awell_phone_input_field_container, {
          [classes.has_error]: hasError,
        })}
      >
        <CountrySelector
          countries={countries}
          selectedCountry={country}
          onSelect={handleCountrySelect}
          buttonStyle={{
            // to match awell input field style
            border: 0,
            height: 42,
            marginRight: 2,
            backgroundColor: 'transparent',
          }}
        />
        <input
          {...props}
          type="tel"
          id={id}
          ref={inputRef}
          className={classes.awell_input_field}
          placeholder={placeholder}
          onChange={handleInputChange}
          data-1p-ignore
          value={phone}
          data-testid={`input-${id}`}
          aria-invalid={hasError}
          dir="ltr"
          onPaste={onPaste}
        />
      </div>
    </div>
  )
}

PhoneInputField.displayName = 'PhoneInputField'
