import type { ActiveFill } from '../api/activeFill';
import {
  type FormField,
  makeActiveFill,
  makeFormField,
  type ProposedAnswer,
} from './specHelpers';

/**
 * Lever apply-form DOM fixture mirroring the real
 * jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply
 * page inspected on 2026-12-07: every question lives in
 * .application-question > .application-label(.text) + .application-field;
 * card questions render as cards[{uuid}][fieldN] selects, radio groups
 * (ul[data-qa="multiple-choice"]) and checkbox groups
 * (ul[data-qa="checkboxes"]) whose option text sits in
 * span.application-answer-alternative; EEO selects are eeo[*]; the submit
 * control is <button id="btn-submit" type="button"> - JS-handled, never
 * type=submit.
 */
export const LEVER_FORM = `
  <form>
    <ul>
      <li class="application-question">
        <label>
          <div class="application-label">Resume/CV<span class="required">\u2731</span></div>
          <div class="application-field"><input type="file" name="resume" required /></div>
        </label>
      </li>
      <li class="application-question">
        <label>
          <div class="application-label">Full name<span class="required">\u2731</span></div>
          <div class="application-field"><input type="text" data-qa="name-input" name="name" required /></div>
        </label>
      </li>
      <li class="application-question">
        <label>
          <div class="application-label">Email<span class="required">\u2731</span></div>
          <div class="application-field"><input name="email" data-qa="email-input" type="email" required /></div>
        </label>
      </li>
      <li class="application-question">
        <label>
          <div class="application-label">Phone </div>
          <div class="application-field"><input type="text" data-qa="phone-input" name="phone" /></div>
        </label>
      </li>
      <li class="application-question" data-qa="structured-contact-location-question">
        <label>
          <div class="application-label">Current location </div>
          <div class="application-field">
            <input class="location-input" data-qa="location-input" id="location-input" type="text" maxlength="100" name="location" />
            <input id="selected-location" type="hidden" name="selectedLocation" />
          </div>
        </label>
      </li>
      <li class="application-question">
        <label>
          <div class="application-label">Current company </div>
          <div class="application-field"><input type="text" data-qa="org-input" name="org" /></div>
        </label>
      </li>
    </ul>
    <div class="section page-centered application-form">
      <h4>Links</h4>
      <ul>
        <li class="application-question">
          <label>
            <div class="application-label">LinkedIn URL</div>
            <div class="application-field"><input type="text" name="urls[LinkedIn]" /></div>
          </label>
        </li>
      </ul>
    </div>
    <div class="section page-centered application-form" data-qa="additional-cards">
      <h4>Education</h4>
      <ul>
        <li class="application-question custom-question">
          <div>
            <div class="application-label full-width dropdown">
              <div class="text">What is your highest level of education?</div>
            </div>
            <div class="application-field full-width">
              <div class="application-dropdown">
                <select name="cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]">
                  <option value="">Select...</option>
                  <option value="High school graduate, diploma or equivalent">High school graduate, diploma or equivalent</option>
                  <option value="Associate degree">Associate degree</option>
                  <option value="Bachelor\u2019s degree">Bachelor\u2019s degree</option>
                  <option value="Master\u2019s degree">Master\u2019s degree</option>
                  <option value="Professional degree">Professional degree</option>
                  <option value="Doctorate degree">Doctorate degree</option>
                </select>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </div>
    <div class="section page-centered application-form" data-qa="additional-cards">
      <h4>Experience</h4>
      <ul>
        <li class="application-question custom-question">
          <div>
            <div class="application-label full-width dropdown">
              <div class="text">How many years of experience do you have?</div>
            </div>
            <div class="application-field full-width">
              <div class="application-dropdown">
                <select name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]">
                  <option value="">choose</option>
                  <option value="Less than 1 year">Less than 1 year</option>
                  <option value="1 - 2 years">1 - 2 years</option>
                  <option value="2 - 5 years">2 - 5 years</option>
                  <option value="More than 5 years">More than 5 years</option>
                </select>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </div>
    <div class="section page-centered application-form" data-qa="additional-cards">
      <h4 data-qa="card-name">How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects</h4>
      <ul>
        <li class="application-question custom-question">
          <div>
            <div class="application-label full-width multiple-choice">
              <div class="text">How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects<span class="required">\u2731</span></div>
            </div>
            <div class="application-field full-width required-field">
              <ul data-qa="multiple-choice">
                <li><label><input type="radio" name="cards[079aa22b-4938-4a51-9440-350467201600][field0]" value="None" required="required" /><span class="application-answer-alternative">None</span></label></li>
                <li><label><input type="radio" name="cards[079aa22b-4938-4a51-9440-350467201600][field0]" value="1-3 years" required="required" /><span class="application-answer-alternative">1-3 years</span></label></li>
                <li><label><input type="radio" name="cards[079aa22b-4938-4a51-9440-350467201600][field0]" value="3-5 years" required="required" /><span class="application-answer-alternative">3-5 years</span></label></li>
                <li><label><input type="radio" name="cards[079aa22b-4938-4a51-9440-350467201600][field0]" value="5 or more years" required="required" /><span class="application-answer-alternative">5 or more years</span></label></li>
              </ul>
            </div>
          </div>
        </li>
        <li class="application-question custom-question">
          <div>
            <div class="application-label full-width multiple-select">
              <div class="text">Select areas in which you have previous experience/credentials<span class="required">\u2731</span></div>
            </div>
            <div class="application-field full-width required-field">
              <ul data-qa="checkboxes">
                <li><label><input type="checkbox" name="cards[079aa22b-4938-4a51-9440-350467201600][field1]" value="HVAC design in existing buildings" /><span class="application-answer-alternative">HVAC design in existing buildings</span></label></li>
                <li><label><input type="checkbox" name="cards[079aa22b-4938-4a51-9440-350467201600][field1]" value="Variable Refrigerant Flow (VRF)" /><span class="application-answer-alternative">Variable Refrigerant Flow (VRF)</span></label></li>
                <li><label><input type="checkbox" name="cards[079aa22b-4938-4a51-9440-350467201600][field1]" value="ASHRAE Level II energy audits" /><span class="application-answer-alternative">ASHRAE Level II energy audits</span></label></li>
                <li><label><input type="checkbox" name="cards[079aa22b-4938-4a51-9440-350467201600][field1]" value="Building Performance Institute (BPI) Certification" /><span class="application-answer-alternative">Building Performance Institute (BPI) Certification</span></label></li>
              </ul>
            </div>
          </div>
        </li>
      </ul>
    </div>
    <div class="eeo-section page-centered application-form" data-qa="eeo-section">
      <h4>U.S. Equal Employment Opportunity information</h4>
      <div class="application-question">
        <label>
          <div class="application-label">Gender</div>
          <div class="application-field">
            <div class="application-dropdown">
              <select name="eeo[gender]">
                <option value="">Select ...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Decline to self-identify">Decline to self-identify</option>
              </select>
            </div>
          </div>
        </label>
      </div>
      <div class="application-question">
        <label>
          <div class="application-label">Race</div>
          <div class="application-field">
            <div class="application-dropdown">
              <select name="eeo[race]">
                <option value="">Select ...</option>
                <option value="Hispanic or Latino">Hispanic or Latino</option>
                <option value="White (Not Hispanic or Latino)">White (Not Hispanic or Latino)</option>
                <option value="Decline to self-identify">Decline to self-identify</option>
              </select>
            </div>
          </div>
        </label>
      </div>
      <div class="application-question">
        <label>
          <div class="application-label">Veteran status</div>
          <div class="application-field">
            <div class="application-dropdown">
              <select name="eeo[veteran]">
                <option value="">Select ...</option>
                <option value="I am a veteran">I am a veteran</option>
                <option value="I am not a veteran">I am not a veteran</option>
                <option value="Decline to self-identify">Decline to self-identify</option>
              </select>
            </div>
          </div>
        </label>
      </div>
    </div>
    <div class="section page-centered application-form" data-qa="consent-section">
      <ul>
        <li class="application-question">
          <div class="application-field full-width">
            <ul>
              <li>
                <label>
                  <input type="hidden" name="consent[marketing]" value="0" />
                  <input type="checkbox" name="consent[marketing]" value="1" />
                  <p class="application-answer-alternative">Yes, Demo Site can contact me about future job opportunities</p>
                </label>
              </li>
            </ul>
          </div>
        </li>
      </ul>
    </div>
    <div class="section page-centered application-form last-section-apply">
      <button id="btn-submit" type="button" class="postings-btn template-btn-submit cerulean" data-qa="btn-submit">Submit application</button>
    </div>
  </form>`;

