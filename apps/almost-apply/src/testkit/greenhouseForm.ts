import type { ActiveFill } from '../api/activeFill';
import { makeActiveFill, makeFormField } from './specHelpers';

/**
 * Greenhouse apply-form DOM fixture mirroring the real
 * job-boards.greenhouse.io/figma/jobs/5426468004 form inspected on
 * 2026-12-02 (react-select markup confirmed live 2026-12-07): label[for]
 * + input[aria-label] pairs, question_NNNN custom fields, file resume
 * input, hidden g-recaptcha textarea, dropdowns are react-select
 * (input.select__input role=combobox inside select__ containers), and a
 * trailing <button type="submit">Submit application</button>.
 */
export const GREENHOUSE_FORM = `
  <form id="application-form">
    <label for="first_name">First Name*</label>
    <input id="first_name" aria-label="First Name" />
    <label for="last_name">Last Name*</label>
    <input id="last_name" aria-label="Last Name" />
    <label for="email">Email*</label>
    <input id="email" aria-label="Email" />
    <label for="country">Country*</label>
    <input id="country" />
    <label for="phone">Phone*</label>
    <input id="phone" type="tel" aria-label="Phone" />
    <label for="candidate-location">Location (City)*</label>
    <div class="select__control">
      <div class="select__value-container">
        <div class="select__input-container">
          <input id="candidate-location" class="select__input" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-haspopup="true" type="text" />
        </div>
      </div>
    </div>
    <label for="resume">Attach</label>
    <input id="resume" type="file" />
    <label for="question_12497118004">LinkedIn Profile</label>
    <input id="question_12497118004" aria-label="LinkedIn Profile" />
    <label for="question_12497119004">Other Website</label>
    <input id="question_12497119004" aria-label="Other Website" />
    <label for="question_12497120004">Why do you want to join Figma?*</label>
    <textarea id="question_12497120004" aria-label="Why do you want to join Figma?"></textarea>
    <label for="question_12497121004">Pronouns</label>
    <input id="question_12497121004" aria-label="Pronouns" />
    <label for="question_12497122004">Additional Information</label>
    <textarea id="question_12497122004" aria-label="Additional Information"></textarea>
    <label for="question_12497123004">From where do you intend to work? *</label>
    <input id="question_12497123004" aria-label="From where do you intend to work? " />
    <label for="question_12497124004">Preferred First Name</label>
    <input id="question_12497124004" aria-label="Preferred First Name" />
    <label for="question_12497125004">Are you authorized to work in the country for which you apply?*</label>
    <input id="question_12497125004" />
    <label for="gender">Gender</label>
    <input id="gender" />
    <label for="veteran_status">Veteran Status</label>
    <input id="veteran_status" />
    <textarea name="g-recaptcha-response" id="g-recaptcha-response-100000"></textarea>
    <button type="button">Apply</button>
    <button type="submit">Submit application</button>
  </form>`;

/**
 * Simulates the react-select async fetch on #candidate-location: the
 * listbox option only appears after the search input fires `input`,
 * mirroring the live Google-Places-backed dropdown. Attach once per spec
 * file (beforeAll); the document listener survives body resets.
 */
export function installGreenhouseLocationOptions(): void {
  document.addEventListener('input', (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) ||
      target.id !== 'candidate-location' ||
      document.getElementById('loc-listbox')
    ) {
      return;
    }
    const listbox = document.createElement('div');
    listbox.id = 'loc-listbox';
    listbox.setAttribute('role', 'listbox');
    const option = document.createElement('div');
    option.setAttribute('role', 'option');
    option.textContent = 'São Paulo, Brazil';
    listbox.appendChild(option);
    document.body.appendChild(listbox);
  });
}

export const GREENHOUSE_APPLY_URL =
  'https://job-boards.greenhouse.io/figma/jobs/5426468004';

/** ActiveFill shared by the Greenhouse driver spec and runBoundedFill e2e. */
export function greenhouseActiveFill(): ActiveFill {
  return makeActiveFill({
    runId: 11,
    provider: 'greenhouse',
    applyUrl: GREENHOUSE_APPLY_URL,
    slots: {
      first_name: 'Ada',
      last_name: 'Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/ada',
      website: 'https://ada.dev',
    },
    formFields: [
      makeFormField({
        key: 'why_figma',
        label: 'Why do you want to join Figma?',
      }),
    ],
    proposedAnswers: {
      why_figma: {
        source: 'resume',
        confidence: 0.9,
        value: 'To design with Figmates.',
      },
    },
  });
}
