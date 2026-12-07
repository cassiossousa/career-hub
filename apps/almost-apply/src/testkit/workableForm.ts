import type { ActiveFill } from '../api/activeFill';
import { makeActiveFill, makeFormField } from './specHelpers';

/**
 * Workable apply-form DOM fixture mirroring the live
 * apply.workable.com/huggingface/j/81B46579FE/apply/ page inspected on
 * 2026-12-07: form[data-ui="application-form"] holds
 * section[data-ui="section"] blocks, inputs resolve labels via
 * aria-labelledby -> *_label spans, file inputs sit in
 * [data-role="dropzone"], custom questions are div[data-ui="CA_N"|"QA_N"]
 * groups, the GDPR checkbox precedes a hidden #turnstile-container, and
 * the submit control is
 * <button data-ui="apply-button" type="submit">Submit application</button>.
 */
export const WORKABLE_FORM = `
  <form data-ui="application-form">
    <section data-ui="section">
      <h2>Personal information</h2>
      <label>
        <span><strong>*</strong><span id="firstname_label"><strong>First name</strong></span></span>
        <div data-role="illustrated-input"><input aria-required="true" id="firstname" maxlength="127" data-ui="firstname" name="firstname" aria-labelledby="firstname_label" required type="text" value=""></div>
      </label>
      <label>
        <span><strong>*</strong><span id="email_label"><strong>Email</strong></span></span>
        <div data-role="illustrated-input"><input aria-required="true" id="email" maxlength="255" data-ui="email" name="email" aria-labelledby="email_label" required type="email" value=""></div>
      </label>
      <div data-ui="phone">
        <div data-role="illustrated-input">
          <button type="button" aria-label="Change country for phone number, currently selected France (+33)">+33</button>
          <input aria-required="true" aria-labelledby="phone_label" maxlength="255" required id="input_phone" name="phone" type="tel">
        </div>
      </div>
      <span id="phone_label"><strong>Phone</strong></span>
      <label>
        <span><span id="address_label"><strong>Address</strong></span><span> (Optional)</span></span>
        <div data-role="illustrated-input"><input aria-required="false" id="address" data-ui="address" name="address" aria-labelledby="address_label" type="text" value=""></div>
      </label>
      <input id="city" aria-hidden="true" tabindex="-1" name="city" type="text" value="">
      <div data-role="dropzone">
        <label tabindex="0" role="button" for="input_files_photo">Choose file</label>
        <input data-ui="avatar" tabindex="-1" id="input_files_photo" type="file" accept=".jpg,.jpeg,.png">
      </div>
    </section>
    <section data-ui="section">
      <h2>Profile</h2>
      <div data-ui="education">
        <button data-ui="add-section" aria-label="Add Education" type="button">+ Add</button>
      </div>
      <div data-role="dropzone">
        <label tabindex="0" role="button" for="input_files_resume">Choose file</label>
        <input data-ui="resume" tabindex="-1" id="input_files_resume" type="file" accept=".pdf,.doc,.docx">
      </div>
      <div data-ui="CA_1" data-open="false" data-input-type="select">
        <label><div data-role="illustrated-input"><input id="input_CA_1_input" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="CA_1_label" placeholder="Select an option" readonly></div></label>
        <input name="CA_1" required tabindex="-1" aria-hidden="true" value="">
      </div>
      <span id="CA_1_label"><strong>Notice period</strong></span>
    </section>
    <section data-ui="section">
      <h2>Details</h2>
      <label>
        <span><strong>*</strong><span id="cover_letter_label"><strong>Cover letter</strong></span></span>
        <div data-role="illustrated-input"><textarea aria-required="true" id="cover_letter" maxlength="200000" data-ui="cover_letter" name="cover_letter" aria-labelledby="cover_letter_label" required rows="5"></textarea></div>
      </label>
      <label>
        <span><strong>*</strong><span id="CA_2_label"><strong>Expected salary</strong></span></span>
        <div data-role="illustrated-input"><input aria-required="true" data-ui="CA_2" required name="CA_2" type="text" value=""></div>
      </label>
      <span id="cover_letter_label"><strong>Cover letter</strong></span>
      <span id="CA_2_label"><strong>Expected salary</strong></span>
      <fieldset role="radiogroup" data-ui="QA_1" aria-labelledby="qYes_label">
        <span id="qYes_label"><strong>Can you work in the EU?</strong></span>
        <div data-ui="option" role="radio" aria-checked="false" tabindex="0">
          <label><input id="y1" tabindex="-1" aria-hidden="true" type="radio" name="QA_1" value="true"><span id="radio_label_y1">YES</span></label>
        </div>
        <div data-ui="option" role="radio" aria-checked="false" tabindex="-1">
          <label><input id="y2" tabindex="-1" aria-hidden="true" type="radio" name="QA_1" value="false"><span id="radio_label_y2">NO</span></label>
        </div>
      </fieldset>
      <div role="group" data-ui="CA_4" aria-labelledby="qMany_label">
        <span id="qMany_label"><strong>Preferred shifts</strong></span>
        <label><div role="checkbox" aria-checked="false" tabindex="0"><input tabindex="-1" aria-hidden="true" type="checkbox" name="201"></div><span id="checkbox_label_m1">Days</span></label>
        <label><div role="checkbox" aria-checked="false" tabindex="0"><input tabindex="-1" aria-hidden="true" type="checkbox" name="202"></div><span id="checkbox_label_m2">Evenings</span></label>
      </div>
      <label>
        <input id="g1" type="checkbox" name="gdpr" />
        <span id="checkbox_label_g1"><span>I accept the <a href="#privacy">Privacy Notice</a>.</span></span>
      </label>
    </section>
    <div id="turnstile-container-1" hidden></div>
    <button data-ui="apply-button" type="submit">Submit application</button>
  </form>`;

export const WORKABLE_APPLY_URL =
  'https://apply.workable.com/huggingface/j/81B46579FE/apply/';

/** ActiveFill both Workable specs share (driver unit + runBoundedFill e2e). */
export function workableActiveFill(): ActiveFill {
  return makeActiveFill({
    runId: 22,
    provider: 'workable',
    applyUrl: WORKABLE_APPLY_URL,
    slots: {
      first_name: 'Ada',
      email: 'ada@example.com',
      phone: '+5511999999999',
      salary_expectation: '180000',
    },
    formFields: [
      makeFormField({
        key: 'cover_letter',
        label: 'Cover letter',
        kind: 'textarea',
      }),
    ],
    proposedAnswers: {
      cover_letter: {
        source: 'resume',
        confidence: 0.9,
        value: 'Cover letter body.',
      },
    },
  });
}