const LEVER_APPLY_URL =
  'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply';

// Lever card question keys, shared by the formFields and proposedAnswers
// maps so a fixture edit can't drift the two apart.
const CARD_EDUCATION = 'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]';
const CARD_EXPERIENCE = 'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]';
const CARD_YEARS = 'cards[079aa22b-4938-4a51-9440-350467201600][field0]';
const CARD_AREAS = 'cards[079aa22b-4938-4a51-9440-350467201600][field1]';

const EDUCATION_LABEL = 'What is your highest level of education?';
const EXPERIENCE_LABEL = 'How many years of experience do you have?';
const YEARS_LABEL =
  'How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects';
const AREAS_LABEL =
  'Select areas in which you have previous experience/credentials';

const LEVER_FORM_FIELDS: FormField[] = [
  makeFormField({
    key: CARD_EDUCATION,
    label: EDUCATION_LABEL,
    kind: 'select',
  }),
  makeFormField({
    key: CARD_EXPERIENCE,
    label: EXPERIENCE_LABEL,
    kind: 'select',
  }),
  makeFormField({ key: CARD_YEARS, label: YEARS_LABEL, kind: 'select' }),
  makeFormField({ key: CARD_AREAS, label: AREAS_LABEL, kind: 'multiselect' }),
];

const RESUME = { source: 'resume', confidence: 0.9 } as const;

const LEVER_PROPOSED_ANSWERS: Record<string, ProposedAnswer> = {
  [CARD_EDUCATION]: { ...RESUME, value: 'Bachelor\u2019s degree' },
  [CARD_EXPERIENCE]: { ...RESUME, value: '2 - 5 years' },
  [CARD_YEARS]: { ...RESUME, value: '3-5 years' },
  [CARD_AREAS]: {
    ...RESUME,
    value: 'HVAC design in existing buildings, ASHRAE Level II energy audits',
  },
};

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
    formFields: LEVER_FORM_FIELDS,
    proposedAnswers: LEVER_PROPOSED_ANSWERS,
  });
}
