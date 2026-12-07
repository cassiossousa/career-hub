import type { ActiveFill } from '../api/activeFill';
import { makeActiveFill, makeFormField } from './specHelpers';

/**
 * Lever apply-form DOM fixture mirroring the real
 * jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply
 * page inspected on 2026-12-06: labels are
 * <div class="application-label"> (not <label> elements), inputs carry
 * data-qa + name attrs, custom questions are cards[{uuid}][fieldN], EEO
 * selects are eeo[*], and the submit control is
 * <button id="btn-submit" type="button"> - JS-handled, never type=submit.
 */
export const LEVER_FORM = `
  <form>
    <div class="application-label">Resume/CV</div>
    <input type="file" name="resume" />
    <div class="application-label">Full name</div>
    <input data-qa="name-input" name="name" required />
    <div class="application-label">Email</div>
    <input name="email" data-qa="email-input" type="email" required />
    <div class="application-label">Phone</div>
    <input name="phone" data-qa="phone-input" type="text" />
    <div class="application-label">Current location</div>
    <input class="location-input" id="location-input" type="text" maxlength="100" name="location" />
    <div class="application-label">Current company</div>
    <input name="org" data-qa="org-input" type="text" />
    <div class="application-label">Links</div>
    <div class="application-label">LinkedIn URL</div>
    <input type="text" name="urls[LinkedIn]" />
    <div class="application-label">Education</div>
    <select name="cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]">
      <option value="">Select...</option>
      <option value="bachelors">Bachelor's degree</option>
      <option value="masters">Master's degree</option>
    </select>
    <div class="application-label">How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects</div>
    <div class="application-field">
      <label><input type="checkbox" name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0][]" value="HVAC design in existing buildings" /> HVAC design in existing buildings</label>
      <label><input type="checkbox" name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0][]" value="Variable Refrigerant Flow (VRF)" /> Variable Refrigerant Flow (VRF)</label>
    </div>
    <div class="application-label">Why do you want to work at Demo Site?</div>
    <textarea name="cards[079aa22b-4938-4a51-9440-350467201600][field1]"></textarea>
    <div class="eeo-survey">
      <div class="application-label">Gender</div>
      <select name="eeo[gender]">
        <option value="">Select ...</option>
        <option value="female">Female</option>
        <option value="male">Male</option>
      </select>
      <div class="application-label">Veteran status</div>
      <select name="eeo[veteran]">
        <option value="">Select ...</option>
        <option value="veteran">I am a veteran</option>
        <option value="not_veteran">I am not a veteran</option>
      </select>
    </div>
    <button id="btn-submit" type="button" class="postings-btn template-btn-submit cerulean" data-qa="btn-submit">Submit application</button>
  </form>`;

export const LEVER_APPLY_URL =
  'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply';

/** ActiveFill shared by the Lever driver spec and runBoundedFill e2e. */
export function leverActiveFill(): ActiveFill {
  return makeActiveFill({
    runId: 21,
    provider: 'lever',
    applyUrl: LEVER_APPLY_URL,
    slots: {
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/ada',
    },
    formFields: [
      makeFormField({
        key: 'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
        label: 'Why do you want to work at Demo Site?',
      }),
    ],
    proposedAnswers: {
      'cards[079aa22b-4938-4a51-9440-350467201600][field1]': {
        source: 'resume',
        confidence: 0.9,
        value: 'Because the role matches my experience.',
      },
    },
  });
}
